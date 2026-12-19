"""Capteurs : statut, jours restants, prochaine reprise, éléments coupés, messages retenus."""

from __future__ import annotations

import math
from datetime import datetime
from typing import Any

from homeassistant.components.sensor import SensorDeviceClass, SensorEntity
from homeassistant.config_entries import ConfigEntry
from homeassistant.const import UnitOfTime
from homeassistant.core import HomeAssistant
from homeassistant.helpers.entity_platform import AddEntitiesCallback
from homeassistant.util import dt as dt_util

from .const import DOMAIN, STATUTS
from .entity import EntiteAbsent
from .moteur import Moteur


async def async_setup_entry(hass: HomeAssistant, entry: ConfigEntry, async_add_entities: AddEntitiesCallback) -> None:
    moteur: Moteur = hass.data[DOMAIN][entry.entry_id]
    async_add_entities(
        [
            Statut(moteur, "statut"),
            JoursRestants(moteur, "jours_restants"),
            ProchaineReprise(moteur, "prochaine_reprise"),
            ElementsCoupes(moteur, "elements_coupes"),
            MessagesRetenus(moteur, "messages_retenus"),
        ]
    )


class Statut(EntiteAbsent, SensorEntity):
    _plateforme = "sensor"
    _attr_device_class = SensorDeviceClass.ENUM
    _attr_options = STATUTS
    _attr_icon = "mdi:bag-suitcase-outline"

    @property
    def native_value(self) -> str:
        return self.moteur.statut

    @property
    def extra_state_attributes(self) -> dict[str, Any]:
        s = self.moteur.session
        return {"depart": s.get("depart") or s.get("debut"), "retour": s.get("retour"), "par": s.get("par")}


class JoursRestants(EntiteAbsent, SensorEntity):
    _plateforme = "sensor"
    _attr_device_class = SensorDeviceClass.DURATION
    _attr_native_unit_of_measurement = UnitOfTime.DAYS
    _attr_icon = "mdi:calendar-clock"

    @property
    def native_value(self) -> int | None:
        retour = self.moteur.retour
        if retour is None or not self.moteur.en_conges:
            return None
        return max(0, math.ceil((retour - dt_util.now()).total_seconds() / 86400))


class ProchaineReprise(EntiteAbsent, SensorEntity):
    _plateforme = "sensor"
    _attr_device_class = SensorDeviceClass.TIMESTAMP
    _attr_icon = "mdi:restart"

    def _prochaine(self) -> dict | None:
        if not self.moteur.en_conges:
            return None
        maintenant = dt_util.now()
        return next(
            (r for r in self.moteur.reprises_prevues() if (q := dt_util.parse_datetime(r["quand"])) and q > maintenant),
            None,
        )

    @property
    def native_value(self) -> datetime | None:
        prochaine = self._prochaine()
        return dt_util.parse_datetime(prochaine["quand"]) if prochaine else None

    @property
    def extra_state_attributes(self) -> dict[str, Any]:
        prochaine = self._prochaine()
        return {"element": prochaine["nom"] if prochaine else None}


class ElementsCoupes(EntiteAbsent, SensorEntity):
    _plateforme = "sensor"
    _attr_icon = "mdi:power-plug-off-outline"

    @property
    def native_value(self) -> int:
        m = self.moteur
        if m.en_conges:
            return len([i for i in m.session["coupes"] if i not in m.session["reprises_faites"]])
        return 0

    @property
    def extra_state_attributes(self) -> dict[str, Any]:
        return {"elements_configures": len([e for e in self.moteur.elements if e.get("actif", True)])}


class MessagesRetenus(EntiteAbsent, SensorEntity):
    _plateforme = "sensor"
    _attr_icon = "mdi:email-lock-outline"

    @property
    def native_value(self) -> int:
        return len(self.moteur.session["messages"])
