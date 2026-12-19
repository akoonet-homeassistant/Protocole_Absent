"""Panneau latéral : enregistrement, affichage ou masquage dans la barre latérale."""

from __future__ import annotations

from homeassistant.components import panel_custom
from homeassistant.components.frontend import async_remove_panel
from homeassistant.config_entries import ConfigEntry
from homeassistant.core import HomeAssistant

from .const import CONF_BARRE_LATERALE, DOMAIN, PANEL_ELEMENT, PANEL_ICON, PANEL_TITLE, PANEL_URL, STATIC_URL

CLE_VISIBLE = f"{DOMAIN}_panneau_visible"


async def async_installer_panneau(hass: HomeAssistant, entry: ConfigEntry, empreinte: str) -> None:
    """Enregistre le panneau, visible ou non dans la barre latérale (toujours ouvert à /protocole-absent).

    Réenregistré quand la visibilité ou les fichiers de l'interface changent (empreinte).
    """
    visible = bool(entry.options.get(CONF_BARRE_LATERALE, True))
    if hass.data.get(CLE_VISIBLE) is not None:
        if hass.data[CLE_VISIBLE] == (visible, empreinte):
            return
        async_remove_panel(hass, PANEL_URL)
    await panel_custom.async_register_panel(
        hass,
        webcomponent_name=PANEL_ELEMENT,
        frontend_url_path=PANEL_URL,
        module_url=f"{STATIC_URL}/{PANEL_ELEMENT}.js?v={empreinte}",
        sidebar_title=PANEL_TITLE if visible else None,
        sidebar_icon=PANEL_ICON if visible else None,
        require_admin=False,  # partir et revenir : tout le monde ; réglages : administrateurs
        config={"entry_id": entry.entry_id},
    )
    hass.data[CLE_VISIBLE] = (visible, empreinte)


def async_retirer_panneau(hass: HomeAssistant) -> None:
    if hass.data.pop(CLE_VISIBLE, None) is not None:
        async_remove_panel(hass, PANEL_URL)
