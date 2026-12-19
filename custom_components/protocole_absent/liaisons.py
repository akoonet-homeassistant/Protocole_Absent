"""Intégrations liées : Lights Simulator, volets_intelligents, Protocole Alarme et l'alarme elle-même.

Chaque liaison est facultative : sans l'intégration, Protocole Absent fonctionne seul.
"""

from __future__ import annotations

import logging

from homeassistant.config_entries import ConfigEntryState
from homeassistant.core import HomeAssistant
from homeassistant.helpers import entity_registry as er
from homeassistant.loader import async_get_custom_components

from .const import LS_DOMAINE, PA_DOMAINE, VI_DOMAINE, lien_config, lien_hacs

_LOGGER = logging.getLogger(__name__)

ABSENT = "absent"
NON_CONFIGURE = "non_configure"
PRET = "pret"


def _entites_plateforme(hass: HomeAssistant, plateforme: str, domaine: str, suffixe: str) -> list[str]:
    reg = er.async_get(hass)
    return sorted(
        e.entity_id
        for e in reg.entities.values()
        if e.platform == plateforme
        and e.domain == domaine
        and e.disabled_by is None
        and (str(e.unique_id).endswith(suffixe) or e.entity_id.endswith(suffixe))
    )


def simulateur_mode(hass: HomeAssistant) -> str | None:
    """Sélecteur « Mode » de Lights Simulator (Arrêt / Auto / Forcé)."""
    trouvees = _entites_plateforme(hass, LS_DOMAINE, "select", "_mode")
    return trouvees[0] if trouvees else None


def volets_scenario(hass: HomeAssistant) -> str | None:
    """Sélecteur « Scénario » de volets_intelligents (Été / Hiver / Absents / Désactivé)."""
    trouvees = _entites_plateforme(hass, VI_DOMAINE, "select", "_scenario")
    return trouvees[0] if trouvees else None


def volets_horaires_ouverture(hass: HomeAssistant) -> list[str]:
    """Interrupteurs « horaire d'ouverture » de chaque volet de volets_intelligents."""
    return _entites_plateforme(hass, VI_DOMAINE, "switch", "_horaire_ouverture")


def options(hass: HomeAssistant, entity_id: str | None) -> list[str]:
    etat = hass.states.get(entity_id) if entity_id else None
    return [str(o) for o in (etat.attributes.get("options") or [])] if etat else []


def option_choisie(hass: HomeAssistant, entity_id: str | None, voulue: str | None, rang_defaut: int) -> str | None:
    """Option à choisir : celle réglée si elle existe, sinon celle du rang attendu.

    Les libellés de Lights Simulator et de volets_intelligents dépendent de la langue
    (« Auto », « Absents »…) mais leur ordre ne change pas.
    """
    liste = options(hass, entity_id)
    if voulue in liste:
        return voulue
    return liste[rang_defaut] if len(liste) > rang_defaut else None


def alarme_protocole(hass: HomeAssistant) -> str | None:
    """Alarme suivie par Protocole Alarme, si l'intégration est chargée."""
    for entree in hass.config_entries.async_entries(PA_DOMAINE):
        if entree.state is ConfigEntryState.LOADED and entree.options.get("alarme"):
            return entree.options["alarme"]
    return None


async def _statut(hass: HomeAssistant, domaine: str, pret: bool) -> str:
    if pret:
        return PRET
    try:
        installe = domaine in await async_get_custom_components(hass)
    except Exception as err:  # noqa: BLE001
        _LOGGER.debug("Liste des intégrations personnalisées indisponible : %s", err)
        installe = False
    return NON_CONFIGURE if installe else ABSENT


def _charge(hass: HomeAssistant, domaine: str) -> bool:
    return any(e.state is ConfigEntryState.LOADED for e in hass.config_entries.async_entries(domaine))


async def async_etat(hass: HomeAssistant) -> dict:
    """Où en est chaque liaison, pour le panneau."""
    ls = simulateur_mode(hass) if _charge(hass, LS_DOMAINE) else None
    vi = volets_scenario(hass) if _charge(hass, VI_DOMAINE) else None
    pa = alarme_protocole(hass)
    return {
        "simulateur": {
            "statut": await _statut(hass, LS_DOMAINE, bool(ls)),
            "entite": ls,
            "options": options(hass, ls),
            "lien_hacs": lien_hacs(LS_DOMAINE),
            "lien_config": lien_config(LS_DOMAINE),
        },
        "volets_intelligents": {
            "statut": await _statut(hass, VI_DOMAINE, bool(vi)),
            "entite": vi,
            "options": options(hass, vi),
            "horaires": volets_horaires_ouverture(hass) if vi else [],
            "lien_hacs": lien_hacs(VI_DOMAINE),
            "lien_config": lien_config(VI_DOMAINE),
        },
        "protocole_alarme": {
            "statut": await _statut(hass, PA_DOMAINE, bool(pa)),
            "alarme": pa,
            "lien_hacs": lien_hacs(PA_DOMAINE),
            "lien_config": lien_config(PA_DOMAINE),
        },
        "alarmes": sorted(hass.states.async_entity_ids("alarm_control_panel")),
    }
