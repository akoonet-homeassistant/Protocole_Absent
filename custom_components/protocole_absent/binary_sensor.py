"""Capteur « En congés » : à utiliser comme condition dans d'autres automatisations."""

from __future__ import annotations

from homeassistant.components.binary_sensor import BinarySensorEntity
from homeassistant.config_entries import ConfigEntry
from homeassistant.core import HomeAssistant
from homeassistant.helpers.entity_platform import AddEntitiesCallback

from .const import DOMAIN
from .entity import EntiteAbsent


async def async_setup_entry(hass: HomeAssistant, entry: ConfigEntry, async_add_entities: AddEntitiesCallback) -> None:
    async_add_entities([EnConges(hass.data[DOMAIN][entry.entry_id], "en_conges")])


class EnConges(EntiteAbsent, BinarySensorEntity):
    _plateforme = "binary_sensor"
    _attr_icon = "mdi:island"

    @property
    def is_on(self) -> bool:
        return self.moteur.en_conges
