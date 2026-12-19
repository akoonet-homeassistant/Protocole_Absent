"""Analyse automatique : ce qui devrait être coupé pendant l'absence.

Rien n'est ajouté sans validation : l'analyse renvoie des propositions que
l'utilisateur ajoute ou ignore dans le panneau.
"""

from __future__ import annotations

from collections.abc import Iterable
from typing import Any

from homeassistant.core import HomeAssistant
from homeassistant.helpers import device_registry as dr
from homeassistant.helpers import entity_registry as er

from . import elements as E
from .const import (
    ACT_ABSENCE,
    ACT_ETEINDRE,
    ACT_FERMER,
    ACT_HORS_GEL,
    ACT_PAUSE,
    CAT_AUTOMATISATIONS,
    CAT_CHAUFFAGE,
    CAT_EAU_CHAUDE,
    CAT_LUMIERES,
    CAT_MEDIAS,
    CAT_PRISES,
    CAT_RESEAU,
    CAT_VOLETS,
    DOMAIN,
    LS_DOMAINE,
    MOTS_EAU_CHAUDE,
    MOTS_RESEAU_INVITE,
    MOTS_SENSIBLES,
    PA_DOMAINE,
    REP_AUCUNE,
    REP_HEURES,
    REP_RETOUR,
    REP_VEILLE,
    VI_DOMAINE,
)

# Intégrations dont les entités ne doivent jamais être proposées
PLATEFORMES_EXCLUES = {DOMAIN, PA_DOMAINE, LS_DOMAINE, VI_DOMAINE, "group", "switch_as_x"}
CLASSES_VOLETS = {None, "shutter", "blind", "curtain", "shade", "window"}
MEDIA_TURN_OFF = 256
COVER_CLOSE = 2
WATER_HEATER_AWAY = 4

# Services qui rallument, ouvrent ou relancent ce que l'absence a coupé
VERBES_RALLUME = {
    "turn_on", "toggle", "open_cover", "set_cover_position", "open_cover_tilt", "set_cover_tilt_position",
    "set_hvac_mode", "set_temperature", "set_preset_mode", "set_operation_mode", "set_away_mode",
    "select_option", "set_value", "media_play", "play_media", "select_source",
}


def _mots(texte: str, mots: Iterable[str]) -> bool:
    texte = texte.lower()
    return any(m in texte for m in mots)


def _proposition(entity_id: str, categorie: str, action: str, reprise: dict, **extra: Any) -> dict:
    return {
        "id": E.nouvel_id(),
        "nom": "",
        "categorie": categorie,
        "cible": {"type": "entite", "entity_id": entity_id},
        "action": action,
        "parametres": extra.pop("parametres", {}),
        "reprise": reprise,
        "pause_apres": 0,
        "actif": True,
        "source": "auto",
        "verifier": extra.pop("verifier", False),
        **extra,
    }


def _classer(hass: HomeAssistant, entree: er.RegistryEntry, devices: dr.DeviceRegistry) -> dict | None:
    """Proposition pour une entité, ou None si elle ne doit pas être coupée."""
    etat = hass.states.get(entree.entity_id)
    if etat is None:
        return None
    nom = f"{etat.name} {entree.entity_id}"
    appareil = devices.async_get(entree.device_id) if entree.device_id else None
    if appareil:
        nom += f" {appareil.name_by_user or appareil.name or ''} {appareil.model or ''}"
    domaine = entree.domain
    classe = etat.attributes.get("device_class")
    fonctions = int(etat.attributes.get("supported_features") or 0)

    if domaine == "light":
        return _proposition(entree.entity_id, CAT_LUMIERES, ACT_ETEINDRE, {"mode": REP_AUCUNE})
    if domaine == "media_player":
        if fonctions & MEDIA_TURN_OFF:
            return _proposition(entree.entity_id, CAT_MEDIAS, ACT_ETEINDRE, {"mode": REP_AUCUNE})
        return None
    if domaine == "climate":
        return _proposition(
            entree.entity_id, CAT_CHAUFFAGE, ACT_HORS_GEL, {"mode": REP_HEURES, "heures": 4},
            parametres={"temperature": 12.0},
        )
    if domaine == "water_heater":
        action = ACT_ABSENCE if fonctions & WATER_HEATER_AWAY else ACT_ETEINDRE
        return _proposition(entree.entity_id, CAT_EAU_CHAUDE, action, {"mode": REP_VEILLE, "heure": "06:30"})
    if domaine == "cover":
        if classe in CLASSES_VOLETS and fonctions & COVER_CLOSE:
            return _proposition(entree.entity_id, CAT_VOLETS, ACT_FERMER, {"mode": REP_AUCUNE})
        return None
    if domaine == "switch":
        if _mots(nom, MOTS_EAU_CHAUDE):
            return _proposition(entree.entity_id, CAT_EAU_CHAUDE, ACT_ETEINDRE, {"mode": REP_VEILLE, "heure": "06:30"})
        if _mots(nom, MOTS_RESEAU_INVITE):
            return _proposition(entree.entity_id, CAT_RESEAU, ACT_ETEINDRE, {"mode": REP_RETOUR})
        if classe == "outlet" or _mots(nom, ("prise", "plug", "socket", "outlet")):
            return _proposition(
                entree.entity_id, CAT_PRISES, ACT_ETEINDRE, {"mode": REP_RETOUR}, verifier=_mots(nom, MOTS_SENSIBLES)
            )
    return None


def entites_coupees(hass: HomeAssistant, elements: list[dict]) -> set[str]:
    trouvees: set[str] = set()
    for element in elements:
        if element.get("actif", True) and element["action"] not in (ACT_PAUSE,):
            trouvees.update(E.entites_de(hass, element))
    return trouvees


# ---------------------------------------------------------------- automatisations


def _liste(valeur: Any) -> list[str]:
    if isinstance(valeur, str):
        return [v.strip() for v in valeur.split(",") if v.strip()]
    if isinstance(valeur, list):
        return [v for v in valeur if isinstance(v, str)]
    return []


def _cibles_action(hass: HomeAssistant, appel: dict, domaine_service: str) -> set[str]:
    """Entités visées par une action (entity_id, area_id, label_id, device_id)."""
    cibles: set[str] = set()
    sources = [appel, appel.get("target") or {}, appel.get("data") or {}]
    for source in sources:
        if not isinstance(source, dict):
            continue
        cibles.update(e for e in _liste(source.get("entity_id")) if "{" not in e)
        for zone in _liste(source.get("area_id")):
            cibles.update(E.entites_de(hass, {"cible": {"type": "zone", "area_id": zone, "domaine": domaine_service}}))
        for label in _liste(source.get("label_id")):
            cibles.update(E.entites_de(hass, {"cible": {"type": "etiquette", "label_id": label, "domaine": domaine_service}}))
        for appareil in _liste(source.get("device_id")):
            reg = er.async_get(hass)
            cibles.update(
                e.entity_id for e in er.async_entries_for_device(reg, appareil) if e.domain == domaine_service
            )
    return cibles


def _rallume(appel: dict, verbe: str) -> bool:
    """Exclut les appels qui vont dans le sens de l'absence (fermer, couper, position 0…)."""
    donnees = {**(appel.get("data") or {}), **{k: v for k, v in appel.items() if k not in ("data", "target")}}
    if verbe == "set_hvac_mode" and donnees.get("hvac_mode") == "off":
        return False
    if verbe == "set_cover_position" and donnees.get("position") in (0, "0"):
        return False
    if verbe == "set_away_mode" and donnees.get("away_mode") in (True, "true", "on"):
        return False
    return True


def actions_qui_rallument(hass: HomeAssistant, config: Any, visees: set[str]) -> set[str]:
    """Parcourt une configuration d'automatisation et renvoie les entités coupées qu'elle relancerait."""
    trouvees: set[str] = set()
    pile = [config]
    while pile:
        noeud = pile.pop()
        if isinstance(noeud, list):
            pile.extend(noeud)
            continue
        if not isinstance(noeud, dict):
            continue
        service = noeud.get("action") or noeud.get("service")
        if isinstance(service, str) and service.count(".") == 1 and "{" not in service:
            domaine, verbe = service.split(".")
            if verbe in VERBES_RALLUME and _rallume(noeud, verbe):
                trouvees.update(c for c in _cibles_action(hass, noeud, domaine) if c in visees)
        for cle, valeur in noeud.items():
            if cle in ("triggers", "trigger", "conditions", "condition"):
                continue  # seuls les actions comptent
            if isinstance(valeur, (dict, list)):
                pile.append(valeur)
    return trouvees


def automatisations_genantes(hass: HomeAssistant, visees: set[str]) -> dict[str, list[str]]:
    """Automatisations actives qui rallumeraient ou rouvriraient un élément coupé."""
    from homeassistant.components.automation import DATA_COMPONENT

    composant = hass.data.get(DATA_COMPONENT)
    if composant is None or not visees:
        return {}
    resultat: dict[str, list[str]] = {}
    for entite in composant.entities:
        etat = hass.states.get(entite.entity_id)
        if etat is None or etat.state != "on":
            continue
        config = getattr(entite, "raw_config", None)
        if not config:
            continue
        actions = config.get("actions", config.get("action"))
        touchees = actions_qui_rallument(hass, actions, visees)
        if touchees:
            resultat[entite.entity_id] = sorted(touchees)
    return resultat


# ---------------------------------------------------------------- analyse complète


def analyser(hass: HomeAssistant, elements: list[dict], ignores: list[str]) -> list[dict]:
    """Propositions d'éléments à ajouter (ni déjà présents, ni ignorés)."""
    reg = er.async_get(hass)
    devices = dr.async_get(hass)
    deja = {e["cible"]["entity_id"] for e in elements if e["cible"]["type"] == "entite"}
    deja |= entites_coupees(hass, [e for e in elements if e["cible"]["type"] != "entite"])
    ignorees = set(ignores)
    propositions: list[dict] = []
    for entree in reg.entities.values():
        if (
            entree.disabled_by is not None
            or entree.hidden_by is not None
            or entree.entity_category is not None
            or entree.platform in PLATEFORMES_EXCLUES
            or entree.entity_id in deja
            or entree.entity_id in ignorees
        ):
            continue
        proposition = _classer(hass, entree, devices)
        if proposition:
            propositions.append(proposition)

    # Automatisations qui contrediraient l'absence : calculées sur la liste actuelle + les propositions sûres
    visees = entites_coupees(hass, elements) | {
        p["cible"]["entity_id"] for p in propositions if not p["verifier"]
    }
    for automation, touchees in automatisations_genantes(hass, visees).items():
        if automation in deja or automation in ignorees:
            continue
        proposition = _proposition(automation, CAT_AUTOMATISATIONS, ACT_PAUSE, {"mode": REP_RETOUR})
        proposition["raison"] = touchees[:10]
        propositions.append(proposition)

    ordre = {c: i for i, c in enumerate(
        [CAT_AUTOMATISATIONS, CAT_LUMIERES, CAT_PRISES, CAT_MEDIAS, CAT_RESEAU, CAT_CHAUFFAGE, CAT_EAU_CHAUDE, CAT_VOLETS]
    )}
    propositions.sort(key=lambda p: (ordre.get(p["categorie"], 99), p["verifier"], p["cible"]["entity_id"]))
    return propositions
