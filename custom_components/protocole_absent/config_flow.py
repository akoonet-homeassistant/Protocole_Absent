"""Assistant d'installation de Protocole Absent."""

from __future__ import annotations

from typing import Any

import voluptuous as vol
from homeassistant.config_entries import ConfigEntry, ConfigFlow, ConfigFlowResult, OptionsFlow
from homeassistant.core import callback
from homeassistant.helpers import selector

from .const import CONF_BARRE_LATERALE, DOMAIN, NOM_APPAREIL


class ProtocoleAbsentConfigFlow(ConfigFlow, domain=DOMAIN):
    """Une seule instance, rien à saisir : tout se règle dans le panneau."""

    VERSION = 1

    @staticmethod
    @callback
    def async_get_options_flow(config_entry: ConfigEntry) -> ProtocoleAbsentOptionsFlow:
        return ProtocoleAbsentOptionsFlow()

    async def async_step_user(self, user_input: dict[str, Any] | None = None) -> ConfigFlowResult:
        await self.async_set_unique_id(DOMAIN)
        self._abort_if_unique_id_configured()
        if user_input is not None:
            return self.async_create_entry(title=NOM_APPAREIL, data={}, options={CONF_BARRE_LATERALE: True})
        return self.async_show_form(step_id="user", data_schema=vol.Schema({}))


class ProtocoleAbsentOptionsFlow(OptionsFlow):
    """Bouton « Configurer » : affichage dans la barre latérale (le reste est dans le panneau)."""

    async def async_step_init(self, user_input: dict[str, Any] | None = None) -> ConfigFlowResult:
        options = self.config_entry.options
        if user_input is not None:
            return self.async_create_entry(data={**options, **user_input})
        return self.async_show_form(
            step_id="init",
            data_schema=vol.Schema(
                {
                    vol.Required(
                        CONF_BARRE_LATERALE, default=bool(options.get(CONF_BARRE_LATERALE, True))
                    ): selector.BooleanSelector()
                }
            ),
        )
