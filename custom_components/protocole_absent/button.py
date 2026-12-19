"""Bouton « Je suis rentré » : retour anticipé."""

from __future__ import annotations

from homeassistant.components.button import ButtonEntity
from homeassistant.config_entries import ConfigEntry
from homeassistant.core import HomeAssistant
from homeassistant.helpers.entity_platform import AddEntitiesCallback

from .const import DOMAIN, ST_INACTIF
from .entity import EntiteAbsent


async def async_setup_entry(hass: HomeAssistant, entry: ConfigEntry, async_add_entities: AddEntitiesCallback) -> None:
    async_add_entities([RetourAnticipe(hass.data[DOMAIN][entry.entry_id], "retour_anticipe")])


class RetourAnticipe(EntiteAbsent, ButtonEntity):
    _plateforme = "button"
    _attr_icon = "mdi:home-import-outline"

    async def async_press(self) -> None:
        if self.moteur.statut == ST_INACTIF:
            return
        utilisateur = None
        if self._context and self._context.user_id:
            utilisateur = await self.hass.auth.async_get_user(self._context.user_id)
        await self.moteur.async_revenir("manuel", utilisateur)
