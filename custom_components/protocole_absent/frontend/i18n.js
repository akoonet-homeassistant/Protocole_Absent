// Protocole Absent — textes du panneau et de la carte (français et anglais).

export const TEXTES = {
  fr: {
    titre: "Protocole Absent", chargement: "Chargement…", erreur_affichage: "Le panneau n'a pas pu s'afficher :",
    onglet_depart: "Départ", onglet_couper: "À couper", onglet_relancer: "À relancer", onglet_liaisons: "Liaisons",
    onglet_reglages: "Réglages", onglet_entites: "Entités",
    st_inactif: "À la maison", st_programme: "Départ programmé", st_absent: "Absent", st_reveil: "Réveil en cours",
    lecture_seule: "Lecture seule : seuls les administrateurs peuvent modifier la liste et les réglages. Vous pouvez partir et revenir.",
    // départ
    partir_titre: "Mode absent", depart: "Départ", retour: "Retour", maintenant: "Maintenant", programmer: "Programmer",
    date: "Date", heure: "Heure", date_retour: "Date de retour", heure_retour: "Heure de retour",
    reprises_calc: "Reprises avant le retour (calculées)", aucune_reprise: "Aucune reprise anticipée : tout est remis au retour.",
    ce_qui_va: "Ce qui va se passer", activer: "Activer le mode absent", programmer_depart: "Programmer le départ",
    confirmer: "Confirmer ?", annuler: "Annuler", enregistrer: "Enregistrer", fermer: "Fermer",
    maj_retour: "Mettre à jour la date de retour", nouvelle_date: "Nouvelle date de retour",
    retour_anticipe: "Retour anticipé : tout remettre maintenant", je_suis_rentre: "Je suis rentré",
    annuler_depart: "Annuler le départ programmé",
    confirm_retour: "Tout remettre comme avant maintenant ? Les volets restent fermés et l'alarme reste armée.",
    absent_jusqu: "Absent jusqu'au {d}", retour_le: "Retour le {d}", depart_le: "Départ le {d}", j_moins: "J-{n}",
    choisir_retour: "Choisir une date de retour et activer", liste_vide_court: "Préparez d'abord la liste dans le panneau.",
    elements_coupes: "{n} élément(s) coupé(s)", reprises_faites: "Déjà relancé : {l}", prochaine: "Prochaine reprise : {n} le {d}",
    volets_refermes: "Volet(s) refermé(s) : {n}", messages_retenus: "{n} message(s) retenu(s) pour le résumé",
    alarme_declenchee: "Alarme déclenchée {n} fois", erreurs: "{n} erreur(s)", par: "par {p}",
    garde_carte: "Refermer les volets qui s'ouvrent", garde_carte_desc: "Coupez-le si quelqu'un passe à la maison.",
    preparer: "Préparer la liste", dernier_sejour: "Dernier séjour", journal: "Journal", vider_journal: "Vider le journal",
    aucun_journal: "Rien pour l'instant.", sejour_resume: "Du {d} au {f} · {j} j · {n} élément(s)",
    "j.depart": "Départ", "j.retour": "Retour", "j.reprise": "Reprise anticipée", "j.erreur": "Erreur", "j.volet_referme": "Volet refermé",
    "j.prolonge": "Date de retour changée", "j.alarme": "Alarme déclenchée", "j.message": "Message retenu", "j.programme": "Départ programmé",
    "j.annule": "Départ annulé", "r.date": "date prévue", "r.manuel": "retour anticipé", "r.service": "service",
    "j.arrivee": "Arrivée", "j.attente": "Retour en attente", "r.arrivee": "arrivée à la maison", "r.notification": "depuis la notification",
    pas_de_liaison: "aucune intégration liée",
    // éléments
    propositions: "À valider", propositions_desc: "Trouvé automatiquement. Rien n'est coupé tant que vous ne l'avez pas ajouté.",
    tout_ajouter: "Tout ajouter (sauf « à vérifier »)", analyser: "Analyser", ajouter: "Ajouter", ignorer: "Ignorer",
    a_verifier: "À vérifier", a_verifier_desc: "Son nom évoque un appareil à ne pas couper (congélateur, box, serveur…).",
    rallume: "rallumerait : {l}", aucun_element: "Aucun élément. Lancez l'analyse ou ajoutez-en un.",
    ajouter_manuel: "Ajouter manuellement", ignores: "Ignorés ({n})", retablir: "Rétablir", modifier: "Modifier", supprimer: "Retirer",
    n_entites: "{n} entité(s)", introuvable: "Entité introuvable", desactive: "désactivé",
    // éditeur
    nouvel_element: "Nouvel élément", modifier_element: "Modifier l'élément", cible: "Ce qui est coupé",
    cible_entite: "Une entité", cible_etiquette: "Une étiquette", cible_zone: "Une pièce", rechercher: "Rechercher une entité…",
    etiquette: "Étiquette", zone: "Pièce", domaine: "Type d'entité", categorie: "Catégorie", action: "Action au départ",
    temperature: "Température (°C)", preset: "Préréglage", option: "Option", valeur: "Valeur",
    reprise: "Au retour", pause_apres: "Attendre après (s)", pause_apres_desc: "Pause avant l'élément suivant. 0 = aucune.",
    nom_perso: "Nom affiché (facultatif)", perso_depart: "Action au départ", perso_reprise: "Action de reprise (facultatif)",
    service: "Action (domaine.service)", entites_cible: "Entités (séparées par des virgules)", donnees: "Données (JSON)",
    perso_admin: "Les actions personnalisées sont réservées aux administrateurs.",
    "cat.automatisations": "Automatisations", "cat.lumieres": "Lumières", "cat.prises": "Prises", "cat.medias": "Médias",
    "cat.reseau": "Réseau", "cat.chauffage": "Chauffage", "cat.eau_chaude": "Eau chaude", "cat.volets": "Volets", "cat.autres": "Autres",
    "act.eteindre": "Éteindre", "act.pause": "Mettre en pause", "act.hors_gel": "Hors-gel", "act.preset": "Préréglage",
    "act.absence": "Mode absence", "act.fermer": "Fermer", "act.option": "Choisir une option", "act.valeur": "Régler une valeur",
    "act.lancer": "Lancer", "act.personnalisee": "Action personnalisée",
    "rep.aucune": "Ne rien remettre", "rep.retour": "Remis au retour", "rep.heures_avant": "{h} h avant le retour",
    "rep.veille": "La veille à {h}", "rep.fixe": "Le {d}",
    "mode.aucune": "Ne rien remettre", "mode.retour": "Au retour", "mode.heures_avant": "X heures avant", "mode.veille": "La veille à HH:MM", "mode.fixe": "Date et heure fixes",
    heures: "Heures avant le retour", date_fixe: "Date et heure",
    // relancer
    relancer_desc: "Ces éléments repartent avant votre retour. Les autres sont remis au moment du retour.",
    aucune_relance: "Aucun élément ne repart avant le retour.", ajouter_relance: "Ajouter un élément à relancer",
    choisir_element: "Choisir un élément…", remis_retour: "Remis au retour", non_remis: "Non remis (restent coupés)",
    remettre_retour: "Remettre au retour", quand_relancer: "Quand relancer", retirer_relance: "Ne plus relancer avant",
    avec_retour_le: "Avec un retour le {d} : {q}",
    // liaisons
    simulateur: "Lights Simulator", simulateur_desc: "Simulation de présence pendant l'absence.", option_simulateur: "Mode pendant l'absence",
    alarme: "Alarme", alarme_desc: "Armée au départ (Protocole Alarme exécute alors ses règles). Jamais désarmée au retour.",
    alarme_entite: "Alarme à armer", mode_armement: "Mode d'armement", attente: "Attendre avant le simulateur (s)",
    pa_suit: "Protocole Alarme suit cette alarme.", aucune_alarme: "Aucune alarme trouvée.",
    volets_intel: "volets_intelligents", volets_intel_desc: "Le scénario passe en absence et les horaires d'ouverture sont coupés, puis remis au retour.",
    scenario: "Scénario pendant l'absence", couper_horaires: "Couper les horaires d'ouverture", n_volets: "{n} volet(s) concerné(s)",
    garde: "Garde-fou des volets", garde_desc: "Un volet qui s'ouvre pendant l'absence est refermé.",
    garde_actif: "Refermer un volet qui s'ouvre", respecter: "Laisser faire si ouvert depuis l'application HA",
    respecter_desc: "Une ouverture par télécommande, interrupteur ou une autre application ne peut pas être distinguée : elle est refermée.",
    prevenir: "Me prévenir", installe_non_configure: "Installé, pas encore configuré", non_installe: "Non installé",
    installer_hacs: "Installer avec HACS", pret: "Prêt", actif: "Actif",
    // réglages
    heure_defaut: "Heure de retour proposée", heure_defaut_desc: "Le retour automatique a lieu à cette heure le jour du retour.",
    resume: "Résumé du séjour au retour", notifications: "Destinataires des notifications",
    retenir: "Garder les messages non urgents pour le résumé", retenir_desc: "Pour le service protocole_absent.notifier : urgent = envoyé tout de suite.",
    condition_conseil: "Pour faire taire une automatisation pendant l'absence, ajoutez la condition « binary_sensor.protocole_absent_en_conges est off ».",
    barre: "Afficher dans la barre latérale : Paramètres → Appareils et services → Protocole Absent → Configurer.",
    enregistre: "Enregistré.", ajoutes: "{n} élément(s) ajouté(s).", analyse_faite: "{n} proposition(s).",
    // erreurs
    "err.retour_passe": "Choisissez une date de retour dans le futur.", "err.retour_trop_loin": "La date de retour ne peut pas dépasser un an.",
    "err.depart_apres_retour": "Le départ doit avoir lieu avant le retour.", "err.retour_manquant": "Choisissez une date de retour.",
    "err.liste_vide": "Aucun élément à couper : préparez la liste dans le panneau.", "err.pas_actif": "Le mode absent n'est pas actif.",
    "err.pas_programme": "Aucun départ programmé.", "err.date_invalide": "Date invalide.", "err.cible_vide": "Choisissez ce qui doit être coupé.",
    "err.action_impossible": "Cette action n'est pas possible pour ce type d'entité.", "err.perso_admin": "Réservé aux administrateurs.",
    "err.perso_vide": "Indiquez l'action personnalisée.", "err.perso_sans_reprise": "Ajoutez une action de reprise ou choisissez « Ne rien remettre ».",
    "err.preset_vide": "Choisissez un préréglage.", "err.option_vide": "Choisissez une option.", "err.valeur_vide": "Indiquez une valeur.",
    "err.trop_elements": "Nombre maximal d'éléments atteint.", "err.json": "Données JSON invalides.", "err.unauthorized": "Réservé aux administrateurs.",
    version: "Version {v}",
    raccourcis: "Retour dans", plus_3j: "3 jours", plus_1s: "1 semaine", plus_2s: "2 semaines",
    duree: "{n} jour(s) d'absence", duree_heures: "Moins d'un jour d'absence",
    commencer: "Commencer", commencer_desc: "Aucun élément à couper pour l'instant. L'analyse de la maison propose une liste à valider.",
    bandeau_absent: "Vous êtes absent : les changements de la liste s'appliqueront au prochain départ.",
    retire: "Retiré. Vous le retrouverez dans « Ignorés ».", tout_ajouter_court: "Tout ajouter",
    onglet_absence: "Absence", onglet_maison: "Maison",
    je_rentre: "Je rentre…", dans_3j: "Dans 3 jours", dans_1s: "Dans 1 semaine", dans_2s: "Dans 2 semaines", autre_date: "Autre date",
    resume_retour: "Retour {d}", depart_maintenant: "départ maintenant", depart_court: "départ {d}",
    programmer_lien: "Programmer le départ", partir_maintenant_lien: "Partir maintenant",
    votre_sejour: "Votre séjour", f_maintenant: "Maintenant", f_coupe: "{n} élément(s) coupé(s)",
    f_volets: "volets fermés", f_alarme: "alarme armée", f_sim: "simulation de présence",
    f_relance: "{l} relancé(s)", f_retour: "Retour, tout est remis", f_fait: "fait",
    partir_n: "Partir · {n} jour(s)", partir_court: "Partir", programmer_n: "Programmer · départ {d}",
    confirmer_depart: "Confirmer le départ ?", changer_retour: "Changer la date de retour", maj: "Mettre à jour",
    f_retour_attente: "Retour prévu · personne à la maison", f_arrivee: "À votre arrivée", f_arrivee_texte: "Retour, tout est remis",
    titre_attente: "Retour en attente", attente_sous: "Personne à la maison · tout repart à votre arrivée",
    attente_depuis: "Personne à la maison depuis le {d}. Tout repart dès votre arrivée.",
    sec_presence: "Présence", presence_desc: "Protocole Absent peut suivre l'arrivée des personnes de la maison.",
    personnes_suivies: "Personnes suivies", aucune_personne: "Aucune personne dans Home Assistant.",
    arrivee_titre: "Si quelqu'un arrive avant la date de retour", arrivee_rien: "Ne rien faire", arrivee_demander: "Me demander", arrivee_auto: "Revenir tout de suite",
    arrivee_rien_desc: "La maison reste en pause jusqu'à la date prévue.",
    arrivee_demander_desc: "Une notification propose « Je suis rentré » ou « Pas encore ». Conseillé : une erreur de localisation ne réveille pas la maison.",
    arrivee_auto_desc: "Le retour se lance dès qu'une personne suivie arrive à la maison.",
    absente_titre: "À la date de retour, si personne n'est là", absente_revenir: "Revenir quand même", absente_attendre: "Attendre une arrivée",
    absente_revenir_desc: "Tout repart à la date prévue, même sans personne à la maison.",
    absente_attendre_desc: "La maison reste en pause jusqu'à l'arrivée d'une personne suivie, et vous êtes prévenu.",
    presence_note: "L'alarme n'est jamais désarmée et les volets ne sont pas rouverts. Les reprises anticipées (heures avant, la veille, date fixe) se font à l'heure prévue.",
    pret_n: "Mode absent prêt · {n} éléments", pret_1: "Mode absent prêt · 1 élément",
    titre_repos: "À la maison", titre_programme: "Départ programmé", titre_absent: "Absent", titre_vide: "Mode absent",
    prog_sous: "Le {d} · retour le {r}", etape: "{n} · {d}",
    nouveaux_trouves: "{n} appareil(s) trouvé(s) à valider", voir: "Voir", ajouter_element: "Ajouter un élément",
    au_depart: "Au départ", ne_pas_toucher: "Ne pas toucher", reste_coupe: "Reste coupé",
    au_retour: "Au retour", h_avant: "{h} h avant", remettre: "Remettre comme avant", quand: "Quand ?", a_larrivee: "À mon arrivée",
    heures_avant_arrivee: "Heures avant l'arrivée", remettre_arrivee: "Remis à l'arrivée", remettre_h: "Remis {h} h avant", remettre_veille: "Remis la veille {h}", remettre_le: "Remis le {d}", reste_hg: "Reste en hors-gel", pas_remis: "Pas remis", laisser_eteint: "Laisser éteint", laisser_ferme: "Laisser fermé", laisser_pause: "Laisser en pause",
    laisser_hg: "Laisser en hors-gel", ne_pas_remettre: "Ne pas remettre", la_veille: "La veille", date_fixe_court: "Date fixe",
    plus_options: "Plus d'options", moins_options: "Moins d'options", retirer_liste: "Retirer de la liste", termine: "Terminé",
    sec_liaisons: "Intégrations liées", sec_retour: "Retour et résumé",
    categorie_tout: "Tout couper dans {c}", qui: "Qu'est-ce qui est coupé ?", jours_court: "jours", reste_eteint: "Reste éteint", reste_ferme: "Reste fermé", reste_pause: "Reste en pause",
    relance_prevue: "Prévu le {d}",
    aller_plus_loin: "Pour aller plus loin", aller_plus_loin_desc: "Protocole Absent fonctionne seul. Ces intégrations du même auteur le complètent.",
    ls_court: "Simule une présence pendant l'absence", pa_court: "Actions à l'armement : fenêtres, garage…", vi_court: "Volets en scénario absence",
    installer: "Installer", configurer: "Configurer", masquer: "Masquer",
    configurer_desc: "Ajoutez-la dans Home Assistant pour la régler.",
  },
  en: {
    titre: "Protocole Absent", chargement: "Loading…", erreur_affichage: "The panel could not be displayed:",
    onglet_depart: "Departure", onglet_couper: "To pause", onglet_relancer: "To restart", onglet_liaisons: "Links",
    onglet_reglages: "Settings", onglet_entites: "Entities",
    st_inactif: "At home", st_programme: "Departure scheduled", st_absent: "Away", st_reveil: "Waking up",
    lecture_seule: "Read only: only administrators can change the list and settings. You can still leave and come back.",
    partir_titre: "Away mode", depart: "Departure", retour: "Return", maintenant: "Now", programmer: "Schedule",
    date: "Date", heure: "Time", date_retour: "Return date", heure_retour: "Return time",
    reprises_calc: "Restarts before the return (calculated)", aucune_reprise: "No early restart: everything is restored on return.",
    ce_qui_va: "What will happen", activer: "Turn on away mode", programmer_depart: "Schedule departure",
    confirmer: "Confirm?", annuler: "Cancel", enregistrer: "Save", fermer: "Close",
    maj_retour: "Update the return date", nouvelle_date: "New return date",
    retour_anticipe: "Early return: restore everything now", je_suis_rentre: "I'm home",
    annuler_depart: "Cancel scheduled departure",
    confirm_retour: "Restore everything now? Shutters stay closed and the alarm stays armed.",
    absent_jusqu: "Away until {d}", retour_le: "Back on {d}", depart_le: "Leaving on {d}", j_moins: "D-{n}",
    choisir_retour: "Choose a return date and turn on", liste_vide_court: "Prepare the list in the panel first.",
    elements_coupes: "{n} item(s) paused", reprises_faites: "Already restarted: {l}", prochaine: "Next restart: {n} on {d}",
    volets_refermes: "Shutter(s) closed again: {n}", messages_retenus: "{n} message(s) held for the summary",
    alarme_declenchee: "Alarm triggered {n} time(s)", erreurs: "{n} error(s)", par: "by {p}",
    garde_carte: "Close shutters that open", garde_carte_desc: "Turn it off if someone visits the house.",
    preparer: "Prepare the list", dernier_sejour: "Last stay", journal: "Log", vider_journal: "Clear the log",
    aucun_journal: "Nothing yet.", sejour_resume: "From {d} to {f} · {j} d · {n} item(s)",
    "j.depart": "Departure", "j.retour": "Return", "j.reprise": "Early restart", "j.erreur": "Error", "j.volet_referme": "Shutter closed again",
    "j.prolonge": "Return date changed", "j.alarme": "Alarm triggered", "j.message": "Message held", "j.programme": "Departure scheduled",
    "j.annule": "Departure cancelled", "r.date": "planned date", "r.manuel": "early return", "r.service": "service",
    "j.arrivee": "Arrival", "j.attente": "Return on hold", "r.arrivee": "arrival home", "r.notification": "from the notification",
    pas_de_liaison: "no linked integration",
    propositions: "To confirm", propositions_desc: "Found automatically. Nothing is paused until you add it.",
    tout_ajouter: "Add all (except “to check”)", analyser: "Analyse", ajouter: "Add", ignorer: "Ignore",
    a_verifier: "To check", a_verifier_desc: "Its name suggests a device that should stay on (freezer, router, server…).",
    rallume: "would turn on: {l}", aucun_element: "No item. Run the analysis or add one.",
    ajouter_manuel: "Add manually", ignores: "Ignored ({n})", retablir: "Restore", modifier: "Edit", supprimer: "Remove",
    n_entites: "{n} entity(ies)", introuvable: "Entity not found", desactive: "disabled",
    nouvel_element: "New item", modifier_element: "Edit item", cible: "What is paused",
    cible_entite: "An entity", cible_etiquette: "A label", cible_zone: "An area", rechercher: "Search an entity…",
    etiquette: "Label", zone: "Area", domaine: "Entity type", categorie: "Category", action: "Action on departure",
    temperature: "Temperature (°C)", preset: "Preset", option: "Option", valeur: "Value",
    reprise: "On return", pause_apres: "Wait after (s)", pause_apres_desc: "Pause before the next item. 0 = none.",
    nom_perso: "Display name (optional)", perso_depart: "Action on departure", perso_reprise: "Restart action (optional)",
    service: "Action (domain.service)", entites_cible: "Entities (comma separated)", donnees: "Data (JSON)",
    perso_admin: "Custom actions are reserved for administrators.",
    "cat.automatisations": "Automations", "cat.lumieres": "Lights", "cat.prises": "Plugs", "cat.medias": "Media",
    "cat.reseau": "Network", "cat.chauffage": "Heating", "cat.eau_chaude": "Hot water", "cat.volets": "Shutters", "cat.autres": "Other",
    "act.eteindre": "Turn off", "act.pause": "Pause", "act.hors_gel": "Frost protection", "act.preset": "Preset",
    "act.absence": "Away mode", "act.fermer": "Close", "act.option": "Select an option", "act.valeur": "Set a value",
    "act.lancer": "Run", "act.personnalisee": "Custom action",
    "rep.aucune": "Not restored", "rep.retour": "Restored on return", "rep.heures_avant": "{h} h before return",
    "rep.veille": "The day before at {h}", "rep.fixe": "On {d}",
    "mode.aucune": "Do not restore", "mode.retour": "On return", "mode.heures_avant": "X hours before", "mode.veille": "Day before at HH:MM", "mode.fixe": "Fixed date and time",
    heures: "Hours before return", date_fixe: "Date and time",
    relancer_desc: "These items restart before you come back. The others are restored on return.",
    aucune_relance: "Nothing restarts before the return.", ajouter_relance: "Add an item to restart",
    choisir_element: "Choose an item…", remis_retour: "Restored on return", non_remis: "Not restored (stay paused)",
    remettre_retour: "Restore on return", quand_relancer: "When to restart", retirer_relance: "Stop restarting early",
    avec_retour_le: "With a return on {d}: {q}",
    simulateur: "Lights Simulator", simulateur_desc: "Presence simulation while away.", option_simulateur: "Mode while away",
    alarme: "Alarm", alarme_desc: "Armed on departure (Protocole Alarme then runs its rules). Never disarmed on return.",
    alarme_entite: "Alarm to arm", mode_armement: "Arming mode", attente: "Wait before the simulator (s)",
    pa_suit: "Protocole Alarme follows this alarm.", aucune_alarme: "No alarm found.",
    volets_intel: "volets_intelligents", volets_intel_desc: "The scenario switches to away and opening schedules are turned off, then restored on return.",
    scenario: "Scenario while away", couper_horaires: "Turn off opening schedules", n_volets: "{n} shutter(s)",
    garde: "Shutter guard", garde_desc: "A shutter that opens while away is closed again.",
    garde_actif: "Close a shutter that opens", respecter: "Allow it if opened from the HA app",
    respecter_desc: "An opening by remote, wall switch or another app cannot be told apart: it is closed again.",
    prevenir: "Notify me", installe_non_configure: "Installed, not configured yet", non_installe: "Not installed",
    installer_hacs: "Install with HACS", pret: "Ready", actif: "On",
    heure_defaut: "Suggested return time", heure_defaut_desc: "The automatic return happens at this time on the return day.",
    resume: "Stay summary on return", notifications: "Notification recipients",
    retenir: "Hold non-urgent messages for the summary", retenir_desc: "For the protocole_absent.notifier action: urgent = sent right away.",
    condition_conseil: "To silence an automation while away, add the condition “binary_sensor.protocole_absent_en_conges is off”.",
    barre: "Show in the sidebar: Settings → Devices & services → Protocole Absent → Configure.",
    enregistre: "Saved.", ajoutes: "{n} item(s) added.", analyse_faite: "{n} suggestion(s).",
    "err.retour_passe": "Choose a return date in the future.", "err.retour_trop_loin": "The return date cannot be more than a year away.",
    "err.depart_apres_retour": "The departure must be before the return.", "err.retour_manquant": "Choose a return date.",
    "err.liste_vide": "Nothing to pause: prepare the list in the panel.", "err.pas_actif": "Away mode is not on.",
    "err.pas_programme": "No scheduled departure.", "err.date_invalide": "Invalid date.", "err.cible_vide": "Choose what to pause.",
    "err.action_impossible": "This action is not possible for this entity type.", "err.perso_admin": "Administrators only.",
    "err.perso_vide": "Enter the custom action.", "err.perso_sans_reprise": "Add a restart action or choose “Do not restore”.",
    "err.preset_vide": "Choose a preset.", "err.option_vide": "Choose an option.", "err.valeur_vide": "Enter a value.",
    "err.trop_elements": "Maximum number of items reached.", "err.json": "Invalid JSON data.", "err.unauthorized": "Administrators only.",
    version: "Version {v}",
    raccourcis: "Back in", plus_3j: "3 days", plus_1s: "1 week", plus_2s: "2 weeks",
    duree: "{n}-day absence", duree_heures: "Less than a day away",
    commencer: "Get started", commencer_desc: "Nothing to pause yet. The home analysis suggests a list to confirm.",
    bandeau_absent: "You are away: changes to the list will apply to the next departure.",
    retire: "Removed. You will find it under “Ignored”.", tout_ajouter_court: "Add all",
    onglet_absence: "Away", onglet_maison: "Home",
    je_rentre: "I'm back…", dans_3j: "In 3 days", dans_1s: "In 1 week", dans_2s: "In 2 weeks", autre_date: "Other date",
    resume_retour: "Back {d}", depart_maintenant: "leaving now", depart_court: "leaving {d}",
    programmer_lien: "Schedule the departure", partir_maintenant_lien: "Leave now",
    votre_sejour: "Your stay", f_maintenant: "Now", f_coupe: "{n} item(s) paused",
    f_volets: "shutters closed", f_alarme: "alarm armed", f_sim: "presence simulation",
    f_relance: "{l} restarted", f_retour: "Return, everything restored", f_fait: "done",
    partir_n: "Leave · {n} day(s)", partir_court: "Leave", programmer_n: "Schedule · leaving {d}",
    confirmer_depart: "Confirm departure?", changer_retour: "Change the return date", maj: "Update",
    f_retour_attente: "Planned return · nobody home", f_arrivee: "When you arrive", f_arrivee_texte: "Return, everything restored",
    titre_attente: "Return on hold", attente_sous: "Nobody home · everything restarts when you arrive",
    attente_depuis: "Nobody home since {d}. Everything restarts as soon as you arrive.",
    sec_presence: "Presence", presence_desc: "Protocole Absent can follow when the people of the house arrive.",
    personnes_suivies: "People followed", aucune_personne: "No person in Home Assistant.",
    arrivee_titre: "If someone arrives before the return date", arrivee_rien: "Do nothing", arrivee_demander: "Ask me", arrivee_auto: "Return right away",
    arrivee_rien_desc: "The house stays paused until the planned date.",
    arrivee_demander_desc: "A notification offers “I'm back” or “Not yet”. Recommended: a location error does not wake the house.",
    arrivee_auto_desc: "The return starts as soon as a followed person gets home.",
    absente_titre: "On the return date, if nobody is home", absente_revenir: "Return anyway", absente_attendre: "Wait for an arrival",
    absente_revenir_desc: "Everything restarts on the planned date, even with nobody home.",
    absente_attendre_desc: "The house stays paused until a followed person arrives, and you are notified.",
    presence_note: "The alarm is never disarmed and shutters are not reopened. Early restarts (hours before, day before, fixed date) happen at the planned time.",
    pret_n: "Away mode ready · {n} items", pret_1: "Away mode ready · 1 item",
    titre_repos: "At home", titre_programme: "Departure scheduled", titre_absent: "Away", titre_vide: "Away mode",
    prog_sous: "On {d} · back on {r}", etape: "{n} · {d}",
    nouveaux_trouves: "{n} device(s) found to confirm", voir: "Show", ajouter_element: "Add an item",
    au_depart: "On departure", ne_pas_toucher: "Leave as is", reste_coupe: "Stays off",
    au_retour: "On return", h_avant: "{h} h before", remettre: "Restore as before", quand: "When?", a_larrivee: "When I arrive",
    heures_avant_arrivee: "Hours before arrival", remettre_arrivee: "Restored on arrival", remettre_h: "Restored {h} h before", remettre_veille: "Restored day before {h}", remettre_le: "Restored on {d}", reste_hg: "Stays on frost protection", pas_remis: "Not restored", laisser_eteint: "Leave off", laisser_ferme: "Leave closed", laisser_pause: "Leave paused",
    laisser_hg: "Leave on frost protection", ne_pas_remettre: "Don't restore", la_veille: "Day before", date_fixe_court: "Fixed date",
    plus_options: "More options", moins_options: "Fewer options", retirer_liste: "Remove from the list", termine: "Done",
    sec_liaisons: "Linked integrations", sec_retour: "Return and summary",
    categorie_tout: "Pause everything in {c}", qui: "What is paused?", jours_court: "days", reste_eteint: "Stays off", reste_ferme: "Stays closed", reste_pause: "Stays paused",
    relance_prevue: "Planned on {d}",
    aller_plus_loin: "Go further", aller_plus_loin_desc: "Protocole Absent works on its own. These integrations by the same author complete it.",
    ls_court: "Simulates presence while away", pa_court: "Actions on arming: windows, garage…", vi_court: "Shutters in away scenario",
    installer: "Install", configurer: "Configure", masquer: "Hide",
    configurer_desc: "Add it in Home Assistant to set it up.",
  },
};

export const CATEGORIES = [
  ["automatisations", "mdi:robot-off-outline", "violet"], ["lumieres", "mdi:lightbulb-off-outline", "jaune"],
  ["prises", "mdi:power-socket-fr", "gris"], ["medias", "mdi:television-off", "gris"], ["reseau", "mdi:wifi-off", "bleu"],
  ["chauffage", "mdi:snowflake-thermometer", "orange"], ["eau_chaude", "mdi:water-boiler", "orange"],
  ["volets", "mdi:window-shutter", "bleu"], ["autres", "mdi:shape-outline", "gris"],
];

export const esc = (v) => String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

export function langue(hass) {
  return String(hass?.locale?.language || hass?.language || "en").toLowerCase().startsWith("fr") ? "fr" : "en";
}

export function traduire(hass, cle, vars = {}) {
  const l = langue(hass);
  let texte = TEXTES[l][cle] ?? TEXTES.en[cle] ?? cle;
  for (const [k, v] of Object.entries(vars)) texte = texte.replaceAll(`{${k}}`, v);
  return texte;
}

export function formatDate(hass, iso, avecHeure = true) {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const opts = { weekday: "short", day: "numeric", month: "short" };
  if (avecHeure) Object.assign(opts, { hour: "2-digit", minute: "2-digit" });
  return d.toLocaleString(langue(hass) === "fr" ? "fr-FR" : "en-GB", opts);
}

export function joursAvant(iso) {
  if (!iso) return null;
  return Math.max(0, Math.ceil((new Date(iso).getTime() - Date.now()) / 86400000));
}

// Valeur d'un champ date / heure du navigateur (heure locale) à partir d'une date ISO
export function versChamps(iso) {
  const d = iso ? new Date(iso) : null;
  if (!d || Number.isNaN(d.getTime())) return { date: "", heure: "" };
  const p = (n) => String(n).padStart(2, "0");
  return { date: `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`, heure: `${p(d.getHours())}:${p(d.getMinutes())}` };
}

export function depuisChamps(date, heure) {
  if (!date) return null;
  const d = new Date(`${date}T${heure || "00:00"}:00`);
  return Number.isNaN(d.getTime()) ? null : d.toISOString();
}

export function texteErreur(hass, err) {
  const code = String(err?.code || err?.message || err || "").split(":")[0].trim();
  const cle = `err.${code}`;
  const t = traduire(hass, cle);
  return t === cle ? String(err?.message || err) : t;
}

// Couleurs reprises du thème de Home Assistant (clair et sombre)
export const THEME = `
  --pa-bleu: var(--primary-color, #03a9f4); --pa-rouge: var(--error-color, #db4437); --pa-orange: var(--warning-color, #ffa600);
  --pa-vert: var(--success-color, #43a047); --pa-carte: var(--card-background-color, #fff); --pa-fond: var(--primary-background-color, #f4f5f7);
  --pa-texte: var(--primary-text-color, #1c1c1e); --pa-gris: var(--secondary-text-color, #5f6368); --pa-trait: var(--divider-color, #e3e6ea);
  --pa-doux: var(--secondary-background-color, #eef0f3);
  --pa-teinte-bleu: color-mix(in srgb, var(--pa-bleu) 14%, transparent); --pa-teinte-rouge: color-mix(in srgb, var(--pa-rouge) 14%, transparent);
  --pa-teinte-orange: color-mix(in srgb, var(--pa-orange) 18%, transparent); --pa-teinte-vert: color-mix(in srgb, var(--pa-vert) 16%, transparent);
`;

// Frise du séjour : départ, reprises regroupées par heure, retour
export function frise(hass, d, reprises, retourIso, departIso) {
  const t = (cle, vars) => traduire(hass, cle, vars);
  const s = d.session;
  const enCours = ["absent", "reveil"].includes(s.statut);
  const items = [];
  const extras = [];
  if (d.liaisons?.volets_intelligents || d.categories?.volets) extras.push(t("f_volets"));
  if (d.liaisons?.alarme) extras.push(t("f_alarme"));
  if (d.liaisons?.simulateur) extras.push(t("f_sim"));
  const n = enCours ? s.coupes.length : d.n_elements;
  items.push({
    quand: enCours ? s.debut : departIso, titre: enCours || departIso ? null : t("f_maintenant"),
    texte: [t("f_coupe", { n }), ...extras].join(", "), couleur: "rouge", fait: enCours,
  });
  const groupes = new Map();
  for (const r of [...(enCours ? (s.faites || []).map((f) => ({ ...f, fait: true })) : []), ...(reprises || [])]) {
    const cle = `${r.quand}|${r.categorie}|${r.fait ? 1 : 0}`;
    if (!groupes.has(cle)) groupes.set(cle, { ...r, noms: [] });
    groupes.get(cle).noms.push(r.nom);
  }
  for (const g of groupes.values()) {
    const libelle = g.noms.length > 2 ? `${t(`cat.${g.categorie}`)} (${g.noms.length})` : g.noms.join(", ");
    items.push({ quand: g.quand, texte: t("f_relance", { l: libelle }), couleur: "orange", fait: !!g.fait });
  }
  const attente = d.session?.attente;
  items.push({ quand: retourIso, texte: t(attente ? "f_retour_attente" : "f_retour"), couleur: attente ? "bleu" : "vert", fait: false });
  if (attente) items.push({ quand: null, titre: t("f_arrivee"), texte: t("f_arrivee_texte"), couleur: "vert", fait: false, fin: true });
  const cle = (i) => (i.fin ? Infinity : i.titre ? -Infinity : new Date(i.quand || 0).getTime());
  items.sort((a, b) => cle(a) - cle(b));
  return `<ol class="frise">${items.map((i) => `<li class="${i.fait ? "fait" : ""}"><span class="point ${esc(i.couleur)}"></span>
    <b>${esc(i.titre || formatDate(hass, i.quand))}</b><span>${esc(i.texte)}${i.fait ? ` · ${esc(t("f_fait"))}` : ""}</span></li>`).join("")}</ol>`;
}

export const STYLE_FRISE = `
  .frise { list-style: none; margin: 0; padding: 0 0 0 18px; position: relative; display: flex; flex-direction: column; gap: 8px; }
  .frise::before { content: ""; position: absolute; left: 5px; top: 8px; bottom: 8px; width: 2px; background: var(--pa-trait); }
  .frise li { position: relative; display: flex; flex-direction: column; font-size: 13px; line-height: 1.4; color: var(--pa-texte); }
  .frise li b { font-weight: 500; } .frise li span { color: var(--pa-gris); }
  .frise li.fait { opacity: .55; }
  .frise .point { position: absolute; left: -18px; top: 4px; width: 12px; height: 12px; border-radius: 50%; border: 2px solid var(--pa-carte); }
  .point.rouge { background: var(--pa-rouge); } .point.orange { background: var(--pa-orange); } .point.vert { background: var(--pa-vert); } .point.bleu { background: var(--pa-bleu); }
`;
