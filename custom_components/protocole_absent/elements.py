"""Éléments à couper : validation, cibles, actions au départ et remise en état."""

from __future__ import annotations

import re
import secrets
from datetime import datetime, time, timedelta
from typing import Any

import voluptuous as vol
from homeassistant.core import Context, HomeAssistant
from homeassistant.helpers import area_registry as ar
from homeassistant.helpers import device_registry as dr
from homeassistant.helpers import entity_registry as er
from homeassistant.util import dt as dt_util

from .const import (
    ACT_ABSENCE,
    ACT_ETEINDRE,
    ACT_FERMER,
    ACT_HORS_GEL,
    ACT_LANCER,
    ACT_OPTION,
    ACT_PAUSE,
    ACT_PERSO,
    ACT_PRESET,
    ACT_VALEUR,
    ACTIONS_PAR_DOMAINE,
    CATEGORIES,
    DOMAINES_RESTAURABLES,
    REP_AUCUNE,
    REP_FIXE,
    REP_HEURES,
    REP_RETOUR,
    REP_VEILLE,
    REPRISES,
)

RE_ENTITE = re.compile(r"^[a-z_]+\.[a-z0-9_]+$")
RE_SERVICE = re.compile(r"^[a-z0-9_]+\.[a-z0-9_]+$")
RE_HEURE = re.compile(r"^([01]\d|2[0-3]):[0-5]\d$")
CIBLES = ("entite", "etiquette", "zone")
ON_OFF = {"light", "switch", "input_boolean", "fan", "humidifier", "siren", "media_player"}
ETATS_INCONNUS = {"unknown", "unavailable", None}


class ElementInvalide(vol.Invalid):
    """Élément refusé (le code est traduit par le panneau)."""


def nouvel_id() -> str:
    return secrets.token_hex(6)


def _texte(maxi: int):
    return vol.All(str, vol.Length(max=maxi))


SCHEMA_ACTION_PERSO = vol.Schema(
    {
        vol.Required("action"): vol.All(str, vol.Match(RE_SERVICE)),
        vol.Optional("entity_id", default=list): vol.All([vol.All(str, vol.Match(RE_ENTITE))], vol.Length(max=50)),
        vol.Optional("data", default=dict): vol.All(dict, vol.Length(max=30)),
    }
)

SCHEMA_ELEMENT = vol.Schema(
    {
        vol.Optional("id"): vol.All(str, vol.Match(r"^[a-f0-9]{12}$")),
        vol.Optional("nom", default=""): _texte(80),
        vol.Required("categorie"): vol.In(CATEGORIES),
        vol.Required("cible"): vol.Schema(
            {
                vol.Required("type"): vol.In(CIBLES),
                vol.Optional("entity_id"): vol.All(str, vol.Match(RE_ENTITE)),
                vol.Optional("label_id"): _texte(120),
                vol.Optional("area_id"): _texte(120),
                vol.Optional("domaine"): vol.In(sorted(ACTIONS_PAR_DOMAINE)),
            }
        ),
        vol.Required("action"): str,
        vol.Optional("parametres", default=dict): vol.Schema(
            {
                vol.Optional("temperature"): vol.All(vol.Coerce(float), vol.Range(min=-10, max=40)),
                vol.Optional("preset"): _texte(60),
                vol.Optional("option"): _texte(120),
                vol.Optional("valeur"): vol.All(vol.Coerce(float), vol.Range(min=-1e6, max=1e6)),
            }
        ),
        vol.Optional("reprise", default=lambda: {"mode": REP_RETOUR}): vol.Schema(
            {
                vol.Required("mode"): vol.In(REPRISES),
                vol.Optional("heures"): vol.All(vol.Coerce(int), vol.Range(min=1, max=240)),
                vol.Optional("heure"): vol.All(str, vol.Match(RE_HEURE)),
                vol.Optional("date"): _texte(40),
            }
        ),
        vol.Optional("pause_apres", default=0): vol.All(vol.Coerce(int), vol.Range(min=0, max=600)),
        vol.Optional("perso"): vol.Schema(
            {vol.Required("depart"): SCHEMA_ACTION_PERSO, vol.Optional("reprise"): vol.Any(None, SCHEMA_ACTION_PERSO)}
        ),
        vol.Optional("actif", default=True): bool,
        vol.Optional("source", default="manuel"): vol.In(["auto", "manuel"]),
        vol.Optional("verifier", default=False): bool,
        vol.Optional("raison"): vol.All([vol.All(str, vol.Match(RE_ENTITE))], vol.Length(max=10)),
    }
)
# Champs ajoutés pour l'affichage par le panneau : ignorés à l'enregistrement
CHAMPS_AFFICHAGE = ("nom_affiche", "n_entites", "entites", "domaine", "manquante")


def domaine_element(element: dict) -> str | None:
    cible = element["cible"]
    if cible["type"] == "entite":
        return cible.get("entity_id", "").split(".")[0] or None
    return cible.get("domaine")


def valider(brut: dict, admin: bool) -> dict:
    """Contrôle complet d'un élément envoyé par le panneau ou un service."""
    element = SCHEMA_ELEMENT({k: v for k, v in brut.items() if k not in CHAMPS_AFFICHAGE})
    cible = element["cible"]
    if cible["type"] == "entite" and not cible.get("entity_id"):
        raise ElementInvalide("cible_vide")
    if cible["type"] == "etiquette" and not (cible.get("label_id") and cible.get("domaine")):
        raise ElementInvalide("cible_vide")
    if cible["type"] == "zone" and not (cible.get("area_id") and cible.get("domaine")):
        raise ElementInvalide("cible_vide")
    # On ne garde que les clés utiles à la cible choisie
    cles = {"entite": ("entity_id",), "etiquette": ("label_id", "domaine"), "zone": ("area_id", "domaine")}[cible["type"]]
    element["cible"] = {"type": cible["type"], **{k: cible[k] for k in cles}}

    action = element["action"]
    if action == ACT_PERSO:
        if not admin:
            raise ElementInvalide("perso_admin")
        if not element.get("perso"):
            raise ElementInvalide("perso_vide")
    else:
        element.pop("perso", None)
        domaine = domaine_element(element)
        if action not in ACTIONS_PAR_DOMAINE.get(domaine or "", []):
            raise ElementInvalide("action_impossible")

    p = element["parametres"]
    if action == ACT_HORS_GEL and "temperature" not in p:
        p["temperature"] = 12.0
    if action == ACT_PRESET and not p.get("preset"):
        raise ElementInvalide("preset_vide")
    if action == ACT_OPTION and not p.get("option"):
        raise ElementInvalide("option_vide")
    if action == ACT_VALEUR and "valeur" not in p:
        raise ElementInvalide("valeur_vide")

    rep = element["reprise"]
    mode = rep["mode"]
    if action == ACT_LANCER or (action != ACT_PERSO and domaine_element(element) not in DOMAINES_RESTAURABLES):
        rep = {"mode": REP_AUCUNE}
    elif action == ACT_PERSO and not (element["perso"].get("reprise")) and mode != REP_AUCUNE:
        raise ElementInvalide("perso_sans_reprise")
    elif mode == REP_HEURES:
        rep = {"mode": mode, "heures": rep.get("heures") or 4}
    elif mode == REP_VEILLE:
        rep = {"mode": mode, "heure": rep.get("heure") or "06:30"}
    elif mode == REP_FIXE:
        quand = dt_util.parse_datetime(rep.get("date") or "")
        if quand is None:
            raise ElementInvalide("date_invalide")
        rep = {"mode": mode, "date": quand.isoformat()}
    else:
        rep = {"mode": mode}
    element["reprise"] = rep
    element.setdefault("id", nouvel_id())
    return element


# ---------------------------------------------------------------- cibles


def entites_de(hass: HomeAssistant, element: dict) -> list[str]:
    """Entités visées par un élément, résolues au moment de l'appel."""
    cible = element["cible"]
    if cible["type"] == "entite":
        return [cible["entity_id"]]
    domaine = cible.get("domaine")
    reg = er.async_get(hass)
    devices = dr.async_get(hass)
    trouvees: list[str] = []
    for entree in reg.entities.values():
        if entree.domain != domaine or entree.disabled_by is not None:
            continue
        appareil = devices.async_get(entree.device_id) if entree.device_id else None
        if cible["type"] == "etiquette":
            ok = cible["label_id"] in entree.labels or bool(appareil and cible["label_id"] in appareil.labels)
        else:
            zone = entree.area_id or (appareil.area_id if appareil else None)
            ok = zone == cible["area_id"]
        if ok:
            trouvees.append(entree.entity_id)
    return sorted(trouvees)


def nom_cible(hass: HomeAssistant, element: dict) -> str:
    if element.get("nom"):
        return element["nom"]
    cible = element["cible"]
    if cible["type"] == "entite":
        etat = hass.states.get(cible["entity_id"])
        return etat.name if etat else cible["entity_id"]
    if cible["type"] == "etiquette":
        from homeassistant.helpers import label_registry as lr

        label = lr.async_get(hass).async_get_label(cible["label_id"])
        return label.name if label else cible["label_id"]
    zone = ar.async_get(hass).async_get_area(cible["area_id"])
    return zone.name if zone else cible["area_id"]


# ---------------------------------------------------------------- photo et remise en état


def photo(hass: HomeAssistant, entity_id: str) -> dict | None:
    """État à retenir avant de couper (None si l'entité n'a pas d'état exploitable)."""
    etat = hass.states.get(entity_id)
    if etat is None or etat.state in ETATS_INCONNUS:
        return None
    a = etat.attributes
    domaine = entity_id.split(".")[0]
    attrs: dict[str, Any] = {}
    if domaine == "climate":
        attrs = {k: a.get(k) for k in ("temperature", "preset_mode", "target_temp_low", "target_temp_high") if a.get(k) is not None}
    elif domaine == "water_heater":
        attrs = {k: a.get(k) for k in ("away_mode", "operation_mode", "temperature") if a.get(k) is not None}
    elif domaine == "cover":
        if a.get("current_position") is not None:
            attrs["position"] = a.get("current_position")
    return {"etat": etat.state, "attr": attrs}


async def _appel(hass: HomeAssistant, service: str, data: dict, ctx: Context) -> None:
    domaine, nom = service.split(".", 1)
    await hass.services.async_call(domaine, nom, data, blocking=True, context=ctx)


async def appliquer(hass: HomeAssistant, entity_id: str, element: dict, ctx: Context) -> None:
    """Action du départ sur une entité."""
    domaine = entity_id.split(".")[0]
    action = element["action"]
    p = element.get("parametres") or {}
    cible = {"entity_id": entity_id}
    if action == ACT_ETEINDRE:
        if domaine == "climate":
            await _appel(hass, "climate.set_hvac_mode", {**cible, "hvac_mode": "off"}, ctx)
        elif domaine == "water_heater":
            await _appel(hass, "water_heater.turn_off", cible, ctx)
        else:
            await _appel(hass, f"{domaine}.turn_off", cible, ctx)
    elif action == ACT_PAUSE:
        await _appel(hass, "automation.turn_off", {**cible, "stop_actions": True}, ctx)
    elif action == ACT_HORS_GEL:
        etat = hass.states.get(entity_id)
        if etat is not None and etat.state == "off":
            return  # chauffage déjà arrêté (ex. un poêle l'été) : on ne l'allume pas pour le hors-gel
        modes = (etat.attributes.get("hvac_modes") if etat else None) or []
        donnees = {**cible, "temperature": p.get("temperature", 12.0)}
        if "heat" in modes and (etat is None or etat.state != "heat"):
            donnees["hvac_mode"] = "heat"
        await _appel(hass, "climate.set_temperature", donnees, ctx)
    elif action == ACT_PRESET:
        await _appel(hass, "climate.set_preset_mode", {**cible, "preset_mode": p["preset"]}, ctx)
    elif action == ACT_ABSENCE:
        await _appel(hass, "water_heater.set_away_mode", {**cible, "away_mode": True}, ctx)
    elif action == ACT_FERMER:
        await _appel(hass, "cover.close_cover", cible, ctx)
    elif action == ACT_OPTION:
        await _appel(hass, f"{domaine}.select_option", {**cible, "option": p["option"]}, ctx)
    elif action == ACT_VALEUR:
        await _appel(hass, f"{domaine}.set_value", {**cible, "value": p["valeur"]}, ctx)
    elif action == ACT_LANCER:
        await _appel(hass, f"{domaine}.turn_on", cible, ctx)


async def remettre(hass: HomeAssistant, entity_id: str, avant: dict, ctx: Context) -> None:
    """Remet une entité dans l'état retenu au départ."""
    domaine = entity_id.split(".")[0]
    etat_avant = avant.get("etat")
    attr = avant.get("attr") or {}
    cible = {"entity_id": entity_id}
    if domaine in ON_OFF or domaine == "automation":
        allume = etat_avant != "off"
        await _appel(hass, f"{domaine}.{'turn_on' if allume else 'turn_off'}", cible, ctx)
    elif domaine == "climate":
        await _appel(hass, "climate.set_hvac_mode", {**cible, "hvac_mode": etat_avant}, ctx)
        if etat_avant != "off":
            if attr.get("preset_mode") and attr["preset_mode"] != "none":
                await _appel(hass, "climate.set_preset_mode", {**cible, "preset_mode": attr["preset_mode"]}, ctx)
            elif attr.get("temperature") is not None:
                await _appel(hass, "climate.set_temperature", {**cible, "temperature": attr["temperature"]}, ctx)
            elif attr.get("target_temp_low") is not None and attr.get("target_temp_high") is not None:
                await _appel(
                    hass, "climate.set_temperature",
                    {**cible, "target_temp_low": attr["target_temp_low"], "target_temp_high": attr["target_temp_high"]}, ctx,
                )
    elif domaine == "water_heater":
        if attr.get("away_mode") is not None:
            await _appel(hass, "water_heater.set_away_mode", {**cible, "away_mode": attr["away_mode"] == "on"}, ctx)
        if etat_avant == "off":
            await _appel(hass, "water_heater.turn_off", cible, ctx)
        elif attr.get("operation_mode"):
            await _appel(hass, "water_heater.set_operation_mode", {**cible, "operation_mode": attr["operation_mode"]}, ctx)
        else:
            await _appel(hass, "water_heater.turn_on", cible, ctx)
    elif domaine == "cover":
        if attr.get("position") is not None:
            await _appel(hass, "cover.set_cover_position", {**cible, "position": attr["position"]}, ctx)
        elif etat_avant == "open":
            await _appel(hass, "cover.open_cover", cible, ctx)
    elif domaine in ("select", "input_select"):
        await _appel(hass, f"{domaine}.select_option", {**cible, "option": etat_avant}, ctx)
    elif domaine in ("number", "input_number"):
        await _appel(hass, f"{domaine}.set_value", {**cible, "value": float(etat_avant)}, ctx)


async def action_perso(hass: HomeAssistant, action: dict, ctx: Context) -> None:
    """Action libre (réservée aux administrateurs à l'enregistrement)."""
    domaine, nom = action["action"].split(".", 1)
    if not hass.services.has_service(domaine, nom):
        raise vol.Invalid(f"service_inconnu: {action['action']}")
    await hass.services.async_call(
        domaine, nom, dict(action.get("data") or {}), blocking=True, context=ctx,
        target={"entity_id": list(action["entity_id"])} if action.get("entity_id") else None,
    )


# ---------------------------------------------------------------- reprises


def heure_reprise(element: dict, retour: datetime) -> datetime | None:
    """Moment de la reprise anticipée (None : pas de reprise anticipée)."""
    rep = element.get("reprise") or {}
    mode = rep.get("mode")
    if mode == REP_HEURES:
        return retour - timedelta(hours=int(rep.get("heures") or 4))
    if mode == REP_VEILLE:
        h, m = (int(x) for x in (rep.get("heure") or "06:30").split(":"))
        veille = dt_util.as_local(retour).date() - timedelta(days=1)
        return datetime.combine(veille, time(h, m), tzinfo=dt_util.get_default_time_zone())
    if mode == REP_FIXE:
        quand = dt_util.parse_datetime(rep.get("date") or "")
        if quand is None:
            return None
        return quand if quand.tzinfo else quand.replace(tzinfo=dt_util.get_default_time_zone())
    return None
