"""Protocole Absent : met la maison en pause pendant les congés et la réveille avant le retour."""

from __future__ import annotations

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
from .const import CARTE_ELEMENT, DOMAIN, FORMAT_STOCKAGE, STATIC_URL, VERSION
from .moteur import Moteur
from .panneau import async_installer_panneau, async_retirer_panneau
from .services import async_enregistrer_services

_LOGGER = logging.getLogger(__name__)
URL_CARTE = f"{STATIC_URL}/{CARTE_ELEMENT}.js"

PLATFORMS = [Platform.BINARY_SENSOR, Platform.BUTTON, Platform.DATETIME, Platform.SENSOR, Platform.SWITCH]
CLE_FRONTEND = f"{DOMAIN}_frontend"


async def _preparer_frontend(hass: HomeAssistant) -> None:
    """Fichiers du panneau, carte et commandes websocket (une seule fois par démarrage de HA)."""
    if hass.data.get(CLE_FRONTEND):
        return
    dossier = Path(__file__).parent / "frontend"
    await hass.http.async_register_static_paths([StaticPathConfig(STATIC_URL, str(dossier), False)])
    await _async_enregistrer_carte(hass)
    websocket.async_enregistrer(hass)
    async_enregistrer_services(hass)
    hass.data[CLE_FRONTEND] = True


def _ressources(hass: HomeAssistant):
    """Ressources Lovelace modifiables (tableaux de bord en mode stockage), sinon None."""
    lovelace = hass.data.get(LOVELACE_DATA)
    ressources = getattr(lovelace, "resources", None)
    if lovelace is None or getattr(lovelace, "resource_mode", None) != "storage" or ressources is None:
        return None
    return ressources


async def _async_enregistrer_carte(hass: HomeAssistant) -> None:
    """Déclare la carte comme ressource Lovelace, pour qu'elle apparaisse dans la liste des cartes.

    La ressource est créée une fois, puis son adresse change à chaque version pour que
    navigateurs et application mobile rechargent la carte. En mode YAML (ressources non
    modifiables), la carte est chargée sur toutes les pages.
    """
    url = f"{URL_CARTE}?v={VERSION}"
    ressources = _ressources(hass)
    if ressources is None:
        add_extra_js_url(hass, url)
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
        add_extra_js_url(hass, url)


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
    await _preparer_frontend(hass)
    moteur = Moteur(hass, entry)
    await moteur.async_demarrer()
    hass.data.setdefault(DOMAIN, {})[entry.entry_id] = moteur
    await async_installer_panneau(hass, entry)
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
