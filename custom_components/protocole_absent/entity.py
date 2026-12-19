"""Base commune des entités de Protocole Absent."""

from __future__ import annotations

from homeassistant.helpers.device_registry import DeviceInfo
from homeassistant.helpers.dispatcher import async_dispatcher_connect
from homeassistant.helpers.entity import Entity

from .const import DOMAIN, NOM_APPAREIL, PANEL_URL, SIGNAL_MAJ, VERSION
from .moteur import Moteur


class EntiteAbsent(Entity):
    """Entité rattachée à l'appareil « Protocole Absent », mise à jour par le moteur."""

    _attr_has_entity_name = True
    _attr_should_poll = False
    _plateforme: str = ""

    def __init__(self, moteur: Moteur, cle: str) -> None:
        self.moteur = moteur
        self._attr_unique_id = f"{moteur.entry.entry_id}_{cle}"
        self._attr_translation_key = cle
        # Identifiant stable quelle que soit la langue (ex. switch.protocole_absent_mode_absent)
        self.entity_id = f"{self._plateforme}.protocole_absent_{cle}"
        self._attr_device_info = DeviceInfo(
            identifiers={(DOMAIN, moteur.entry.entry_id)},
            name=NOM_APPAREIL,
            manufacturer="akoonet",
            model="Away protocol",
            sw_version=VERSION,
            configuration_url=f"homeassistant://{PANEL_URL}",
        )

    async def async_added_to_hass(self) -> None:
        self.async_on_remove(
            async_dispatcher_connect(
                self.hass, SIGNAL_MAJ.format(self.moteur.entry.entry_id), self.async_write_ha_state
            )
        )
