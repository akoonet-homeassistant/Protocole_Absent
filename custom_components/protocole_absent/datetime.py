"""Dates « Départ » et « Retour ».

Hors absence, elles préparent le prochain départ (sans rien lancer).
Pendant l'absence, changer « Retour » prolonge ou raccourcit le séjour.
"""

from __future__ import annotations

from datetime import datetime

from homeassistant.components.datetime import DateTimeEntity
from homeassistant.config_entries import ConfigEntry
from homeassistant.core import HomeAssistant
from homeassistant.exceptions import ServiceValidationError
from homeassistant.helpers.entity_platform import AddEntitiesCallback
from homeassistant.util import dt as dt_util

from .const import DOMAIN, ST_INACTIF, ST_PROGRAMME
from .entity import EntiteAbsent
from .moteur import AbsenceInvalide, Moteur


async def async_setup_entry(hass: HomeAssistant, entry: ConfigEntry, async_add_entities: AddEntitiesCallback) -> None:
    moteur: Moteur = hass.data[DOMAIN][entry.entry_id]
    async_add_entities([DateAbsence(moteur, "depart"), DateAbsence(moteur, "retour")])


class DateAbsence(EntiteAbsent, DateTimeEntity):
    _plateforme = "datetime"
    def __init__(self, moteur: Moteur, cle: str) -> None:
        super().__init__(moteur, cle)
        self.cle = cle
        self._attr_icon = "mdi:airplane-takeoff" if cle == "depart" else "mdi:airplane-landing"

    @property
    def native_value(self) -> datetime | None:
        m = self.moteur
        valeur = m.session.get(self.cle) if m.statut != ST_INACTIF else m.brouillon.get(self.cle)
        quand = dt_util.parse_datetime(valeur) if valeur else None
        return dt_util.as_utc(quand) if quand else None

    async def async_set_value(self, value: datetime) -> None:
        m = self.moteur
        try:
            if self.cle == "retour" and m.statut != ST_INACTIF:
                await m.async_prolonger(value)
            elif self.cle == "depart" and m.statut == ST_PROGRAMME:
                retour = m.retour
                await m.async_annuler_depart()
                await m.async_activer(retour, value)
            elif m.statut == ST_INACTIF:
                m.changer_brouillon(self.cle, dt_util.as_local(value))
            else:
                raise AbsenceInvalide("deja_parti")
        except AbsenceInvalide as err:
            raise ServiceValidationError(translation_domain=DOMAIN, translation_key=err.code) from err
