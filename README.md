<p align="center"><img src="custom_components/protocole_absent/brand/logo@2x.png" alt="Protocole Absent" width="360"></p>

<p align="center">
  <a href="https://github.com/akoonet-homeassistant/protocole_absent/releases"><img src="https://img.shields.io/github/v/release/akoonet-homeassistant/protocole_absent" alt="Release"></a>
  <a href="LICENSE"><img src="https://img.shields.io/github/license/akoonet-homeassistant/protocole_absent" alt="Licence MIT"></a>
  <a href="https://hacs.xyz"><img src="https://img.shields.io/badge/HACS-Custom-orange.svg" alt="HACS Custom"></a>
</p>

**🇫🇷 Français** · [🇬🇧 English](#-english)

# Protocole Absent

Protocole Absent met la maison **en pause pendant vos congés** et la **réveille avant votre retour**.

Au départ, il éteint les lumières, coupe les prises, met le chauffage en hors-gel, coupe l'eau chaude, met en pause les automatisations qui rallumeraient tout, ferme les volets, arme l'alarme et lance la simulation de présence. Avant le retour, il relance ce qui doit l'être (chauffage, cumulus…) à l'heure choisie. Au retour, il remet tout comme avant et vous envoie un résumé du séjour.

Il fait partie de la même famille que [Protocole Alarme](https://github.com/akoonet-homeassistant/protocole_alarme), [Lights Simulator](https://github.com/akoonet-homeassistant/lights_simulator) et [volets_intelligents](https://github.com/akoonet-homeassistant/volets_intelligents), et fonctionne aussi sans eux.

## Sommaire

- [Fonctionnalités](#fonctionnalités)
- [Installation](#installation)
- [Premiers pas](#premiers-pas)
- [Le panneau](#le-panneau)
- [La carte du tableau de bord](#la-carte-du-tableau-de-bord)
- [Entités](#entités)
- [Actions (services)](#actions-services)
- [Sécurité et limites](#sécurité-et-limites)

## Fonctionnalités

- **Liste automatique de ce qu'il faut couper** : lumières, prises, médias, Wi-Fi invités, chauffage, eau chaude, volets, et les **automatisations qui rallumeraient** un élément coupé. Rien n'est ajouté sans votre validation ; les prises qui semblent sensibles (congélateur, box, serveur…) sont marquées « à vérifier ».
- **Ajout et retrait libres** : une entité, une étiquette ou une pièce entière ; les éléments retirés ne reviennent pas à l'analyse suivante.
- **Reprises avant le retour** : au retour, X heures avant, la veille à une heure donnée ou à une date fixe (ex. chauffage 4 h avant, cumulus la veille à 6 h 30).
- **Retour** à la date prévue ou anticipé : tout est remis comme avant, sauf les volets (laissés fermés) et l'alarme (laissée armée).
- **Prolonger ou raccourcir** l'absence à tout moment : les reprises sont recalculées, ce qui avait repris trop tôt est recoupé.
- **Départ programmé** à une date et une heure.
- **Garde-fou des volets** : un volet qui s'ouvre pendant l'absence est refermé et vous êtes prévenu.
- **Messages retenus** : pendant l'absence, les notifications non urgentes envoyées par `protocole_absent.notifier` sont gardées pour le résumé du retour.
- **Rattrapage après une coupure** : départ, reprise ou retour passés pendant que Home Assistant était arrêté sont faits au redémarrage.
- **Liaisons** facultatives : Lights Simulator, l'alarme (et donc Protocole Alarme), volets_intelligents.
- Interface en **français et en anglais**.

## Installation

### Avec HACS / Marketplace (recommandé)

[![Ouvrir dans HACS](https://my.home-assistant.io/badges/hacs_repository.svg)](https://my.home-assistant.io/redirect/hacs_repository/?owner=akoonet-homeassistant&repository=protocole_absent&category=integration)

1. Dans **HACS / Marketplace**, cherchez **Protocole Absent**, téléchargez-le, puis redémarrez Home Assistant.
2. **Paramètres → Appareils et services → Ajouter une intégration → Protocole Absent**.

S'il n'apparaît pas encore dans la recherche, ajoutez-le comme dépôt personnalisé : menu ⋮ → **Dépôts personnalisés** → `https://github.com/akoonet-homeassistant/protocole_absent`, catégorie **Intégration**, puis reprenez à l'étape 1.

### Manuelle

Copiez `custom_components/protocole_absent` dans le dossier `config/custom_components/` de Home Assistant, redémarrez, puis ajoutez l'intégration.

Home Assistant 2024.12 ou plus récent est nécessaire.

## Premiers pas

1. Ouvrez le panneau **Protocole Absent** dans la barre latérale.
2. Touchez **Commencer** : l'onglet **À couper** s'ouvre avec ce que l'analyse propose. Touchez **Tout ajouter**, ou ajoutez et ignorez élément par élément.
3. Onglet **À relancer** : vérifiez ce qui repart avant votre retour.
4. Onglet **Liaisons** : choisissez l'alarme à armer, le mode de Lights Simulator et le scénario de volets_intelligents. S'il en manque une, l'encart **Pour aller plus loin** de l'onglet Départ propose de l'**installer** avec HACS / Marketplace ou de la **configurer** (la croix le masque).
5. Le jour du départ : onglet **Départ** (ou la carte), choisissez la date de retour (ou touchez 3 jours, 1 semaine, 2 semaines) et **Activez le mode absent**. Le bouton demande une confirmation.

## Le panneau

| Départ | À couper | À relancer |
|:---:|:---:|:---:|
| ![Départ](docs/screenshots/depart.png) | ![À couper](docs/screenshots/couper.png) | ![À relancer](docs/screenshots/relancer.png) |

| Pendant l'absence | Liaisons | Modifier un élément |
|:---:|:---:|:---:|
| ![Absent](docs/screenshots/depart_absent.png) | ![Liaisons](docs/screenshots/liaisons.png) | ![Éditeur](docs/screenshots/editeur.png) |

| Pour aller plus loin |
|:---:|
| ![Intégrations liées](docs/screenshots/encart.png) |

- **Départ** : partir maintenant ou programmer le départ, date et heure de retour, reprises calculées, résumé de ce qui va se passer, journal et dernier séjour.
- **À couper** : propositions à valider, liste classée par catégorie (interrupteur pour désactiver un élément sans le retirer), éléments ignorés.
- **À relancer** : quand chaque élément repart (au retour, X heures avant, la veille à HH:MM, date fixe), et ce qui est remis ou non au retour.
- **Liaisons** : Lights Simulator, alarme, volets_intelligents et garde-fou des volets.
- **Réglages** : heure de retour proposée, résumé du séjour, destinataires des notifications, messages retenus.
- **Entités** : les entités créées par l'intégration.

Chaque élément a une action au départ :

| Type d'entité | Actions possibles |
|---|---|
| Lumière, interrupteur, prise, ventilateur, média | Éteindre |
| Automatisation | Mettre en pause |
| Thermostat (`climate`) | Hors-gel (température), préréglage, éteindre |
| Chauffe-eau (`water_heater`) | Mode absence, éteindre |
| Volet (`cover`) | Fermer |
| Liste (`select`), nombre (`number`) | Choisir une option, régler une valeur |
| Script, scène | Lancer |
| Tout (administrateurs) | Action personnalisée : un service au départ, un autre à la reprise |

Tout le monde peut consulter le panneau, partir, prolonger et revenir. La liste et les réglages sont réservés aux administrateurs.

## La carte du tableau de bord

L'intégration ajoute elle-même la carte aux ressources des tableaux de bord : ajoutez une carte **Protocole Absent** depuis la liste des cartes (ou `type: custom:protocole-absent-card`). Si elle n'apparaît pas tout de suite, rechargez la page (dans l'application mobile : Paramètres de l'application → Débogage → Vider le cache du frontend). Un toucher ouvre la fenêtre de départ et de retour.

```yaml
type: custom:protocole-absent-card
name: Absent   # facultatif
```

| Carte | Fenêtre de départ | Pendant l'absence |
|:---:|:---:|:---:|
| ![Cartes](docs/screenshots/cartes.png) | ![Fenêtre](docs/screenshots/carte_fenetre.png) | ![Fenêtre absent](docs/screenshots/carte_fenetre_absent.png) |

Pendant l'absence, la carte permet de changer la date de retour, de couper le garde-fou des volets (si quelqu'un passe à la maison) et de revenir plus tôt.

## Entités

| Entité | Description |
|---|---|
| `switch.protocole_absent_mode_absent` | Mode absent. Allumer : départ avec les dates « Départ » et « Retour ». Éteindre : retour anticipé (ou annulation d'un départ programmé). |
| `datetime.protocole_absent_depart` | Départ programmé (facultatif). |
| `datetime.protocole_absent_retour` | Date de retour. Pendant l'absence, la changer prolonge ou raccourcit le séjour. |
| `binary_sensor.protocole_absent_en_conges` | Allumé pendant l'absence. Pratique comme condition dans vos automatisations. |
| `button.protocole_absent_retour_anticipe` | Je suis rentré : retour anticipé. |
| `sensor.protocole_absent_statut` | `inactif`, `programme`, `absent` ou `reveil` (une reprise anticipée a eu lieu). |
| `sensor.protocole_absent_jours_restants` | Jours avant le retour. |
| `sensor.protocole_absent_prochaine_reprise` | Date de la prochaine reprise anticipée (attribut `element`). |
| `sensor.protocole_absent_elements_coupes` | Nombre d'éléments coupés. |
| `sensor.protocole_absent_messages_retenus` | Messages gardés pour le résumé du retour. |

## Actions (services)

| Action | Description |
|---|---|
| `protocole_absent.activer` | Partir jusqu'à `retour` (date et heure), éventuellement à partir de `depart`. Déjà actif : change la date de retour. |
| `protocole_absent.revenir` | Retour anticipé. |
| `protocole_absent.prolonger` | Nouvelle date de `retour`. |
| `protocole_absent.annuler_depart` | Annule un départ programmé. |
| `protocole_absent.notifier` | Envoie `message` (et `titre`) aux destinataires. Pendant l'absence, il est gardé pour le résumé, sauf avec `urgent: true`. |
| `protocole_absent.analyser` | Relance l'analyse (administrateurs) et renvoie les propositions. |

Exemple : une notification qui n'a pas besoin de vous réveiller pendant les vacances.

```yaml
action: protocole_absent.notifier
data:
  titre: Boîte aux lettres
  message: Du courrier a été déposé.
  urgent: false
```

Pour faire taire une automatisation pendant l'absence, ajoutez la condition :

```yaml
condition: state
entity_id: binary_sensor.protocole_absent_en_conges
state: "off"
```

## Sécurité et limites

- **L'alarme n'est jamais désarmée** et **les volets ne sont jamais rouverts** automatiquement au retour.
- Si l'alarme demande un code pour être armée, l'armement échoue : il est noté dans le journal et le résumé.
- **Garde-fou des volets** : une ouverture faite depuis Home Assistant par un utilisateur est respectée (Home Assistant sait qui l'a demandée). Une ouverture par télécommande, interrupteur ou programmation d'une autre application ne peut pas être distinguée : le volet est refermé. Au-delà de 3 réouvertures en une heure, le volet n'est plus refermé et vous êtes prévenu.
- La **détection automatique** repose sur le type des entités et sur leurs noms (ex. « prise », « cumulus », « guest ») : vérifiez la liste avant de partir.
- Les **automatisations** proposées sont celles qui allument, ouvrent ou relancent un élément coupé. Une automatisation qui passe par un script ou par un modèle (template) peut ne pas être détectée : ajoutez-la à la main.
- Seuls les éléments **remis au retour** retrouvent leur état d'avant : marche/arrêt, consigne et préréglage du chauffage, mode du chauffe-eau, position des volets, option ou valeur.
- Une reprise dont l'heure est déjà passée au moment du départ (ex. retour le lendemain) : l'élément n'est pas coupé.
- Les **actions personnalisées** peuvent appeler n'importe quel service : elles sont réservées aux administrateurs.

---

# 🇬🇧 English

Protocole Absent **puts your home on pause while you are away** and **wakes it up before you come back**.

On departure it turns off lights, cuts plugs, sets heating to frost protection, turns off hot water, pauses the automations that would turn everything back on, closes shutters, arms the alarm and starts presence simulation. Before your return it restarts what needs it (heating, water heater…) at the chosen time. On return it restores everything and sends you a summary of the stay.

It belongs to the same family as [Protocole Alarme](https://github.com/akoonet-homeassistant/protocole_alarme), [Lights Simulator](https://github.com/akoonet-homeassistant/lights_simulator) and [volets_intelligents](https://github.com/akoonet-homeassistant/volets_intelligents), and also works without them.

## Features

- **Automatic list of what to pause**: lights, plugs, media, guest Wi-Fi, heating, hot water, shutters, and the **automations that would turn a paused item back on**. Nothing is added without your confirmation; plugs that look sensitive (freezer, router, server…) are marked “to check”.
- **Add and remove freely**: one entity, a label or a whole area; removed items do not come back at the next analysis.
- **Restarts before the return**: on return, X hours before, the day before at a given time, or at a fixed date (e.g. heating 4 h before, water heater the day before at 6:30).
- **Return** on the planned date or early: everything is restored, except shutters (left closed) and the alarm (left armed).
- **Extend or shorten** the absence at any time: restarts are recalculated, what restarted too early is paused again.
- **Scheduled departure** at a date and time.
- **Shutter guard**: a shutter that opens while away is closed again and you are notified.
- **Held messages**: while away, non-urgent notifications sent with `protocole_absent.notifier` are kept for the return summary.
- **Catch-up after a power cut**: a departure, restart or return missed while Home Assistant was off happens at startup.
- Optional **links**: Lights Simulator, the alarm (and so Protocole Alarme), volets_intelligents.
- **French and English** interface.

## Installation

### With HACS / Marketplace (recommended)

[![Open in HACS](https://my.home-assistant.io/badges/hacs_repository.svg)](https://my.home-assistant.io/redirect/hacs_repository/?owner=akoonet-homeassistant&repository=protocole_absent&category=integration)

1. In **HACS / Marketplace**, search for **Protocole Absent**, download it, then restart Home Assistant.
2. **Settings → Devices & services → Add integration → Protocole Absent**.

If it does not show up in the search yet, add it as a custom repository: ⋮ menu → **Custom repositories** → `https://github.com/akoonet-homeassistant/protocole_absent`, category **Integration**, then go back to step 1.

### Manual

Copy `custom_components/protocole_absent` into Home Assistant's `config/custom_components/` folder, restart, then add the integration.

Home Assistant 2024.12 or newer is required.

## Getting started

1. Open the **Protocole Absent** panel in the sidebar.
2. Tap **Get started**: the **To pause** tab opens with what the analysis suggests. Tap **Add all**, or add and ignore item by item.
3. **To restart** tab: check what restarts before you come back.
4. **Links** tab: choose the alarm to arm, the Lights Simulator mode and the volets_intelligents scenario. If one is missing, the **Go further** box on the Departure tab offers to **install** it with HACS / Marketplace or to **configure** it (the cross hides it).
5. On departure day: **Departure** tab (or the card), choose the return date (or tap 3 days, 1 week, 2 weeks) and **Turn on away mode**. The button asks for confirmation.

## Panel

The screenshots above show each tab (French interface; the panel follows your Home Assistant language).

- **Departure**: leave now or schedule the departure, return date and time, calculated restarts, summary of what will happen, log and last stay.
- **To pause**: suggestions to confirm, list by category (switch to disable an item without removing it), ignored items.
- **To restart**: when each item restarts (on return, X hours before, the day before at HH:MM, fixed date), and what is restored on return or not.
- **Links**: Lights Simulator, alarm, volets_intelligents and shutter guard.
- **Settings**: suggested return time, stay summary, notification recipients, held messages.
- **Entities**: entities created by the integration.

| Entity type | Possible actions |
|---|---|
| Light, switch, plug, fan, media | Turn off |
| Automation | Pause |
| Thermostat (`climate`) | Frost protection (temperature), preset, turn off |
| Water heater (`water_heater`) | Away mode, turn off |
| Cover (`cover`) | Close |
| Select (`select`), number (`number`) | Select an option, set a value |
| Script, scene | Run |
| Anything (administrators) | Custom action: one service on departure, another on restart |

Everyone can view the panel, leave, extend and come back. The list and settings are reserved for administrators.

## Dashboard card

The integration adds the card to the dashboard resources itself: add a **Protocole Absent** card from the card list (or `type: custom:protocole-absent-card`). If it does not show up right away, reload the page (in the mobile app: App settings → Debugging → Reset frontend cache). A tap opens the departure and return dialog.

```yaml
type: custom:protocole-absent-card
name: Away   # optional
```

While away, the card lets you change the return date, turn off the shutter guard (if someone visits the house) and come back early.

## Entities

| Entity | Description |
|---|---|
| `switch.protocole_absent_mode_absent` | Away mode. On: departure with the “Departure” and “Return” dates. Off: early return (or cancels a scheduled departure). |
| `datetime.protocole_absent_depart` | Scheduled departure (optional). |
| `datetime.protocole_absent_retour` | Return date. While away, changing it extends or shortens the stay. |
| `binary_sensor.protocole_absent_en_conges` | On while away. Handy as a condition in your automations. |
| `button.protocole_absent_retour_anticipe` | I'm home: early return. |
| `sensor.protocole_absent_statut` | `inactif` (at home), `programme` (scheduled), `absent` (away) or `reveil` (an early restart happened). |
| `sensor.protocole_absent_jours_restants` | Days until return. |
| `sensor.protocole_absent_prochaine_reprise` | Date of the next early restart (`element` attribute). |
| `sensor.protocole_absent_elements_coupes` | Number of paused items. |
| `sensor.protocole_absent_messages_retenus` | Messages held for the return summary. |

## Actions (services)

| Action | Description |
|---|---|
| `protocole_absent.activer` | Leave until `retour` (date and time), optionally from `depart`. Already away: changes the return date. |
| `protocole_absent.revenir` | Early return. |
| `protocole_absent.prolonger` | New `retour` date. |
| `protocole_absent.annuler_depart` | Cancels a scheduled departure. |
| `protocole_absent.notifier` | Sends `message` (and `titre`) to the recipients. While away it is held for the summary, unless `urgent: true`. |
| `protocole_absent.analyser` | Runs the analysis again (administrators) and returns the suggestions. |

```yaml
action: protocole_absent.notifier
data:
  titre: Mailbox
  message: Mail was delivered.
  urgent: false
```

To silence an automation while away, add this condition:

```yaml
condition: state
entity_id: binary_sensor.protocole_absent_en_conges
state: "off"
```

## Security and limitations

- **The alarm is never disarmed** and **shutters are never reopened** automatically on return.
- If the alarm needs a code to arm, arming fails: it is logged and shown in the summary.
- **Shutter guard**: an opening made from Home Assistant by a user is allowed (Home Assistant knows who asked). An opening by remote, wall switch or another app's schedule cannot be told apart: the shutter is closed again. After 3 reopenings within an hour, the shutter is left alone and you are notified.
- **Automatic detection** relies on entity types and names (e.g. “plug”, “water heater”, “guest”): check the list before leaving.
- Suggested **automations** are those that turn on, open or restart a paused item. An automation that goes through a script or a template may not be detected: add it manually.
- Only items **restored on return** get their previous state back: on/off, heating setpoint and preset, water heater mode, shutter position, option or value.
- A restart whose time has already passed at departure (e.g. return the next day): the item is not paused.
- **Custom actions** can call any service: they are reserved for administrators.

## Licence

MIT — © akoonet-homeassistant
