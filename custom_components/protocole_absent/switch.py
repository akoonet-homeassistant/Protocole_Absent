"""Interrupteur « Mode absent » : allumé pendant l'absence (ou quand un départ est programmé)."""

from __future__ import annotations

from typing import Any

from homeassistant.components.switch import SwitchEntity
from homeassistant.config_entries import ConfigEntry
from homeassistant.core import HomeAssistant
from homeassistant.exceptions import ServiceValidationError
from homeassistant.helpers.entity_platform import AddEntitiesCallback

from .const import DOMAIN, ST_INACTIF
from .entity import EntiteAbsent
from .moteur import AbsenceInvalide


async def async_setup_entry(hass: HomeAssistant, entry: ConfigEntry, async_add_entities: AddEntitiesCallback) -> None:
    async_add_entities([ModeAbsent(hass.data[DOMAIN][entry.entry_id], "mode_absent")])


class ModeAbsent(EntiteAbsent, SwitchEntity):
    """Allumer : part avec les dates « Départ » et « Retour ». Éteindre : retour anticipé."""

    _plateforme = "switch"
    _attr_icon = "mdi:bag-suitcase"

    @property
    def is_on(self) -> bool:
        return self.moteur.statut != ST_INACTIF

    async def _utilisateur(self):
        if self._context and self._context.user_id:
            return await self.hass.auth.async_get_user(self._context.user_id)
        return None

    async def async_turn_on(self, **kwargs: Any) -> None:
        try:
            await self.moteur.async_activer(None, None, await self._utilisateur())
        except AbsenceInvalide as err:
            raise ServiceValidationError(translation_domain=DOMAIN, translation_key=err.code) from err

    async def async_turn_off(self, **kwargs: Any) -> None:
        if self.moteur.statut == ST_INACTIF:
            return
        await self.moteur.async_revenir("manuel", await self._utilisateur())
