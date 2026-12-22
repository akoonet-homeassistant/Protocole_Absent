"""Moteur de Protocole Absent : départ, reprises anticipées, retour, garde-fou des volets."""

from __future__ import annotations

import asyncio
import copy
import logging
import math
import time
from datetime import datetime, timedelta
from typing import Any

from homeassistant.config_entries import ConfigEntry
from homeassistant.core import CALLBACK_TYPE, Context, Event, EventStateChangedData, HomeAssistant, callback
from homeassistant.exceptions import HomeAssistantError
from homeassistant.helpers.dispatcher import async_dispatcher_send
from homeassistant.helpers.event import (
    async_call_later,
    async_track_point_in_time,
    async_track_state_change_event,
    async_track_time_interval,
)
from homeassistant.helpers.start import async_at_started
from homeassistant.helpers.storage import Store
from homeassistant.util import dt as dt_util

from . import detection
from . import elements as E
from . import liaisons as L
from .const import (
    ACT_FERMER,
    ACT_PERSO,
    CAT_VOLETS,
    CATEGORIES,
    DOMAIN,
    DUREE_MAX_JOURS,
    ELEMENTS_MAX,
    ETATS_ARMES,
    FORMAT_STOCKAGE,
    ACTION_PAS_ENCORE,
    ACTION_RENTRE,
    J_ALARME,
    J_ANNULE,
    J_ARRIVEE,
    J_ATTENTE,
    J_DEPART,
    J_ERREUR,
    J_MESSAGE,
    J_PROGRAMME,
    J_PROLONGE,
    J_REPRISE,
    J_RETOUR,
    J_VOLET,
    JOURNAL_MAX,
    MESSAGES_MAX,
    MODES_ARMEMENT,
    REP_AUCUNE,
    SEJOURS_MAX,
    SIGNAL_MAJ,
    ST_ABSENT,
    ST_INACTIF,
    ST_PROGRAMME,
    ST_REVEIL,
)

_LOGGER = logging.getLogger(__name__)

DELAI_GARDE_S = 3  # délai avant de refermer un volet rouvert
GARDE_MAX_PAR_HEURE = 3  # au-delà, on arrête de lutter et on prévient
ANALYSE_CACHE_S = 60

REGLAGES_DEFAUT: dict[str, Any] = {
    "liaisons": {
        "simulateur": {"actif": True, "option": "Auto"},
        "alarme": {"actif": True, "entity_id": None, "mode": "armed_away", "attente": 10},
        "volets_intelligents": {"actif": True, "scenario": "Absents", "horaires": True},
    },
    "volets": {"garde": True, "respecter_utilisateur": True, "prevenir": True},
    "retour": {"heure": "00:00", "resume": True},
    "notifications": {"cibles": ["persistent_notification"], "retenir": True},
    "encart_liaisons": True,  # encart « Pour aller plus loin » du premier lancement
    # Présence : personnes suivies, arrivée avant la date de retour, personne à la maison à la date de retour
    "presence": {"personnes": [], "arrivee": "demander", "personne_absente": "revenir"},
}

SESSION_VIDE: dict[str, Any] = {
    "statut": ST_INACTIF,
    "depart": None,
    "retour": None,
    "debut": None,
    "par": None,
    "plan": {},  # copie des éléments au départ : {id: élément}
    "ordre": [],  # ordre de passage au départ
    "photos": {},  # {id élément: {entity_id: photo}}
    "coupes": [],
    "non_coupes": [],  # reprise déjà passée au moment du départ
    "reprises_faites": [],
    "reprises_quand": {},  # {id élément: moment de la reprise anticipée}
    "liaisons_avant": {},
    "messages": [],
    "erreurs": [],
    "volets_refermes": [],
    "alarme": [],
    "attente": None,  # date de retour atteinte sans personne à la maison : en attente d'une arrivée
    "arrivee_demandee": None,  # dernière notification « Êtes-vous rentrés ? »
}

DEMANDE_PAUSE = timedelta(minutes=30)  # pas deux notifications d'arrivée en moins de 30 min
DEPART_RECENT = timedelta(hours=1)  # juste après le départ, une arrivée est seulement demandée (oubli de clés…)
ETATS_INCONNUS = ("unknown", "unavailable")


def _fusion(defaut: dict, valeur: dict | None) -> dict:
    resultat = copy.deepcopy(defaut)
    for cle, v in (valeur or {}).items():
        if isinstance(v, dict) and isinstance(resultat.get(cle), dict):
            resultat[cle] = _fusion(resultat[cle], v)
        else:
            resultat[cle] = v
    return resultat


def _iso(quand: datetime | None) -> str | None:
    return dt_util.as_local(quand).isoformat() if quand else None


def _date(valeur: str | None) -> datetime | None:
    return _local(dt_util.parse_datetime(valeur)) if valeur else None


def _local(quand: datetime | None) -> datetime | None:
    """Date avec fuseau : une date sans fuseau est lue à l'heure locale de Home Assistant."""
    if quand is None:
        return None
    if quand.tzinfo is None:
        return quand.replace(tzinfo=dt_util.get_default_time_zone())
    return dt_util.as_local(quand)


class AbsenceInvalide(HomeAssistantError):
    """Demande refusée (code traduit par le panneau et la carte)."""

    def __init__(self, code: str) -> None:
        super().__init__(code)
        self.code = code


class Moteur:
    """Configuration, séjour en cours et exécution."""

    def __init__(self, hass: HomeAssistant, entry: ConfigEntry) -> None:
        self.hass = hass
        self.entry = entry
        self.store: Store = Store(hass, FORMAT_STOCKAGE, f"{DOMAIN}.{entry.entry_id}")
        self.elements: list[dict] = []
        self.ignores: list[str] = []
        self.reglages: dict = copy.deepcopy(REGLAGES_DEFAUT)
        self.session: dict = copy.deepcopy(SESSION_VIDE)
        self.brouillon: dict = {"depart": None, "retour": None}
        self.journal: list[dict] = []
        self.sejours: list[dict] = []
        self._verrou = asyncio.Lock()
        self._minuteries: list[CALLBACK_TYPE] = []
        self._ecoutes: list[CALLBACK_TYPE] = []  # garde-fou des volets et suivi de l'alarme
        self._demarrage: CALLBACK_TYPE | None = None
        self._horloge: CALLBACK_TYPE | None = None
        self._actions: CALLBACK_TYPE | None = None  # boutons des notifications de l'application mobile
        self._garde_compteur: dict[str, list[float]] = {}
        self._analyse: tuple[float, list[dict]] | None = None
        self._taches: set[asyncio.Task] = set()

    # ------------------------------------------------------------------ cycle de vie

    async def async_demarrer(self) -> None:
        donnees = await self.store.async_load() or {}
        self.elements = donnees.get("elements", [])
        self.ignores = donnees.get("ignores", [])
        self.reglages = _fusion(REGLAGES_DEFAUT, donnees.get("reglages"))
        self.session = _fusion(SESSION_VIDE, donnees.get("session"))
        self.brouillon = {"depart": None, "retour": None, **(donnees.get("brouillon") or {})}
        self.journal = donnees.get("journal", [])
        self.sejours = donnees.get("sejours", [])
        # Les entités et les autres intégrations doivent être chargées avant de rattraper un retard
        self._demarrage = async_at_started(self.hass, self._apres_demarrage)

    async def _apres_demarrage(self, _hass: HomeAssistant | None = None) -> None:
        self._demarrage = None
        self._horloge = async_track_time_interval(self.hass, self._tic, timedelta(minutes=10))
        self._actions = self.hass.bus.async_listen("mobile_app_notification_action", self._action_notification)
        await self._rattraper()
        self._planifier()
        self._abonner()

    async def async_arreter(self) -> None:
        self._annuler_minuteries()
        self._arreter_garde()
        for annuler in (self._demarrage, self._horloge, self._actions):
            if annuler:
                annuler()
        self._demarrage = self._horloge = self._actions = None
        for tache in list(self._taches):
            tache.cancel()
        await self.store.async_save(self._a_sauver())

    def _a_sauver(self) -> dict:
        return {
            "elements": self.elements,
            "ignores": self.ignores,
            "reglages": self.reglages,
            "session": self.session,
            "brouillon": self.brouillon,
            "journal": self.journal,
            "sejours": self.sejours,
        }

    def _sauver(self, tout_de_suite: bool = False) -> None:
        if tout_de_suite:
            self._lancer(self.store.async_save(self._a_sauver()), "sauvegarde")
        else:
            self.store.async_delay_save(self._a_sauver, 1)

    @callback
    def _tic(self, _now: datetime) -> None:
        """Jours restants et prochaine reprise évoluent avec le temps ; une attente vérifie aussi la présence."""
        if self.statut != ST_INACTIF:
            self.signaler()
        if self.en_conges and self.session.get("attente") and self.quelquun_present():
            self._lancer(self._revenir("arrivee", None), "arrivee")

    @callback
    def signaler(self) -> None:
        async_dispatcher_send(self.hass, SIGNAL_MAJ.format(self.entry.entry_id))

    def _lancer(self, coro, nom: str) -> None:
        tache = self.entry.async_create_background_task(self.hass, coro, f"{DOMAIN} {nom}")
        self._taches.add(tache)
        tache.add_done_callback(self._taches.discard)

    # ------------------------------------------------------------------ outils

    @property
    def langue(self) -> str:
        return "fr" if str(self.hass.config.language or "fr").startswith("fr") else "en"

    @property
    def statut(self) -> str:
        return self.session["statut"]

    @property
    def en_conges(self) -> bool:
        return self.statut in (ST_ABSENT, ST_REVEIL)

    @property
    def retour(self) -> datetime | None:
        return _date(self.session.get("retour"))

    @property
    def depart(self) -> datetime | None:
        return _date(self.session.get("depart"))

    def element(self, element_id: str) -> dict | None:
        return next((e for e in self.elements if e["id"] == element_id), None)

    def _noter(self, type_: str, detail: str = "", **extra: Any) -> None:
        self.journal.insert(0, {"quand": dt_util.now().isoformat(), "type": type_, "detail": detail[:300], **extra})
        del self.journal[JOURNAL_MAX:]

    def _nom(self, element: dict) -> str:
        return E.nom_cible(self.hass, element)

    def _contexte(self, utilisateur: str | None = None) -> Context:
        return Context(user_id=utilisateur)

    def nom_utilisateur(self, utilisateur) -> str | None:
        return getattr(utilisateur, "name", None) if utilisateur else None

    def _ordonner(self, elements: list[dict]) -> list[dict]:
        rang = {c: i for i, c in enumerate(CATEGORIES)}
        return sorted(elements, key=lambda e: rang.get(e["categorie"], 99))

    # ------------------------------------------------------------------ demandes (carte, panneau, services, entités)

    def _verifier_dates(self, retour: datetime, depart: datetime | None) -> None:
        maintenant = dt_util.now()
        if retour <= maintenant + timedelta(minutes=1):
            raise AbsenceInvalide("retour_passe")
        if retour - maintenant > timedelta(days=DUREE_MAX_JOURS):
            raise AbsenceInvalide("retour_trop_loin")
        if depart is not None and depart >= retour:
            raise AbsenceInvalide("depart_apres_retour")

    async def async_activer(
        self, retour: datetime | None, depart: datetime | None = None, utilisateur=None
    ) -> None:
        """Active le mode absent (ou le programme), ou met à jour la date de retour s'il est déjà actif."""
        retour = retour or _date(self.brouillon.get("retour"))
        if depart is None and self.brouillon.get("depart"):
            depart = _date(self.brouillon["depart"])
        if retour is None:
            raise AbsenceInvalide("retour_manquant")
        retour = _local(retour)
        depart = _local(depart)
        if self.en_conges:
            await self.async_prolonger(retour, utilisateur)
            return
        if depart is not None and depart <= dt_util.now() + timedelta(minutes=1):
            depart = None  # départ dans le passé ou imminent : on part tout de suite
        self._verifier_dates(retour, depart)
        if not any(e.get("actif", True) for e in self.elements):
            raise AbsenceInvalide("liste_vide")
        self.brouillon = {"depart": None, "retour": None}
        self.session["retour"] = _iso(retour)
        self.session["par"] = self.nom_utilisateur(utilisateur)
        if depart is not None:
            self.session.update(statut=ST_PROGRAMME, depart=_iso(depart))
            self._noter(J_PROGRAMME, "", depart=_iso(depart), retour=_iso(retour))
            self._sauver(True)
            self._planifier()
            self.signaler()
            return
        await self._partir(getattr(utilisateur, "id", None))

    async def async_prolonger(self, retour: datetime, utilisateur=None) -> None:
        """Nouvelle date de retour : les reprises sont recalculées, ce qui avait repris trop tôt est recoupé."""
        retour = _local(retour)
        if self.statut == ST_INACTIF:
            raise AbsenceInvalide("pas_actif")
        self._verifier_dates(retour, self.depart if self.statut == ST_PROGRAMME else None)
        ancien = self.session.get("retour")
        self.session["retour"] = _iso(retour)
        self.session["attente"] = None
        if self.en_conges:
            async with self._verrou:
                ctx = self._contexte(getattr(utilisateur, "id", None))
                maintenant = dt_util.now()
                for element_id in list(self.session["reprises_faites"]):
                    element = self.session["plan"].get(element_id)
                    quand = E.heure_reprise(element, retour) if element else None
                    if element and quand and quand > maintenant:
                        await self._couper(element, ctx, reprendre_photo=False)
                        self.session["reprises_faites"].remove(element_id)
                        self.session["reprises_quand"].pop(element_id, None)
                if not self.session["reprises_faites"]:
                    self.session["statut"] = ST_ABSENT
            self._abonner()
        self._noter(J_PROLONGE, "", avant=ancien, retour=_iso(retour))
        self._sauver(True)
        self._planifier()
        self.signaler()

    async def async_annuler_depart(self) -> None:
        if self.statut != ST_PROGRAMME:
            raise AbsenceInvalide("pas_programme")
        self.session = copy.deepcopy(SESSION_VIDE)
        self._noter(J_ANNULE)
        self._sauver(True)
        self._planifier()
        self.signaler()

    async def async_revenir(self, raison: str = "manuel", utilisateur=None) -> None:
        """Retour (date atteinte ou retour anticipé) : tout est remis comme avant, sauf volets et alarme."""
        if self.statut == ST_PROGRAMME:
            await self.async_annuler_depart()
            return
        if not self.en_conges:
            raise AbsenceInvalide("pas_actif")
        await self._revenir(raison, getattr(utilisateur, "id", None))

    def changer_brouillon(self, cle: str, valeur: datetime | None) -> None:
        self.brouillon[cle] = _iso(_local(valeur))
        self._sauver()
        self.signaler()

    # ------------------------------------------------------------------ départ

    async def _partir(self, utilisateur: str | None) -> None:
        async with self._verrou:
            ctx = self._contexte(utilisateur)
            retour = self.retour
            maintenant = dt_util.now()
            actifs = self._ordonner([copy.deepcopy(e) for e in self.elements if e.get("actif", True)])
            self.session.update(
                statut=ST_ABSENT, depart=None, debut=maintenant.isoformat(),
                plan={e["id"]: e for e in actifs}, ordre=[e["id"] for e in actifs],
                photos={}, coupes=[], non_coupes=[], reprises_faites=[], reprises_quand={}, erreurs=[],
                messages=[], volets_refermes=[], alarme=[], liaisons_avant={},
            )
            # Enregistré avant d'agir : une coupure de courant au milieu du départ laisse un séjour cohérent
            await self.store.async_save(self._a_sauver())

            volets_vi = self.reglages["liaisons"]["volets_intelligents"]
            # 1. volets_intelligents d'abord : il ne doit plus rouvrir ce que l'on ferme ensuite
            await self._liaison_volets_depart(ctx, volets_vi)

            for element in actifs:
                quand = E.heure_reprise(element, retour) if retour else None
                if quand and quand <= maintenant:
                    self.session["non_coupes"].append(element["id"])
                    continue
                await self._couper(element, ctx)
                if element.get("pause_apres"):
                    await asyncio.sleep(element["pause_apres"])

            await self._liaison_alarme_depart(ctx)
            await self._liaison_simulateur_depart(ctx)

            self._noter(J_DEPART, "", retour=self.session["retour"], n=len(self.session["coupes"]))
            await self.store.async_save(self._a_sauver())
        self._planifier()
        self._abonner()
        self.signaler()

    async def _couper(self, element: dict, ctx: Context, reprendre_photo: bool = True) -> None:
        """Applique l'action d'un élément et retient l'état d'avant de chaque entité visée."""
        if element["action"] == ACT_PERSO:
            try:
                await E.action_perso(self.hass, element["perso"]["depart"], ctx)
            except Exception as err:  # noqa: BLE001 — une erreur n'arrête jamais le départ
                self._erreur(element, None, err)
            if element["id"] not in self.session["coupes"]:
                self.session["coupes"].append(element["id"])
            return
        photos = self.session["photos"].setdefault(element["id"], {})
        # Rien à retenir pour un élément qui n'est jamais remis (lumières, volets…) : stockage plus léger
        retenir = reprendre_photo and (element.get("reprise") or {}).get("mode") != REP_AUCUNE
        for entity_id in E.entites_de(self.hass, element):
            if retenir and entity_id not in photos:
                avant = E.photo(self.hass, entity_id)
                if avant is not None:
                    photos[entity_id] = avant
            try:
                await E.appliquer(self.hass, entity_id, element, ctx)
            except Exception as err:  # noqa: BLE001
                self._erreur(element, entity_id, err)
        if element["id"] not in self.session["coupes"]:
            self.session["coupes"].append(element["id"])

    def _erreur(self, element: dict | None, entity_id: str | None, err: Exception) -> None:
        nom = self._nom(element) if element else ""
        detail = f"{nom} ({entity_id})" if entity_id else nom
        _LOGGER.warning("Protocole Absent : %s : %s", detail, err)
        self.session["erreurs"].append({"element": detail, "erreur": str(err)[:200]})
        del self.session["erreurs"][100:]
        self._noter(J_ERREUR, f"{detail} : {err}")

    async def _service(self, service: str, data: dict, ctx: Context, quoi: str) -> bool:
        domaine, nom = service.split(".", 1)
        try:
            await self.hass.services.async_call(domaine, nom, data, blocking=True, context=ctx)
            return True
        except Exception as err:  # noqa: BLE001
            self._erreur({"nom": quoi, "cible": {"type": "entite", "entity_id": data.get("entity_id", "")}}, None, err)
            return False

    async def _liaison_volets_depart(self, ctx: Context, conf: dict) -> None:
        if not conf.get("actif"):
            return
        scenario = L.volets_scenario(self.hass)
        avant: dict[str, Any] = {}
        # Ordre des scénarios de volets_intelligents : Été, Hiver, Absents, Désactivé
        option = L.option_choisie(self.hass, scenario, conf.get("scenario"), 2) if scenario else None
        if option:
            etat = self.hass.states.get(scenario)
            avant["scenario"] = {"entity_id": scenario, "option": etat.state if etat else None}
            await self._service("select.select_option", {"entity_id": scenario, "option": option}, ctx, "volets_intelligents")
        if conf.get("horaires"):
            allumes = [e for e in L.volets_horaires_ouverture(self.hass) if (s := self.hass.states.get(e)) and s.state == "on"]
            if allumes:
                avant["horaires"] = allumes
                await self._service("switch.turn_off", {"entity_id": allumes}, ctx, "volets_intelligents")
        self.session["liaisons_avant"]["volets_intelligents"] = avant

    async def _liaison_alarme_depart(self, ctx: Context) -> None:
        conf = self.reglages["liaisons"]["alarme"]
        alarme = conf.get("entity_id") or L.alarme_protocole(self.hass)
        if not conf.get("actif") or not alarme:
            return
        etat = self.hass.states.get(alarme)
        if etat is None or etat.state in ETATS_ARMES:
            return
        service = MODES_ARMEMENT.get(conf.get("mode"), "alarm_arm_away")
        if await self._service(f"alarm_control_panel.{service}", {"entity_id": alarme}, ctx, "alarme"):
            # Laisse les automatismes de l'armement (Protocole Alarme…) passer avant le simulateur
            await asyncio.sleep(max(0, min(int(conf.get("attente") or 0), 120)))

    async def _liaison_simulateur_depart(self, ctx: Context) -> None:
        conf = self.reglages["liaisons"]["simulateur"]
        mode = L.simulateur_mode(self.hass)
        # Ordre des modes de Lights Simulator : Arrêt, Auto, Forcé
        option = L.option_choisie(self.hass, mode, conf.get("option"), 1) if mode else None
        if not conf.get("actif") or not option:
            return
        etat = self.hass.states.get(mode)
        self.session["liaisons_avant"]["simulateur"] = {"entity_id": mode, "option": etat.state if etat else None}
        await self._service("select.select_option", {"entity_id": mode, "option": option}, ctx, "Lights Simulator")

    # ------------------------------------------------------------------ reprises et retour

    async def _reprendre(self, element_id: str) -> None:
        async with self._verrou:
            if not self.en_conges or element_id in self.session["reprises_faites"]:
                return
            element = self.session["plan"].get(element_id)
            if element is None or element_id not in self.session["coupes"]:
                return
            await self._remettre(element, Context())
            self.session["reprises_faites"].append(element_id)
            self.session["reprises_quand"][element_id] = dt_util.now().isoformat()
            self.session["statut"] = ST_REVEIL
            self._noter(J_REPRISE, self._nom(element))
            await self.store.async_save(self._a_sauver())
        self._abonner()  # un volet relancé avant le retour n'est plus surveillé
        self.signaler()

    async def _remettre(self, element: dict, ctx: Context) -> None:
        if element["action"] == ACT_PERSO:
            action = (element.get("perso") or {}).get("reprise")
            if action:
                try:
                    await E.action_perso(self.hass, action, ctx)
                except Exception as err:  # noqa: BLE001
                    self._erreur(element, None, err)
            return
        for entity_id, avant in (self.session["photos"].get(element["id"]) or {}).items():
            try:
                await E.remettre(self.hass, entity_id, avant, ctx)
            except Exception as err:  # noqa: BLE001
                self._erreur(element, entity_id, err)

    async def _revenir(self, raison: str, utilisateur: str | None) -> None:
        async with self._verrou:
            if not self.en_conges:
                return
            ctx = self._contexte(utilisateur)
            self._arreter_garde()
            ordre = [i for i in self.session["ordre"] if i in self.session["coupes"]]
            # Ordre inverse du départ : les automatisations reprennent en dernier
            for element_id in reversed(ordre):
                element = self.session["plan"][element_id]
                if element_id in self.session["reprises_faites"] or (element.get("reprise") or {}).get("mode") == REP_AUCUNE:
                    continue
                await self._remettre(element, ctx)
            await self._liaisons_retour(ctx)
            fin = dt_util.now()
            resume = self._resume(fin, raison)
            self.sejours.insert(0, resume)
            del self.sejours[SEJOURS_MAX:]
            self._noter(J_RETOUR, raison, n=len(self.session["coupes"]))
            messages = list(self.session["messages"])
            self.session = copy.deepcopy(SESSION_VIDE)
            await self.store.async_save(self._a_sauver())
        self._planifier()
        self.signaler()
        if self.reglages["retour"].get("resume"):
            await self._envoyer(*self.texte_resume(resume, messages))

    async def _liaisons_retour(self, ctx: Context) -> None:
        avant = self.session.get("liaisons_avant") or {}
        vi = avant.get("volets_intelligents") or {}
        if vi.get("horaires"):
            await self._service("switch.turn_on", {"entity_id": vi["horaires"]}, ctx, "volets_intelligents")
        scenario = vi.get("scenario") or {}
        if scenario.get("option") and scenario["option"] in L.options(self.hass, scenario.get("entity_id")):
            await self._service(
                "select.select_option", {"entity_id": scenario["entity_id"], "option": scenario["option"]}, ctx, "volets_intelligents"
            )
        sim = avant.get("simulateur") or {}
        if sim.get("option") and sim["option"] in L.options(self.hass, sim.get("entity_id")):
            await self._service("select.select_option", {"entity_id": sim["entity_id"], "option": sim["option"]}, ctx, "Lights Simulator")
        # L'alarme n'est jamais désarmée et les volets ne sont jamais rouverts automatiquement.

    # ------------------------------------------------------------------ planification

    def _annuler_minuteries(self) -> None:
        for annuler in self._minuteries:
            annuler()
        self._minuteries.clear()

    def _a(self, quand: datetime, action) -> None:
        @callback
        def _declenche(_now: datetime) -> None:
            self._lancer(action(), "minuterie")

        self._minuteries.append(async_track_point_in_time(self.hass, _declenche, quand))

    def reprises_prevues(self, retour: datetime | None = None, plan: list[dict] | None = None) -> list[dict]:
        """Reprises anticipées à venir, triées (pour les minuteries, le panneau et la carte)."""
        retour = retour or self.retour or _date(self.brouillon.get("retour"))
        if retour is None:
            return []
        if plan is None:
            if self.en_conges:
                plan = [
                    self.session["plan"][i] for i in self.session["coupes"]
                    if i not in self.session["reprises_faites"] and i in self.session["plan"]
                ]
            else:
                plan = [e for e in self.elements if e.get("actif", True)]
        resultat = []
        for element in plan:
            quand = E.heure_reprise(element, retour)
            if quand:
                resultat.append({"id": element["id"], "nom": self._nom(element), "categorie": element["categorie"], "quand": quand.isoformat()})
        return sorted(resultat, key=lambda r: r["quand"])

    def _planifier(self) -> None:
        self._annuler_minuteries()
        maintenant = dt_util.now()
        if self.statut == ST_PROGRAMME and self.depart:
            self._a(max(self.depart, maintenant + timedelta(seconds=1)), self._depart_programme)
        if self.en_conges:
            for reprise in self.reprises_prevues():
                quand = _date(reprise["quand"])
                if quand and quand > maintenant:
                    self._a(quand, lambda i=reprise["id"]: self._reprendre(i))
            if self.retour and not self.session.get("attente"):
                self._a(max(self.retour, maintenant + timedelta(seconds=1)), self._retour_date)

    async def _depart_programme(self) -> None:
        if self.statut != ST_PROGRAMME:
            return
        if self.retour and self.retour <= dt_util.now():
            await self.async_annuler_depart()
            return
        await self._partir(None)

    async def _rattraper(self) -> None:
        """Après un redémarrage : départ, reprises ou retour passés pendant la coupure."""
        maintenant = dt_util.now()
        if self.statut == ST_PROGRAMME and self.depart and self.depart <= maintenant:
            await self._depart_programme()
            return
        if not self.en_conges:
            return
        if self.retour and self.retour <= maintenant:
            await self._retour_date()
            return
        for reprise in self.reprises_prevues():
            quand = _date(reprise["quand"])
            if quand and quand <= maintenant:
                await self._reprendre(reprise["id"])

    # ------------------------------------------------------------------ garde-fou des volets et alarme

    def _arreter_garde(self) -> None:
        for annuler in self._ecoutes:
            annuler()
        self._ecoutes.clear()

    def volets_surveilles(self) -> list[str]:
        volets: set[str] = set()
        for element_id in self.session["coupes"]:
            if element_id in self.session["reprises_faites"]:
                continue
            element = self.session["plan"].get(element_id)
            if element and (element["action"] == ACT_FERMER or element["categorie"] == CAT_VOLETS):
                volets.update(e for e in E.entites_de(self.hass, element) if e.startswith("cover."))
        return sorted(volets)

    def _abonner(self) -> None:
        self._arreter_garde()
        if not self.en_conges:
            return
        if self.reglages["volets"].get("garde"):
            volets = self.volets_surveilles()
            if volets:
                self._ecoutes.append(async_track_state_change_event(self.hass, volets, self._volet_change))
        alarme = self.reglages["liaisons"]["alarme"].get("entity_id") or L.alarme_protocole(self.hass)
        if alarme:
            self._ecoutes.append(async_track_state_change_event(self.hass, [alarme], self._alarme_change))
        personnes = self.personnes_suivies()
        if personnes:
            self._ecoutes.append(async_track_state_change_event(self.hass, personnes, self._personne_change))

    @callback
    def _volet_change(self, event: Event[EventStateChangedData]) -> None:
        ancien, nouveau = event.data["old_state"], event.data["new_state"]
        if not self.en_conges or nouveau is None or ancien is None:
            return
        pos_av = ancien.attributes.get("current_position")
        pos_ap = nouveau.attributes.get("current_position")
        s_ouvre = nouveau.state in ("open", "opening") and (
            ancien.state in ("closed", "closing") or (pos_av is not None and pos_ap is not None and pos_ap > pos_av)
        )
        if not s_ouvre:
            return
        entity_id = event.data["entity_id"]
        if self.reglages["volets"].get("respecter_utilisateur") and event.context.user_id:
            return
        recent = [t for t in self._garde_compteur.get(entity_id, []) if time.monotonic() - t < 3600]
        if len(recent) >= GARDE_MAX_PAR_HEURE:
            if len(recent) == GARDE_MAX_PAR_HEURE:
                recent.append(time.monotonic())  # un seul avertissement par heure
                self._garde_compteur[entity_id] = recent
                self._lancer(self._prevenir_volet(entity_id, abandon=True), "volet")
            return
        recent.append(time.monotonic())
        self._garde_compteur[entity_id] = recent

        @callback
        def _refermer(_now) -> None:
            self._lancer(self._refermer(entity_id), "volet")

        self._ecoutes.append(async_call_later(self.hass, DELAI_GARDE_S, _refermer))

    async def _refermer(self, entity_id: str) -> None:
        if not self.en_conges:
            return
        await self._service("cover.close_cover", {"entity_id": entity_id}, Context(), entity_id)
        nom = self.hass.states.get(entity_id).name if self.hass.states.get(entity_id) else entity_id
        self.session["volets_refermes"].append({"quand": dt_util.now().isoformat(), "nom": nom})
        del self.session["volets_refermes"][100:]
        self._noter(J_VOLET, nom)
        self._sauver()
        self.signaler()
        await self._prevenir_volet(entity_id)

    async def _prevenir_volet(self, entity_id: str, abandon: bool = False) -> None:
        if not self.reglages["volets"].get("prevenir"):
            return
        etat = self.hass.states.get(entity_id)
        nom = etat.name if etat else entity_id
        if self.langue == "fr":
            titre = "Protocole Absent : volet"
            texte = (f"« {nom} » se rouvre sans cesse : il n'est plus refermé pendant une heure." if abandon
                     else f"« {nom} » s'est ouvert pendant l'absence : il a été refermé.")
        else:
            titre = "Protocole Absent: shutter"
            texte = (f"“{nom}” keeps reopening: it will not be closed again for an hour." if abandon
                     else f"“{nom}” opened during the absence: it was closed again.")
        await self._envoyer(titre, texte)

    @callback
    def _alarme_change(self, event: Event[EventStateChangedData]) -> None:
        nouveau = event.data["new_state"]
        if nouveau is not None and nouveau.state == "triggered" and self.en_conges:
            self.session["alarme"].append(dt_util.now().isoformat())
            del self.session["alarme"][50:]
            self._noter(J_ALARME, "triggered")
            self._sauver()
            self.signaler()

    # ------------------------------------------------------------------ présence

    def personnes_suivies(self) -> list[str]:
        return [p for p in self.reglages["presence"].get("personnes") or [] if p.startswith("person.")]

    def quelquun_present(self) -> bool:
        return any((e := self.hass.states.get(p)) is not None and e.state == "home" for p in self.personnes_suivies())

    def _faut_attendre(self) -> bool:
        """Date de retour atteinte : attendre une arrivée ? Jamais si aucune personne suivie n'a d'état connu."""
        if self.reglages["presence"].get("personne_absente") != "attendre":
            return False
        etats = [self.hass.states.get(p) for p in self.personnes_suivies()]
        connus = [e for e in etats if e is not None and e.state not in ETATS_INCONNUS]
        return bool(connus) and not any(e.state == "home" for e in connus)

    async def _retour_date(self) -> None:
        """Date de retour atteinte : retour, ou attente si personne n'est à la maison (selon les réglages)."""
        if not self.en_conges:
            return
        if not self._faut_attendre():
            await self._revenir("date", None)
            return
        if self.session.get("attente"):
            return
        self.session["attente"] = dt_util.now().isoformat()
        self._noter(J_ATTENTE)
        self._sauver(True)
        self.signaler()
        fr = self.langue == "fr"
        await self._envoyer(
            NOM_TITRE,
            "Date de retour atteinte, mais personne n'est à la maison. Elle reste en pause et repart dès votre arrivée."
            if fr else "Return date reached, but nobody is home. The house stays paused and restarts as soon as you arrive.",
            [(ACTION_RENTRE, "Revenir maintenant" if fr else "Return now")],
        )

    @callback
    def _personne_change(self, event: Event[EventStateChangedData]) -> None:
        ancien, nouveau = event.data["old_state"], event.data["new_state"]
        if not self.en_conges or nouveau is None or nouveau.state != "home" or (ancien is not None and ancien.state == "home"):
            return
        if self.session.get("attente"):
            self._noter(J_ARRIVEE, nouveau.name)
            self._lancer(self._revenir("arrivee", None), "arrivee")
            return
        mode = self.reglages["presence"].get("arrivee")
        if mode == "rien":
            return
        maintenant = dt_util.now()
        debut = _date(self.session.get("debut"))
        if mode == "auto" and not (debut and maintenant - debut < DEPART_RECENT):
            self._noter(J_ARRIVEE, nouveau.name)
            self._lancer(self._revenir("arrivee", None), "arrivee")
            return
        derniere = _date(self.session.get("arrivee_demandee"))
        if derniere and maintenant - derniere < DEMANDE_PAUSE:
            return
        self.session["arrivee_demandee"] = maintenant.isoformat()
        self._noter(J_ARRIVEE, nouveau.name)
        self._sauver()
        self._lancer(self._demander_retour(nouveau.name), "arrivee")

    async def _demander_retour(self, nom: str) -> None:
        fr = self.langue == "fr"
        retour = dt_util.as_local(self.retour).strftime("%d/%m %H:%M") if self.retour else "?"
        await self._envoyer(
            NOM_TITRE,
            f"{nom} est arrivé à la maison. La maison est en pause jusqu'au {retour}. Êtes-vous rentrés ?"
            if fr else f"{nom} got home. The house is paused until {retour}. Are you back?",
            [(ACTION_RENTRE, "Je suis rentré" if fr else "I'm back"), (ACTION_PAS_ENCORE, "Pas encore" if fr else "Not yet")],
        )

    @callback
    def _action_notification(self, event: Event) -> None:
        if event.data.get("action") == ACTION_RENTRE and self.en_conges:
            self._lancer(self._revenir("notification", event.context.user_id), "arrivee")

    # ------------------------------------------------------------------ notifications et résumé

    async def async_notifier(self, message: str, titre: str | None, urgent: bool) -> bool:
        """Message envoyé tout de suite, ou retenu pour le résumé du retour. Renvoie True s'il est retenu."""
        if self.en_conges and not urgent and self.reglages["notifications"].get("retenir"):
            self.session["messages"].append({"quand": dt_util.now().isoformat(), "titre": (titre or "")[:120], "message": message[:1000]})
            del self.session["messages"][:-MESSAGES_MAX]
            self._noter(J_MESSAGE, (titre or message)[:120])
            self._sauver()
            self.signaler()
            return True
        await self._envoyer(titre or NOM_TITRE, message)
        return False

    async def _envoyer(self, titre: str, message: str, actions: list[tuple[str, str]] | None = None) -> None:
        """Envoie aux destinataires choisis ; les boutons ne vont qu'à l'application mobile (notify.mobile_app_*)."""
        for cible in self.reglages["notifications"].get("cibles") or []:
            try:
                if cible == "persistent_notification":
                    await self.hass.services.async_call(
                        "persistent_notification", "create",
                        {"title": titre, "message": message, "notification_id": f"{DOMAIN}_{int(time.time())}"},
                        blocking=True,
                    )
                elif cible.startswith("notify."):
                    nom = cible.split(".", 1)[1]
                    if self.hass.services.has_service("notify", nom):
                        donnees: dict[str, Any] = {"title": titre, "message": message}
                        if actions and nom.startswith("mobile_app_"):
                            donnees["data"] = {"tag": f"{DOMAIN}_presence", "actions": [{"action": a, "title": t} for a, t in actions]}
                        await self.hass.services.async_call("notify", nom, donnees, blocking=True)
                    elif self.hass.states.get(cible):
                        await self.hass.services.async_call(
                            "notify", "send_message", {"entity_id": cible, "title": titre, "message": message}, blocking=True
                        )
            except Exception as err:  # noqa: BLE001
                _LOGGER.warning("Protocole Absent : notification %s impossible : %s", cible, err)

    def _resume(self, fin: datetime, raison: str) -> dict:
        debut = _date(self.session.get("debut")) or fin
        noms = {i: self._nom(e) for i, e in self.session["plan"].items()}
        return {
            "debut": debut.isoformat(),
            "fin": fin.isoformat(),
            "retour_prevu": self.session.get("retour"),
            "raison": raison,
            "jours": max(1, math.ceil((fin - debut).total_seconds() / 86400)),
            "coupes": len(self.session["coupes"]),
            "reprises": [noms.get(i, i) for i in self.session["reprises_faites"]],
            "non_coupes": [noms.get(i, i) for i in self.session["non_coupes"]],
            "erreurs": self.session["erreurs"][:20],
            "volets_refermes": self.session["volets_refermes"][:20],
            "alarme": self.session["alarme"][:20],
            "messages": len(self.session["messages"]),
        }

    def texte_resume(self, r: dict, messages: list[dict]) -> tuple[str, str]:
        fr = self.langue == "fr"
        d = dt_util.as_local(_date(r["debut"])).strftime("%d/%m")
        f = dt_util.as_local(_date(r["fin"])).strftime("%d/%m")
        lignes = [
            (f"Absence du {d} au {f} ({r['jours']} j)." if fr else f"Away from {d} to {f} ({r['jours']} d)."),
            (f"{r['coupes']} élément(s) coupé(s), remis comme avant (sauf volets et alarme)."
             if fr else f"{r['coupes']} item(s) paused and restored (except shutters and alarm)."),
        ]
        if r["reprises"]:
            lignes.append(("Relancé(s) avant le retour : " if fr else "Restarted before return: ") + ", ".join(r["reprises"]))
        if r["volets_refermes"]:
            noms = ", ".join(v["nom"] for v in r["volets_refermes"])
            lignes.append(("Volet(s) refermé(s) : " if fr else "Shutter(s) closed again: ") + noms)
        if r["alarme"]:
            lignes.append(f"⚠️ Alarme déclenchée {len(r['alarme'])} fois." if fr else f"⚠️ Alarm triggered {len(r['alarme'])} time(s).")
        if r["erreurs"]:
            lignes.append((f"{len(r['erreurs'])} erreur(s) : " if fr else f"{len(r['erreurs'])} error(s): ")
                          + "; ".join(e["element"] for e in r["erreurs"][:5]))
        if messages:
            lignes.append(f"{len(messages)} message(s) reçu(s) pendant l'absence :" if fr else f"{len(messages)} message(s) received while away:")
            for m in messages[:20]:
                quand = dt_util.as_local(_date(m["quand"])).strftime("%d/%m %H:%M")
                lignes.append(f"• {quand} — {m['titre'] + ' : ' if m['titre'] else ''}{m['message']}")
        titre = "Protocole Absent : bon retour !" if fr else "Protocole Absent: welcome home!"
        return titre, "\n".join(lignes)

    # ------------------------------------------------------------------ configuration (panneau)

    def propositions(self, forcer: bool = False) -> list[dict]:
        if forcer or self._analyse is None or time.monotonic() - self._analyse[0] > ANALYSE_CACHE_S:
            self._analyse = (time.monotonic(), detection.analyser(self.hass, self.elements, self.ignores))
        return self._analyse[1]

    def _modifie(self) -> None:
        self._analyse = None
        self._sauver()
        self._planifier()
        self.signaler()

    def enregistrer_element(self, brut: dict, admin: bool) -> dict:
        existant = self.element(str(brut.get("id") or ""))
        if existant and existant["action"] == "personnalisee" and not admin:
            raise E.ElementInvalide("perso_admin")
        element = E.valider(brut, admin)
        if existant:
            self.elements[self.elements.index(existant)] = element
        else:
            if len(self.elements) >= ELEMENTS_MAX:
                raise E.ElementInvalide("trop_elements")
            self.elements.append(element)
        self._modifie()
        return element

    def ajouter(self, bruts: list[dict], admin: bool) -> int:
        n = 0
        for brut in bruts:
            if len(self.elements) >= ELEMENTS_MAX:
                break
            element = E.valider(brut, admin)
            if self.element(element["id"]):
                element["id"] = E.nouvel_id()
            self.elements.append(element)
            n += 1
        self._modifie()
        return n

    def supprimer_element(self, element_id: str, ignorer: bool, admin: bool) -> None:
        element = self.element(element_id)
        if element is None:
            return
        if element["action"] == "personnalisee" and not admin:
            raise E.ElementInvalide("perso_admin")
        self.elements.remove(element)
        if ignorer and element["cible"]["type"] == "entite":
            self.ignorer([element["cible"]["entity_id"]])
        self._modifie()

    def activer_categorie(self, categorie: str, actif: bool) -> int:
        """Interrupteur d'une catégorie : tous ses éléments coupés ou tous gardés."""
        n = 0
        for element in self.elements:
            if element["categorie"] == categorie and element.get("actif", True) != actif:
                element["actif"] = actif
                n += 1
        self._modifie()
        return n

    def ignorer(self, entites: list[str]) -> None:
        for entity_id in entites:
            if entity_id not in self.ignores:
                self.ignores.append(entity_id)
        del self.ignores[:-2000]
        self._modifie()

    def retablir(self, entites: list[str]) -> None:
        self.ignores = [e for e in self.ignores if e not in entites]
        self._modifie()

    def changer_reglages(self, nouveaux: dict) -> None:
        self.reglages = _fusion(self.reglages, nouveaux)
        self._modifie()
        self._abonner()

    def vider_journal(self) -> None:
        self.journal.clear()
        self.sejours.clear()
        self._sauver()
        self.signaler()


NOM_TITRE = "Protocole Absent"
