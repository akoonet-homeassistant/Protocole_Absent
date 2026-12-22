"""Constantes de Protocole Absent."""

from __future__ import annotations

DOMAIN = "protocole_absent"
VERSION = "2026.12.8"
NOM_APPAREIL = "Protocole Absent"

PANEL_URL = "protocole-absent"
PANEL_TITLE = "Protocole Absent"
PANEL_ICON = "mdi:bag-suitcase"
PANEL_ELEMENT = "protocole-absent-panel"
CARTE_ELEMENT = "protocole-absent-card"
STATIC_URL = "/protocole_absent_static"

SIGNAL_MAJ = f"{DOMAIN}_maj_{{}}"
FORMAT_STOCKAGE = 1
ELEMENTS_MAX = 500
JOURNAL_MAX = 200
MESSAGES_MAX = 100
SEJOURS_MAX = 5
DUREE_MAX_JOURS = 366  # une absence ne peut pas dépasser un an

CONF_BARRE_LATERALE = "barre_laterale"

# ---------------------------------------------------------------- catégories (ordre d'exécution au départ)
CAT_AUTOMATISATIONS = "automatisations"
CAT_LUMIERES = "lumieres"
CAT_PRISES = "prises"
CAT_MEDIAS = "medias"
CAT_RESEAU = "reseau"
CAT_CHAUFFAGE = "chauffage"
CAT_EAU_CHAUDE = "eau_chaude"
CAT_VOLETS = "volets"
CAT_AUTRES = "autres"
CATEGORIES = [
    CAT_AUTOMATISATIONS,
    CAT_LUMIERES,
    CAT_PRISES,
    CAT_MEDIAS,
    CAT_RESEAU,
    CAT_CHAUFFAGE,
    CAT_EAU_CHAUDE,
    CAT_VOLETS,
    CAT_AUTRES,
]

# ---------------------------------------------------------------- actions au départ
ACT_ETEINDRE = "eteindre"
ACT_PAUSE = "pause"  # automatisation désactivée
ACT_HORS_GEL = "hors_gel"
ACT_PRESET = "preset"
ACT_ABSENCE = "absence"  # chauffe-eau : mode absence
ACT_FERMER = "fermer"
ACT_OPTION = "option"  # select / input_select
ACT_VALEUR = "valeur"  # number / input_number
ACT_LANCER = "lancer"  # script / scène (pas de remise en état)
ACT_PERSO = "personnalisee"  # action libre (administrateurs)

ACTIONS_PAR_DOMAINE: dict[str, list[str]] = {
    "light": [ACT_ETEINDRE],
    "switch": [ACT_ETEINDRE],
    "input_boolean": [ACT_ETEINDRE],
    "fan": [ACT_ETEINDRE],
    "humidifier": [ACT_ETEINDRE],
    "siren": [ACT_ETEINDRE],
    "media_player": [ACT_ETEINDRE],
    "automation": [ACT_PAUSE],
    "climate": [ACT_HORS_GEL, ACT_PRESET, ACT_ETEINDRE],
    "water_heater": [ACT_ABSENCE, ACT_ETEINDRE],
    "cover": [ACT_FERMER],
    "select": [ACT_OPTION],
    "input_select": [ACT_OPTION],
    "number": [ACT_VALEUR],
    "input_number": [ACT_VALEUR],
    "script": [ACT_LANCER],
    "scene": [ACT_LANCER],
}
# Domaines dont l'état peut être remis comme avant
DOMAINES_RESTAURABLES = set(ACTIONS_PAR_DOMAINE) - {"script", "scene"}

# ---------------------------------------------------------------- reprises
REP_AUCUNE = "aucune"  # rien n'est remis (ex. lumières, volets)
REP_RETOUR = "retour"  # remis comme avant au retour
REP_HEURES = "heures_avant"  # X heures avant le retour
REP_VEILLE = "veille"  # la veille du retour à HH:MM
REP_FIXE = "fixe"  # date et heure fixes
REPRISES = [REP_AUCUNE, REP_RETOUR, REP_HEURES, REP_VEILLE, REP_FIXE]
REPRISES_ANTICIPEES = {REP_HEURES, REP_VEILLE, REP_FIXE}

# ---------------------------------------------------------------- statuts
ST_INACTIF = "inactif"
ST_PROGRAMME = "programme"
ST_ABSENT = "absent"
ST_REVEIL = "reveil"  # au moins une reprise anticipée a eu lieu
STATUTS = [ST_INACTIF, ST_PROGRAMME, ST_ABSENT, ST_REVEIL]

# ---------------------------------------------------------------- journal
J_DEPART = "depart"
J_RETOUR = "retour"
J_REPRISE = "reprise"
J_ERREUR = "erreur"
J_VOLET = "volet_referme"
J_PROLONGE = "prolonge"
J_ALARME = "alarme"
J_MESSAGE = "message"
J_PROGRAMME = "programme"
J_ANNULE = "annule"
J_ARRIVEE = "arrivee"
J_ATTENTE = "attente"

# Présence : boutons des notifications de l'application mobile
ACTION_RENTRE = "PROTOCOLE_ABSENT_RENTRE"
ACTION_PAS_ENCORE = "PROTOCOLE_ABSENT_PAS_ENCORE"
PRESENCE_ARRIVEE = ["rien", "demander", "auto"]
PRESENCE_ABSENTE = ["revenir", "attendre"]

# ---------------------------------------------------------------- intégrations liées
LS_DOMAINE = "lights_simulator"
VI_DOMAINE = "volets_intelligents"
PA_DOMAINE = "protocole_alarme"
PROPRIETAIRE = "akoonet-homeassistant"


def lien_config(domaine: str) -> str:
    """Ajout de l'intégration dans Home Assistant (bouton « Configurer »)."""
    return f"https://my.home-assistant.io/redirect/config_flow_start/?domain={domaine}"


def lien_hacs(depot: str) -> str:
    return (
        "https://my.home-assistant.io/redirect/hacs_repository/"
        f"?owner={PROPRIETAIRE}&repository={depot}&category=integration"
    )


ETATS_ARMES = {
    "armed_away",
    "armed_home",
    "armed_night",
    "armed_vacation",
    "armed_custom_bypass",
}
MODES_ARMEMENT = {
    "armed_away": "alarm_arm_away",
    "armed_vacation": "alarm_arm_vacation",
    "armed_home": "alarm_arm_home",
    "armed_night": "alarm_arm_night",
}

# Mots qui signalent une prise à ne pas couper sans vérification
MOTS_SENSIBLES = (
    "congel", "frigo", "refrig", "réfrig", "fridge", "freezer", "cave à vin", "cave a vin", "wine",
    "box", "freebox", "livebox", "bbox", "routeur", "router", "modem", "nas", "serveur", "server",
    "switch réseau", "switch reseau", "poe", "onduleur", "ups", "pompe", "pump", "aquarium", "terrarium",
    "alarme", "alarm", "camera", "caméra", "nvr", "home assistant", "proxmox", "raspberry", "zigbee",
    "chaudière", "chaudiere", "vmc", "ventilation", "sump", "relevage",
)
MOTS_EAU_CHAUDE = ("cumulus", "ballon", "chauffe-eau", "chauffe eau", "water heater", "boiler", "ecs")
MOTS_RESEAU_INVITE = ("guest", "invité", "invite", "visiteur", "visitor")
