"""Protocole Absent : met la maison en pause pendant les congés et la réveille avant le retour."""

from __future__ import annotations

import hashlib
import logging
from pathlib import Path

from homeassistant.components.frontend import add_extra_js_url
from homeassistant.components.http import StaticPathConfig
from homeassistant.components.lovelace.const import LOVELACE_DATA
from homeassistant.config_entries import ConfigEntry
from homeassistant.const import Platform
from homeassistant.core import HomeAssistant
from homeassistant.helpers.storage import Store

from . import websocket
from .const import CARTE_ELEMENT, DOMAIN, FORMAT_STOCKAGE, STATIC_URL
from .moteur import Moteur
from .panneau import async_installer_panneau, async_retirer_panneau
from .services import async_enregistrer_services

_LOGGER = logging.getLogger(__name__)
URL_CARTE = f"{STATIC_URL}/{CARTE_ELEMENT}.js"

PLATFORMS = [Platform.BINARY_SENSOR, Platform.BUTTON, Platform.DATETIME, Platform.SENSOR, Platform.SWITCH]
CLE_FRONTEND = f"{DOMAIN}_frontend"
CLE_JS_SECOURS = f"{DOMAIN}_js_secours"
DOSSIER_FRONTEND = Path(__file__).parent / "frontend"


def _empreinte_frontend() -> str:
    """Empreinte des fichiers du panneau et de la carte, lue sur le disque.

    Elle sert de numéro de version dans les adresses : une mise à jour qui ne touche
    que l'interface est prise en compte en rechargeant l'intégration, sans redémarrer
    Home Assistant, et chaque appareil recharge la carte sans vider son cache.
    """
    somme = hashlib.sha256()
    for fichier in sorted(DOSSIER_FRONTEND.glob("*.js")):
        somme.update(fichier.name.encode())
        somme.update(fichier.read_bytes())
    return somme.hexdigest()[:12]


async def _preparer_frontend(hass: HomeAssistant) -> str:
    """Fichiers du panneau, carte et commandes websocket ; renvoie l'empreinte de l'interface.

    Les chemins, commandes et services ne s'enregistrent qu'une fois par démarrage ;
    la ressource de la carte est mise à jour à chaque chargement de l'intégration.
    """
    empreinte = await hass.async_add_executor_job(_empreinte_frontend)
    if not hass.data.get(CLE_FRONTEND):
        await hass.http.async_register_static_paths([StaticPathConfig(STATIC_URL, str(DOSSIER_FRONTEND), False)])
        websocket.async_enregistrer(hass)
        async_enregistrer_services(hass)
        hass.data[CLE_FRONTEND] = True
    await _async_enregistrer_carte(hass, empreinte)
    return empreinte


def _ressources(hass: HomeAssistant):
    """Ressources Lovelace modifiables (tableaux de bord en mode stockage), sinon None."""
    lovelace = hass.data.get(LOVELACE_DATA)
    ressources = getattr(lovelace, "resources", None)
    if lovelace is None or getattr(lovelace, "resource_mode", None) != "storage" or ressources is None:
        return None
    return ressources


def _js_secours(hass: HomeAssistant, url: str) -> None:
    """Carte chargée sur toutes les pages (ressources non modifiables), une seule fois par démarrage."""
    if not hass.data.get(CLE_JS_SECOURS):
        add_extra_js_url(hass, url)
        hass.data[CLE_JS_SECOURS] = True


async def _async_enregistrer_carte(hass: HomeAssistant, empreinte: str) -> None:
    """Déclare la carte comme ressource Lovelace, pour qu'elle apparaisse dans la liste des cartes.

    La ressource est créée une fois, puis son adresse change dès que les fichiers changent pour
    que navigateurs et application mobile rechargent la carte. En mode YAML (ressources non
    modifiables), la carte est chargée sur toutes les pages.
    """
    url = f"{URL_CARTE}?v={empreinte}"
    ressources = _ressources(hass)
    if ressources is None:
        _js_secours(hass, url)
        return
    try:
        if not getattr(ressources, "loaded", True):
            await ressources.async_load()
            ressources.loaded = True
        existantes = [r for r in ressources.async_items() if str(r.get("url", "")).startswith(URL_CARTE)]
        if not existantes:
            await ressources.async_create_item({"res_type": "module", "url": url})
            return
        premiere, *doublons = existantes
        if premiere.get("url") != url:
            await ressources.async_update_item(premiere["id"], {"res_type": "module", "url": url})
        for doublon in doublons:
            await ressources.async_delete_item(doublon["id"])
    except Exception:  # noqa: BLE001 — la carte ne doit jamais empêcher l'intégration de démarrer
        _LOGGER.exception("Ressource Lovelace impossible à créer : carte chargée sur toutes les pages")
        _js_secours(hass, url)


async def _async_retirer_carte(hass: HomeAssistant) -> None:
    ressources = _ressources(hass)
    if ressources is None:
        return
    try:
        for ressource in list(ressources.async_items()):
            if str(ressource.get("url", "")).startswith(URL_CARTE):
                await ressources.async_delete_item(ressource["id"])
    except Exception:  # noqa: BLE001
        _LOGGER.debug("Ressource Lovelace de la carte non retirée", exc_info=True)


async def async_setup_entry(hass: HomeAssistant, entry: ConfigEntry) -> bool:
    empreinte = await _preparer_frontend(hass)
    moteur = Moteur(hass, entry)
    await moteur.async_demarrer()
    hass.data.setdefault(DOMAIN, {})[entry.entry_id] = moteur
    await async_installer_panneau(hass, entry, empreinte)
    entry.async_on_unload(entry.add_update_listener(_options_modifiees))
    await hass.config_entries.async_forward_entry_setups(entry, PLATFORMS)
    return True


async def _options_modifiees(hass: HomeAssistant, entry: ConfigEntry) -> None:
    hass.config_entries.async_schedule_reload(entry.entry_id)


async def async_unload_entry(hass: HomeAssistant, entry: ConfigEntry) -> bool:
    ok = await hass.config_entries.async_unload_platforms(entry, PLATFORMS)
    if ok:
        moteur: Moteur = hass.data[DOMAIN].pop(entry.entry_id)
        await moteur.async_arreter()
    return ok


async def async_remove_entry(hass: HomeAssistant, entry: ConfigEntry) -> None:
    """Suppression de l'intégration : retire le panneau et efface la configuration enregistrée."""
    async_retirer_panneau(hass)
    await _async_retirer_carte(hass)
    await Store(hass, FORMAT_STOCKAGE, f"{DOMAIN}.{entry.entry_id}").async_remove()
