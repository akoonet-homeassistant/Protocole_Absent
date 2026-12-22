"""Commandes websocket du panneau et de la carte.

Tout le monde peut consulter, partir, prolonger et revenir (comme avec la carte).
La liste des éléments et les réglages sont réservés aux administrateurs ;
les actions personnalisées aussi, car elles peuvent appeler n'importe quel service.
"""

from __future__ import annotations

import voluptuous as vol
from homeassistant.components import websocket_api
from homeassistant.core import HomeAssistant, callback
from homeassistant.helpers import area_registry as ar
from homeassistant.helpers import config_validation as cv
from homeassistant.helpers import entity_registry as er
from homeassistant.helpers import label_registry as lr
from homeassistant.util import dt as dt_util

from . import elements as E
from . import liaisons as L
from .const import ACTIONS_PAR_DOMAINE, CATEGORIES, DOMAIN, ELEMENTS_MAX, PRESENCE_ABSENTE, PRESENCE_ARRIVEE, VERSION
from .moteur import AbsenceInvalide, Moteur

RE_HEURE = r"^([01]\d|2[0-3]):[0-5]\d$"

SCHEMA_REGLAGES = vol.Schema(
    {
        vol.Optional("liaisons"): vol.Schema(
            {
                vol.Optional("simulateur"): vol.Schema(
                    {vol.Optional("actif"): bool, vol.Optional("option"): vol.All(str, vol.Length(max=60))}
                ),
                vol.Optional("alarme"): vol.Schema(
                    {
                        vol.Optional("actif"): bool,
                        vol.Optional("entity_id"): vol.Any(None, vol.All(str, vol.Match(r"^alarm_control_panel\.[a-z0-9_]+$"))),
                        vol.Optional("mode"): vol.In(["armed_away", "armed_vacation", "armed_home", "armed_night"]),
                        vol.Optional("attente"): vol.All(vol.Coerce(int), vol.Range(min=0, max=120)),
                    }
                ),
                vol.Optional("volets_intelligents"): vol.Schema(
                    {
                        vol.Optional("actif"): bool,
                        vol.Optional("scenario"): vol.All(str, vol.Length(max=60)),
                        vol.Optional("horaires"): bool,
                    }
                ),
            }
        ),
        vol.Optional("volets"): vol.Schema(
            {vol.Optional("garde"): bool, vol.Optional("respecter_utilisateur"): bool, vol.Optional("prevenir"): bool}
        ),
        vol.Optional("retour"): vol.Schema(
            {vol.Optional("heure"): vol.All(str, vol.Match(RE_HEURE)), vol.Optional("resume"): bool}
        ),
        vol.Optional("encart_liaisons"): bool,
        vol.Optional("presence"): vol.Schema(
            {
                vol.Optional("personnes"): vol.All([vol.All(str, vol.Match(r"^person\.[a-z0-9_]+$"))], vol.Length(max=20)),
                vol.Optional("arrivee"): vol.In(PRESENCE_ARRIVEE),
                vol.Optional("personne_absente"): vol.In(PRESENCE_ABSENTE),
            }
        ),
        vol.Optional("notifications"): vol.Schema(
            {
                vol.Optional("cibles"): vol.All(
                    [vol.All(str, vol.Match(r"^(persistent_notification|notify\.[a-z0-9_]+)$"))], vol.Length(max=10)
                ),
                vol.Optional("retenir"): bool,
            }
        ),
    }
)


def _moteur(hass: HomeAssistant) -> Moteur | None:
    return next(iter((hass.data.get(DOMAIN) or {}).values()), None)


def _commande(admin: bool = False):
    """Renvoie une erreur propre si l'intégration n'est pas chargée (ou l'utilisateur pas administrateur)."""

    def decorateur(fonction):
        async def enveloppe(hass: HomeAssistant, connection, msg: dict) -> None:
            moteur = _moteur(hass)
            if moteur is None:
                connection.send_error(msg["id"], "non_configure", "Protocole Absent n'est pas configuré")
                return
            if admin and not connection.user.is_admin:
                connection.send_error(msg["id"], websocket_api.ERR_UNAUTHORIZED, "Unauthorized")
                return
            try:
                await fonction(hass, connection, msg, moteur)
            except AbsenceInvalide as err:
                connection.send_error(msg["id"], err.code, err.code)
            except vol.Invalid as err:
                connection.send_error(msg["id"], "invalide", str(err.msg if hasattr(err, "msg") else err))

        return enveloppe

    return decorateur


def _services_notification(hass: HomeAssistant) -> list[str]:
    services = [f"notify.{nom}" for nom in sorted(hass.services.async_services_for_domain("notify"))]
    services = [s for s in services if s not in ("notify.send_message", "notify.persistent_notification")]
    registre = er.async_get(hass)
    entites = sorted(
        e for e in hass.states.async_entity_ids("notify")
        if e not in services and getattr(registre.async_get(e), "platform", None) != "mobile_app"
    )
    return ["persistent_notification", *services, *entites]


def _decrire(hass: HomeAssistant, moteur: Moteur, element: dict) -> dict:
    """Élément enrichi pour l'affichage (nom, nombre d'entités, prochaine reprise)."""
    entites = E.entites_de(hass, element) if element["action"] != "personnalisee" else list(
        (element.get("perso") or {}).get("depart", {}).get("entity_id") or []
    )
    return {
        **element,
        "nom_affiche": E.nom_cible(hass, element) if element["action"] != "personnalisee" or element.get("nom") else element["perso"]["depart"]["action"],
        "n_entites": len(entites),
        "entites": entites[:30],
        "domaine": E.domaine_element(element),
        "manquante": element["cible"]["type"] == "entite" and hass.states.get(element["cible"]["entity_id"]) is None,
    }


def _session_publique(moteur: Moteur) -> dict:
    s = moteur.session
    return {
        "statut": s["statut"],
        "depart": s.get("depart"),
        "debut": s.get("debut"),
        "retour": s.get("retour"),
        "par": s.get("par"),
        "coupes": s["coupes"],
        "reprises_faites": s["reprises_faites"],
        "non_coupes": s["non_coupes"],
        "erreurs": s["erreurs"][:20],
        "volets_refermes": s["volets_refermes"][:20],
        "alarme": s["alarme"][:20],
        "attente": s.get("attente"),
        "messages": s["messages"][-20:],
        "n_messages": len(s["messages"]),
        "faites": sorted(
            (
                {"nom": E.nom_cible(moteur.hass, s["plan"][i]), "categorie": s["plan"][i]["categorie"], "quand": s["reprises_quand"].get(i)}
                for i in s["reprises_faites"] if i in s["plan"]
            ),
            key=lambda r: r["quand"] or "",
        ),
    }


def _carte(hass: HomeAssistant, moteur: Moteur) -> dict:
    actifs = [e for e in moteur.elements if e.get("actif", True)]
    if moteur.en_conges:  # pendant l'absence : ce qui a vraiment été coupé
        actifs = [moteur.session["plan"][i] for i in moteur.session["coupes"] if i in moteur.session["plan"]]
    categories: dict[str, int] = {}
    for e in actifs:
        categories[e["categorie"]] = categories.get(e["categorie"], 0) + 1
    liaisons = moteur.reglages["liaisons"]
    return {
        "version": VERSION,
        "session": _session_publique(moteur),
        "brouillon": moteur.brouillon,
        "heure_retour": moteur.reglages["retour"]["heure"],
        "reprises": moteur.reprises_prevues(),
        "categories": categories,
        "n_elements": len(actifs),
        "liaisons": {
            "simulateur": bool(liaisons["simulateur"]["actif"] and L.simulateur_mode(hass)),
            "alarme": bool(liaisons["alarme"]["actif"] and (liaisons["alarme"].get("entity_id") or L.alarme_protocole(hass))),
            "volets_intelligents": bool(liaisons["volets_intelligents"]["actif"] and L.volets_scenario(hass)),
        },
        "garde_volets": bool(moteur.reglages["volets"]["garde"]),
    }


@callback
def async_enregistrer(hass: HomeAssistant) -> None:
    for commande in (
        ws_etat, ws_carte, ws_apercu, ws_activer, ws_revenir, ws_prolonger, ws_annuler, ws_garde,
        ws_element, ws_categorie, ws_supprimer, ws_ajouter, ws_ignorer, ws_retablir, ws_reglages, ws_analyser, ws_vider,
    ):
        websocket_api.async_register_command(hass, commande)


# ---------------------------------------------------------------- lecture


@websocket_api.websocket_command({vol.Required("type"): f"{DOMAIN}/etat"})
@websocket_api.async_response
@_commande()
async def ws_etat(hass, connection, msg, moteur: Moteur) -> None:
    admin = connection.user.is_admin
    registre = er.async_get(hass)
    entites = []
    for entree in er.async_entries_for_config_entry(registre, moteur.entry.entry_id):
        etat = hass.states.get(entree.entity_id)
        entites.append({
            "entity_id": entree.entity_id,
            "nom": etat.name if etat else (entree.name or entree.original_name),
            "etat": etat.state if etat else None,
            "cle": entree.translation_key,
        })
    connection.send_result(msg["id"], {
        **_carte(hass, moteur),
        "admin": admin,
        "elements": [_decrire(hass, moteur, e) for e in moteur.elements],
        "propositions": [_decrire(hass, moteur, p) for p in moteur.propositions()] if admin else [],
        "ignores": [
            {"entity_id": i, "nom": hass.states.get(i).name if hass.states.get(i) else i} for i in moteur.ignores
        ] if admin else [],
        "reglages": moteur.reglages,
        "liaisons_etat": await L.async_etat(hass),
        "notifications": _services_notification(hass),
        "journal": moteur.journal[:100],
        "sejours": moteur.sejours,
        "entites": sorted(entites, key=lambda e: e["entity_id"]),
        "etiquettes": sorted(
            ({"id": lab.label_id, "nom": lab.name} for lab in lr.async_get(hass).async_list_labels()),
            key=lambda lab: lab["nom"].lower(),
        ),
        "zones": sorted(
            ({"id": a.id, "nom": a.name} for a in ar.async_get(hass).async_list_areas()), key=lambda a: a["nom"].lower()
        ),
        "actions_domaine": ACTIONS_PAR_DOMAINE,
        "elements_max": ELEMENTS_MAX,
        "volets_surveilles": moteur.volets_surveilles() if moteur.en_conges else [],
    })


@websocket_api.websocket_command({vol.Required("type"): f"{DOMAIN}/carte"})
@websocket_api.async_response
@_commande()
async def ws_carte(hass, connection, msg, moteur: Moteur) -> None:
    connection.send_result(msg["id"], _carte(hass, moteur))


@websocket_api.websocket_command({vol.Required("type"): f"{DOMAIN}/apercu", vol.Required("retour"): str})
@websocket_api.async_response
@_commande()
async def ws_apercu(hass, connection, msg, moteur: Moteur) -> None:
    """Reprises qui auraient lieu avec cette date de retour (fenêtre de la carte, avant d'activer)."""
    retour = dt_util.parse_datetime(msg["retour"])
    if retour is None:
        connection.send_error(msg["id"], "date_invalide", "date_invalide")
        return
    if retour.tzinfo is None:
        retour = retour.replace(tzinfo=dt_util.get_default_time_zone())
    plan = None if moteur.en_conges else [e for e in moteur.elements if e.get("actif", True)]
    connection.send_result(msg["id"], {"reprises": moteur.reprises_prevues(retour, plan)})


# ---------------------------------------------------------------- partir et revenir (tous les utilisateurs)


def _date_msg(valeur: str | None):
    if not valeur:
        return None
    quand = dt_util.parse_datetime(valeur)
    if quand is None:
        raise AbsenceInvalide("date_invalide")
    return quand


@websocket_api.websocket_command(
    {vol.Required("type"): f"{DOMAIN}/activer", vol.Required("retour"): str, vol.Optional("depart"): vol.Any(None, str)}
)
@websocket_api.async_response
@_commande()
async def ws_activer(hass, connection, msg, moteur: Moteur) -> None:
    await moteur.async_activer(_date_msg(msg["retour"]), _date_msg(msg.get("depart")), connection.user)
    connection.send_result(msg["id"], _carte(hass, moteur))


@websocket_api.websocket_command({vol.Required("type"): f"{DOMAIN}/prolonger", vol.Required("retour"): str})
@websocket_api.async_response
@_commande()
async def ws_prolonger(hass, connection, msg, moteur: Moteur) -> None:
    await moteur.async_prolonger(_date_msg(msg["retour"]), connection.user)
    connection.send_result(msg["id"], _carte(hass, moteur))


@websocket_api.websocket_command({vol.Required("type"): f"{DOMAIN}/revenir"})
@websocket_api.async_response
@_commande()
async def ws_revenir(hass, connection, msg, moteur: Moteur) -> None:
    await moteur.async_revenir("manuel", connection.user)
    connection.send_result(msg["id"], _carte(hass, moteur))


@websocket_api.websocket_command({vol.Required("type"): f"{DOMAIN}/annuler"})
@websocket_api.async_response
@_commande()
async def ws_annuler(hass, connection, msg, moteur: Moteur) -> None:
    await moteur.async_annuler_depart()
    connection.send_result(msg["id"], _carte(hass, moteur))


@websocket_api.websocket_command({vol.Required("type"): f"{DOMAIN}/garde", vol.Required("actif"): bool})
@websocket_api.async_response
@_commande()
async def ws_garde(hass, connection, msg, moteur: Moteur) -> None:
    """Garde-fou des volets coupé ou remis depuis la carte (ex. quelqu'un passe arroser les plantes)."""
    moteur.changer_reglages({"volets": {"garde": msg["actif"]}})
    connection.send_result(msg["id"], _carte(hass, moteur))


# ---------------------------------------------------------------- configuration (administrateurs)


@websocket_api.websocket_command({vol.Required("type"): f"{DOMAIN}/element", vol.Required("element"): dict})
@websocket_api.async_response
@_commande(admin=True)
async def ws_element(hass, connection, msg, moteur: Moteur) -> None:
    element = moteur.enregistrer_element(msg["element"], connection.user.is_admin)
    connection.send_result(msg["id"], {"id": element["id"]})


@websocket_api.websocket_command(
    {vol.Required("type"): f"{DOMAIN}/categorie", vol.Required("categorie"): vol.In(CATEGORIES), vol.Required("actif"): bool}
)
@websocket_api.async_response
@_commande(admin=True)
async def ws_categorie(hass, connection, msg, moteur: Moteur) -> None:
    connection.send_result(msg["id"], {"modifies": moteur.activer_categorie(msg["categorie"], msg["actif"])})


@websocket_api.websocket_command(
    # « element_id » et pas « id » : « id » est le numéro du message websocket
    {vol.Required("type"): f"{DOMAIN}/supprimer", vol.Required("element_id"): str, vol.Optional("ignorer", default=True): bool}
)
@websocket_api.async_response
@_commande(admin=True)
async def ws_supprimer(hass, connection, msg, moteur: Moteur) -> None:
    moteur.supprimer_element(msg["element_id"], msg["ignorer"], connection.user.is_admin)
    connection.send_result(msg["id"], {})


@websocket_api.websocket_command(
    {vol.Required("type"): f"{DOMAIN}/ajouter", vol.Required("elements"): vol.All([dict], vol.Length(min=1, max=ELEMENTS_MAX))}
)
@websocket_api.async_response
@_commande(admin=True)
async def ws_ajouter(hass, connection, msg, moteur: Moteur) -> None:
    n = moteur.ajouter(msg["elements"], connection.user.is_admin)
    connection.send_result(msg["id"], {"ajoutes": n})


@websocket_api.websocket_command(
    {vol.Required("type"): f"{DOMAIN}/ignorer", vol.Required("entites"): vol.All([cv.entity_id], vol.Length(min=1, max=ELEMENTS_MAX))}
)
@websocket_api.async_response
@_commande(admin=True)
async def ws_ignorer(hass, connection, msg, moteur: Moteur) -> None:
    moteur.ignorer(msg["entites"])
    connection.send_result(msg["id"], {})


@websocket_api.websocket_command(
    {vol.Required("type"): f"{DOMAIN}/retablir", vol.Required("entites"): vol.All([cv.entity_id], vol.Length(min=1, max=2000))}
)
@websocket_api.async_response
@_commande(admin=True)
async def ws_retablir(hass, connection, msg, moteur: Moteur) -> None:
    moteur.retablir(msg["entites"])
    connection.send_result(msg["id"], {})


@websocket_api.websocket_command({vol.Required("type"): f"{DOMAIN}/reglages", vol.Required("reglages"): dict})
@websocket_api.async_response
@_commande(admin=True)
async def ws_reglages(hass, connection, msg, moteur: Moteur) -> None:
    moteur.changer_reglages(SCHEMA_REGLAGES(msg["reglages"]))
    connection.send_result(msg["id"], {"reglages": moteur.reglages})


@websocket_api.websocket_command({vol.Required("type"): f"{DOMAIN}/analyser"})
@websocket_api.async_response
@_commande(admin=True)
async def ws_analyser(hass, connection, msg, moteur: Moteur) -> None:
    propositions = moteur.propositions(forcer=True)
    connection.send_result(msg["id"], {"n": len(propositions)})


@websocket_api.websocket_command({vol.Required("type"): f"{DOMAIN}/vider"})
@websocket_api.async_response
@_commande(admin=True)
async def ws_vider(hass, connection, msg, moteur: Moteur) -> None:
    moteur.vider_journal()
    connection.send_result(msg["id"], {})
