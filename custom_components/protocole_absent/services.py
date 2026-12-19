"""Services : partir, revenir, prolonger, annuler un départ programmé, notifier, analyser."""

from __future__ import annotations

import voluptuous as vol
from homeassistant.core import HomeAssistant, ServiceCall, ServiceResponse, SupportsResponse, callback
from homeassistant.exceptions import ServiceValidationError
from homeassistant.helpers import config_validation as cv
from homeassistant.helpers.service import async_register_admin_service

from .const import DOMAIN
from .moteur import AbsenceInvalide, Moteur

SCHEMA_ACTIVER = vol.Schema({vol.Required("retour"): cv.datetime, vol.Optional("depart"): cv.datetime})
SCHEMA_PROLONGER = vol.Schema({vol.Required("retour"): cv.datetime})
SCHEMA_NOTIFIER = vol.Schema(
    {
        vol.Required("message"): vol.All(cv.string, vol.Length(max=1000)),
        vol.Optional("titre"): vol.All(cv.string, vol.Length(max=120)),
        vol.Optional("urgent", default=False): cv.boolean,
    }
)


def _moteur(hass: HomeAssistant) -> Moteur:
    moteur = next(iter((hass.data.get(DOMAIN) or {}).values()), None)
    if moteur is None:
        raise ServiceValidationError(translation_domain=DOMAIN, translation_key="non_configure")
    return moteur


async def _utilisateur(hass: HomeAssistant, call: ServiceCall):
    return await hass.auth.async_get_user(call.context.user_id) if call.context.user_id else None


@callback
def async_enregistrer_services(hass: HomeAssistant) -> None:
    if hass.services.has_service(DOMAIN, "activer"):
        return

    async def _sur(coro) -> None:
        try:
            await coro
        except AbsenceInvalide as err:
            raise ServiceValidationError(translation_domain=DOMAIN, translation_key=err.code) from err

    async def activer(call: ServiceCall) -> None:
        await _sur(_moteur(hass).async_activer(call.data["retour"], call.data.get("depart"), await _utilisateur(hass, call)))

    async def revenir(call: ServiceCall) -> None:
        await _sur(_moteur(hass).async_revenir("service", await _utilisateur(hass, call)))

    async def prolonger(call: ServiceCall) -> None:
        await _sur(_moteur(hass).async_prolonger(call.data["retour"], await _utilisateur(hass, call)))

    async def annuler(call: ServiceCall) -> None:
        await _sur(_moteur(hass).async_annuler_depart())

    async def notifier(call: ServiceCall) -> ServiceResponse:
        retenu = await _moteur(hass).async_notifier(call.data["message"], call.data.get("titre"), call.data["urgent"])
        return {"retenu": retenu}

    async def analyser(call: ServiceCall) -> ServiceResponse:
        propositions = _moteur(hass).propositions(forcer=True)
        return {
            "propositions": [
                {"entity_id": p["cible"]["entity_id"], "categorie": p["categorie"], "a_verifier": p["verifier"]}
                for p in propositions
            ]
        }

    hass.services.async_register(DOMAIN, "activer", activer, SCHEMA_ACTIVER)
    hass.services.async_register(DOMAIN, "revenir", revenir, vol.Schema({}))
    hass.services.async_register(DOMAIN, "prolonger", prolonger, SCHEMA_PROLONGER)
    hass.services.async_register(DOMAIN, "annuler_depart", annuler, vol.Schema({}))
    hass.services.async_register(
        DOMAIN, "notifier", notifier, SCHEMA_NOTIFIER, supports_response=SupportsResponse.OPTIONAL
    )
    async_register_admin_service(
        hass, DOMAIN, "analyser", analyser, vol.Schema({}), supports_response=SupportsResponse.ONLY
    )
