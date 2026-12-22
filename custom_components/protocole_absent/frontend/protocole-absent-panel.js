// Protocole Absent — panneau latéral : Absence, Maison, Réglages.

const VERSION_URL = new URL(import.meta.url).search;
const { CATEGORIES, THEME, esc, traduire, formatDate, texteErreur, versChamps, depuisChamps } = await import(`./i18n.js${VERSION_URL}`);
await import(`./protocole-absent-depart.js${VERSION_URL}`);

const DOMAINE = "protocole_absent";
const ONGLETS = [["absence", "mdi:bag-suitcase-outline"], ["maison", "mdi:home-outline"], ["reglages", "mdi:cog-outline"]];
const ANTICIPEES = ["heures_avant", "veille", "fixe"];
const NON_RESTAURABLES = new Set(["script", "scene"]);
const STATUT_PASTILLE = { inactif: "", programme: "orange", absent: "rouge", reveil: "rouge" };
const J_ICONES = {
  depart: "mdi:airplane-takeoff", retour: "mdi:home-import-outline", reprise: "mdi:restart", erreur: "mdi:alert-circle-outline",
  volet_referme: "mdi:window-shutter-alert", prolonge: "mdi:calendar-edit", alarme: "mdi:alarm-light", message: "mdi:email-outline",
  programme: "mdi:calendar-clock", annule: "mdi:calendar-remove",
};
const ICONES_DOMAINE = {
  light: "mdi:lightbulb-outline", switch: "mdi:power-socket-fr", input_boolean: "mdi:toggle-switch-outline", fan: "mdi:fan",
  humidifier: "mdi:air-humidifier", siren: "mdi:bullhorn", media_player: "mdi:television", automation: "mdi:robot-outline",
  climate: "mdi:thermostat", water_heater: "mdi:water-boiler", cover: "mdi:window-shutter", select: "mdi:format-list-bulleted",
  input_select: "mdi:format-list-bulleted", number: "mdi:numeric", input_number: "mdi:numeric", script: "mdi:script-text-outline", scene: "mdi:palette-outline",
};

const copie = (o) => JSON.parse(JSON.stringify(o));
function chemin(texte, valeur) {
  const cles = texte.split(".");
  const racine = {};
  let o = racine;
  cles.forEach((c, i) => { o[c] = i === cles.length - 1 ? valeur : {}; o = o[c]; });
  return racine;
}

class ProtocoleAbsentPanel extends HTMLElement {
  constructor() {
    super();
    this.attachShadow({ mode: "open" });
    this._onglet = "absence";
    this._ouverts = new Set();
    this._fiche = null; // élément ouvert dans le panneau du bas
    this._recherche = "";
    this._voirProps = false;
    this._message = null;
    this._d = null;
    for (const nom of ["hass", "narrow", "panel"]) {
      if (Object.prototype.hasOwnProperty.call(this, nom)) {
        const valeur = this[nom];
        delete this[nom];
        this[nom] = valeur;
      }
    }
  }

  set hass(hass) {
    const premier = !this._hass;
    this._hass = hass;
    if (this._depart) this._depart.hass = hass;
    const cle = ["sensor.protocole_absent_statut", "sensor.protocole_absent_elements_coupes", "sensor.protocole_absent_messages_retenus"]
      .map((e) => hass.states[e]?.last_updated || "").join("|");
    if (premier) { this._cle = cle; this._charger(); }
    else if (cle !== this._cle) { this._cle = cle; if (!this._fiche) this._charger(true); }
  }
  set narrow(v) { this._narrow = v; }
  set panel(v) { this._panel = v; }

  connectedCallback() {
    if (!this._ecoute) {
      this.shadowRoot.addEventListener("click", (e) => this._clic(e));
      this.shadowRoot.addEventListener("change", (e) => this._changement(e));
      this.shadowRoot.addEventListener("input", (e) => this._saisie(e));
      this.shadowRoot.addEventListener("keydown", (e) => {
        if (e.key === "Escape" && this._fiche) { this._fiche = null; this._dessiner(); }
        if ((e.key === "Enter" || e.key === " ") && e.target.getAttribute?.("role") === "button" && e.target.tagName !== "BUTTON") { e.preventDefault(); e.target.click(); }
      });
      this.shadowRoot.addEventListener("pa-maj", () => this._charger(true));
      this.shadowRoot.addEventListener("pa-preparer", () => {
        this._onglet = "maison";
        this._voirProps = true;
        this._dessiner();
        if (this._admin) this._envoyer("analyser", {});
      });
      this._ecoute = true;
    }
    this._minuterie = setInterval(() => { if (!document.hidden && !this._fiche) this._charger(true); }, 60000);
    this._dessiner();
  }
  disconnectedCallback() { clearInterval(this._minuterie); clearTimeout(this._minuterieMessage); clearTimeout(this._minuterieRecherche); }

  t(cle, vars) { return traduire(this._hass, cle, vars); }
  _ws(type, extra = {}) { return this._hass.callWS({ type: `${DOMAINE}/${type}`, ...extra }); }
  get _admin() { return !!this._d?.admin; }

  async _charger(silencieux = false) {
    if (!this._hass) return;
    try {
      this._d = await this._ws("etat");
      this._erreur = null;
    } catch (err) {
      this._erreur = err?.message || String(err);
      if (!silencieux) setTimeout(() => this._charger(true), 3000);
    }
    const actif = this.shadowRoot.activeElement;
    if (silencieux && actif && ["INPUT", "SELECT", "TEXTAREA"].includes(actif.tagName)) return;
    this._dessiner();
  }

  _annoncer(texte, erreur = false) {
    this._message = { texte, erreur };
    this._dessiner();
    clearTimeout(this._minuterieMessage);
    this._minuterieMessage = setTimeout(() => { this._message = null; this._dessiner(); }, erreur ? 7000 : 2500);
  }

  async _envoyer(type, extra, messageOk) {
    try {
      const r = await this._ws(type, extra);
      await this._charger(true);
      if (messageOk) this._annoncer(typeof messageOk === "function" ? messageOk(r) : messageOk);
      return r ?? {};
    } catch (err) {
      this._annoncer(texteErreur(this._hass, err), true);
      return null;
    }
  }

  // ------------------------------------------------------------------ libellés

  _nomEntite(id) { return this._hass?.states?.[id]?.attributes?.friendly_name || id; }
  _texteAction(el) {
    const p = el.parametres || {};
    if (el.action === "hors_gel") return `${this.t("act.hors_gel")} ${p.temperature ?? 12}°`;
    if (el.action === "preset") return p.preset || this.t("act.preset");
    if (el.action === "option") return p.option || this.t("act.option");
    if (el.action === "valeur") return `${this.t("valeur")} ${p.valeur ?? ""}`;
    return this.t(`act.${el.action}`);
  }
  _texteReprise(el) {
    const r = el.reprise || { mode: "retour" };
    if (r.mode === "aucune" || !this._restaurable(el)) {
      return this.t({ eteindre: "reste_eteint", fermer: "reste_ferme", pause: "reste_pause", hors_gel: "reste_hg" }[el.action] || "pas_remis");
    }
    if (r.mode === "heures_avant") return this.t("remettre_h", { h: r.heures || 4 });
    if (r.mode === "veille") return this.t("remettre_veille", { h: r.heure || "06:30" });
    if (r.mode === "fixe") return this.t("remettre_le", { d: formatDate(this._hass, r.date) });
    return this.t("remettre_arrivee");
  }
  _cat(c) { return CATEGORIES.find(([x]) => x === c) || ["autres", "mdi:shape-outline", "gris"]; }
  _restaurable(el) { return el.action === "personnalisee" ? !!el.perso?.reprise : !NON_RESTAURABLES.has(el.domaine); }

  // ------------------------------------------------------------------ rendu

  _dessiner() {
    if (!this._hass) return;
    if (!this._d) {
      this.shadowRoot.innerHTML = `<style>${STYLE}</style><main><section class="carte">${esc(this._erreur ? `${this.t("erreur_affichage")} ${this._erreur}` : this.t("chargement"))}</section></main>`;
      return;
    }
    try {
      const d = this._d;
      const s = d.session;
      const nProps = (d.propositions || []).length;
      const onglets = ONGLETS.map(([o, i]) => `<button class="onglet ${this._onglet === o ? "on" : ""}" data-a="onglet" data-v="${esc(o)}">
        <ha-icon icon="${esc(i)}"></ha-icon><span>${esc(this.t(`onglet_${o}`))}</span>${o === "maison" && nProps ? `<span class="badge">${esc(nProps)}</span>` : ""}</button>`).join("");
      const message = this._message ? `<div class="toast ${this._message.erreur ? "erreur" : ""}" role="status">${esc(this._message.texte)}</div>` : "";
      this.shadowRoot.innerHTML = `<style>${STYLE}</style>
        <header><div class="ligne-titre">${this._narrow ? `<ha-menu-button></ha-menu-button>` : ""}
          <span class="logo"><ha-icon icon="mdi:bag-suitcase"></ha-icon></span><h1>${esc(this.t("titre"))}</h1>
          <span class="pastille ${esc(STATUT_PASTILLE[s.statut] || "")}"><span class="point"></span>${esc(this.t(`st_${s.statut}`))}</span></div>
          <nav>${onglets}</nav></header>
        <main>${this[`_vue_${this._onglet}`]()}<p class="pied-version">${esc(this.t("version", { v: d.version }))}</p></main>
        ${this._fiche ? this._vueFiche() : ""}${message}`;
      const menu = this.shadowRoot.querySelector("ha-menu-button");
      if (menu) { menu.hass = this._hass; menu.narrow = this._narrow; }
      const place = this.shadowRoot.querySelector("#depart");
      if (place) {
        if (!this._depart) { this._depart = document.createElement("protocole-absent-depart"); this._depart.hass = this._hass; }
        this._depart.donnees = d;
        place.replaceChildren(this._depart);
      }
      if (this._fiche && this._focusRecherche) {
        const champ = this.shadowRoot.querySelector('[data-r="recherche"]');
        if (champ) { champ.focus(); champ.setSelectionRange(champ.value.length, champ.value.length); }
        this._focusRecherche = false;
      }
    } catch (err) {
      this.shadowRoot.innerHTML = `<style>${STYLE}</style><main><section class="carte">${esc(this.t("erreur_affichage"))}<pre>${esc(err.stack || err)}</pre></section></main>`;
    }
  }

  _bandeaux() {
    let html = "";
    if (!this._admin) html += `<div class="bandeau"><ha-icon icon="mdi:lock-outline"></ha-icon>${esc(this.t("lecture_seule"))}</div>`;
    if (["absent", "reveil"].includes(this._d.session.statut)) html += `<div class="bandeau orange"><ha-icon icon="mdi:information-outline"></ha-icon>${esc(this.t("bandeau_absent"))}</div>`;
    return html;
  }

  // ---- Absence
  _vue_absence() {
    const d = this._d;
    const sejour = d.sejours?.[0];
    const journal = (d.journal || []).slice(0, 30);
    const ouvert = this._ouverts.has("journal");
    return `<div class="grille">
      <section class="carte principale"><div id="depart"></div></section>
      <div class="pile">${this._encartLiaisons()}
        ${sejour ? `<section class="carte"><div class="entete"><span class="rond vert"><ha-icon icon="mdi:history"></ha-icon></span><h2>${esc(this.t("dernier_sejour"))}</h2></div>
          <p class="sous">${esc(this.t("sejour_resume", { d: formatDate(this._hass, sejour.debut, false), f: formatDate(this._hass, sejour.fin, false), j: sejour.jours, n: sejour.coupes }))} · ${esc(this.t(`r.${sejour.raison}`))}</p>
          ${sejour.reprises?.length ? `<p class="sous">${esc(this.t("reprises_faites", { l: sejour.reprises.join(", ") }))}</p>` : ""}
          ${sejour.volets_refermes?.length ? `<p class="sous">${esc(this.t("volets_refermes", { n: sejour.volets_refermes.length }))}</p>` : ""}
          ${sejour.alarme?.length ? `<p class="sous alerte">${esc(this.t("alarme_declenchee", { n: sejour.alarme.length }))}</p>` : ""}
          ${sejour.erreurs?.length ? `<p class="sous alerte">${esc(this.t("erreurs", { n: sejour.erreurs.length }))} : ${esc(sejour.erreurs.map((e) => e.element).join(", "))}</p>` : ""}
        </section>` : ""}
        <section class="carte"><button class="entete repli" data-a="repli" data-v="journal" aria-expanded="${ouvert}">
            <span class="rond gris"><ha-icon icon="mdi:text-box-outline"></ha-icon></span><h2>${esc(this.t("journal"))}</h2>
            <span class="nb">${esc(journal.length)}</span><ha-icon icon="${ouvert ? "mdi:chevron-up" : "mdi:chevron-down"}"></ha-icon></button>
          ${ouvert ? (journal.length ? journal.map((j) => `<div class="ligne-j"><ha-icon icon="${esc(J_ICONES[j.type] || "mdi:information-outline")}"></ha-icon>
            <div class="noms"><span>${esc(this.t(`j.${j.type}`))}${j.detail ? ` · ${esc(j.type === "retour" ? this.t(`r.${j.detail}`) : j.detail)}` : ""}</span>
            <span class="sous">${esc(formatDate(this._hass, j.quand))}${j.retour ? ` → ${esc(formatDate(this._hass, j.retour))}` : ""}</span></div></div>`).join("")
            + (this._admin ? `<button class="lien danger" data-a="vider">${esc(this.t("vider_journal"))}</button>` : "")
            : `<p class="sous">${esc(this.t("aucun_journal"))}</p>`) : ""}
        </section></div></div>`;
  }

  _boutonLiaison(etat) {
    if (etat.statut === "absent") return `<a class="btn-mini" href="${esc(etat.lien_hacs)}" target="_blank" rel="noreferrer">${esc(this.t("installer"))}</a>`;
    if (etat.statut === "non_configure") return `<a class="btn-mini" href="${esc(etat.lien_config)}" target="_blank" rel="noreferrer">${esc(this.t("configurer"))}</a>`;
    return `<span class="pret"><ha-icon icon="mdi:check-circle"></ha-icon>${esc(this.t("pret"))}</span>`;
  }

  _liaisonsListe() {
    const e = this._d.liaisons_etat;
    return [
      ["Lights Simulator", "ls_court", "mdi:home-lightbulb-outline", "jaune", e.simulateur],
      ["Protocole Alarme", "pa_court", "mdi:shield-home-outline", "rouge", e.protocole_alarme],
      ["volets_intelligents", "vi_court", "mdi:window-shutter", "bleu", e.volets_intelligents],
    ];
  }

  _encartLiaisons() {
    const d = this._d;
    if (!this._admin || !d.reglages.encart_liaisons) return "";
    const liste = this._liaisonsListe();
    if (liste.every((x) => x[4].statut === "pret")) return "";
    return `<section class="carte"><div class="entete"><span class="rond violet"><ha-icon icon="mdi:puzzle-outline"></ha-icon></span><h2>${esc(this.t("aller_plus_loin"))}</h2>
        <button class="icone-btn" data-a="masquer_encart" aria-label="${esc(this.t("masquer"))}"><ha-icon icon="mdi:close"></ha-icon></button></div>
      <p class="sous">${esc(this.t("aller_plus_loin_desc"))}</p>
      ${liste.map(([nom, desc, icone, couleur, etat]) => `<div class="ligne"><span class="rond ${esc(couleur)}"><ha-icon icon="${esc(icone)}"></ha-icon></span>
        <div class="noms"><span class="nom">${esc(nom)}</span><span class="sous">${esc(this.t(desc))}</span></div>${this._boutonLiaison(etat)}</div>`).join("")}</section>`;
  }

  // ---- Maison
  _vue_maison() {
    const d = this._d;
    const props = d.propositions || [];
    const surs = props.filter((p) => !p.verifier).length;
    let html = this._bandeaux();
    if (this._admin && props.length) {
      html += `<section class="carte annonce"><div class="entete"><span class="rond bleu"><ha-icon icon="mdi:magnify-scan"></ha-icon></span>
          <h2>${esc(this.t("nouveaux_trouves", { n: props.length }))}</h2>
          <button class="btn-mini" data-a="voir_props">${esc(this.t(this._voirProps ? "masquer" : "voir"))}</button></div>
        ${this._voirProps ? `<p class="sous">${esc(this.t("propositions_desc"))}</p>
          ${surs ? `<button class="btn primaire" data-a="tout_ajouter"><ha-icon icon="mdi:playlist-plus"></ha-icon>${esc(this.t("tout_ajouter_court"))} · ${esc(surs)}</button>` : ""}
          ${props.map((p) => this._ligneProposition(p)).join("")}` : ""}</section>`;
    }
    if (!d.elements.length) {
      html += `<section class="carte vide"><span class="rond bleu grand"><ha-icon icon="mdi:home-search-outline"></ha-icon></span>
        <p>${esc(this.t("aucun_element"))}</p>${this._admin ? `<button class="btn primaire" data-a="analyser"><ha-icon icon="mdi:magnify-scan"></ha-icon>${esc(this.t("analyser"))}</button>` : ""}</section>`;
    }
    html += CATEGORIES.filter(([c]) => d.elements.some((e) => e.categorie === c)).map(([c, icone, couleur]) => {
      const liste = d.elements.filter((e) => e.categorie === c);
      const actifs = liste.filter((e) => e.actif !== false).length;
      const ouvert = liste.length <= 6 ? !this._ouverts.has(`ferme:${c}`) : this._ouverts.has(`ouvert:${c}`);
      return `<section class="carte groupe">
        <div class="entete"><button class="titre-groupe" data-a="groupe" data-v="${esc(c)}" data-n="${esc(liste.length)}" aria-expanded="${ouvert}">
            <span class="rond ${esc(couleur)}"><ha-icon icon="${esc(icone)}"></ha-icon></span>
            <span class="noms"><span class="nom">${esc(this.t(`cat.${c}`))}</span><span class="sous">${esc(actifs)} / ${esc(liste.length)}</span></span>
            <ha-icon class="chevron" icon="${ouvert ? "mdi:chevron-up" : "mdi:chevron-down"}"></ha-icon></button>
          ${this._admin ? `<button class="sw ${actifs ? "on" : ""}" data-a="categorie" data-v="${esc(c)}" data-actif="${actifs ? "0" : "1"}" role="switch"
            aria-checked="${actifs ? "true" : "false"}" aria-label="${esc(this.t("categorie_tout", { c: this.t(`cat.${c}`) }))}"><span></span></button>` : ""}</div>
        ${ouvert ? `<div class="liste"><div class="ligne entete-col" aria-hidden="true"><span class="noms"></span><div class="chips">
          <span><ha-icon icon="mdi:logout"></ha-icon>${esc(this.t("au_depart"))}</span><span><ha-icon icon="mdi:home-import-outline"></ha-icon>${esc(this.t("au_retour"))}</span></div></div>
          ${liste.map((e) => this._ligneElement(e)).join("")}</div>` : ""}</section>`;
    }).join("");
    if (this._admin) html += `<button class="btn pointille" data-a="nouveau"><ha-icon icon="mdi:plus"></ha-icon>${esc(this.t("ajouter_element"))}</button>`;
    if (this._admin && d.ignores.length) {
      const ouvert = this._ouverts.has("ignores");
      html += `<section class="carte"><button class="entete repli" data-a="repli" data-v="ignores" aria-expanded="${ouvert}">
          <span class="rond gris"><ha-icon icon="mdi:eye-off-outline"></ha-icon></span><h2>${esc(this.t("ignores", { n: d.ignores.length }))}</h2>
          <ha-icon icon="${ouvert ? "mdi:chevron-up" : "mdi:chevron-down"}"></ha-icon></button>
        ${ouvert ? d.ignores.map((i) => `<div class="ligne"><div class="noms"><span class="nom">${esc(i.nom)}</span><span class="sous">${esc(i.entity_id)}</span></div>
          <button class="btn-mini" data-a="retablir" data-id="${esc(i.entity_id)}">${esc(this.t("retablir"))}</button></div>`).join("") : ""}</section>`;
    }
    return html;
  }

  _ligneProposition(p) {
    const raison = p.raison?.length ? this.t("rallume", { l: p.raison.map((e) => this._nomEntite(e)).join(", ") }) : `${this._texteAction(p)} · ${this._texteReprise(p)}`;
    const [, icone, couleur] = this._cat(p.categorie);
    return `<div class="ligne"><span class="rond ${esc(couleur)}"><ha-icon icon="${esc(ICONES_DOMAINE[p.domaine] || icone)}"></ha-icon></span>
      <div class="noms"><span class="nom">${esc(p.nom_affiche)}${p.verifier ? ` <span class="tag orange" title="${esc(this.t("a_verifier_desc"))}">${esc(this.t("a_verifier"))}</span>` : ""}</span>
      <span class="sous">${esc(this.t(`cat.${p.categorie}`))} · ${esc(raison)}</span></div>
      <button class="btn-mini" data-a="ajouter" data-id="${esc(p.id)}">${esc(this.t("ajouter"))}</button>
      <button class="icone-btn" data-a="ignorer" data-id="${esc(p.cible.entity_id)}" aria-label="${esc(this.t("ignorer"))}" title="${esc(this.t("ignorer"))}"><ha-icon icon="mdi:eye-off-outline"></ha-icon></button></div>`;
  }

  _ligneElement(el) {
    const anticipe = ANTICIPEES.includes(el.reprise?.mode);
    const depart = (t) => `<span class="chip" title="${esc(this.t("au_depart"))}"><ha-icon icon="mdi:logout"></ha-icon>${esc(t)}</span>`;
    const retour = (t, c = "") => `<span class="chip ${c}" title="${esc(this.t("au_retour"))}"><ha-icon icon="mdi:home-import-outline"></ha-icon>${esc(t)}</span>`;
    const remis = el.actif !== false && this._restaurable(el) && el.reprise?.mode !== "aucune";
    const pastilles = el.actif === false
      ? depart(this.t("ne_pas_toucher")) + retour("—", "vide")
      : depart(this._texteAction(el)) + retour(this._texteReprise(el), remis ? (anticipe ? "orange" : "vert") : "");
    const sous = el.cible.type !== "entite" ? this.t("n_entites", { n: el.n_entites }) : "";
    return `<div class="ligne element ${el.actif === false ? "eteint" : ""}" ${this._admin ? `data-a="fiche" data-id="${esc(el.id)}" role="button" tabindex="0"` : ""}>
      <ha-icon class="ic-el" icon="${esc(ICONES_DOMAINE[el.domaine] || this._cat(el.categorie)[1])}"></ha-icon>
      <div class="noms"><span class="nom">${esc(el.nom_affiche)}${el.verifier ? ` <span class="tag orange">${esc(this.t("a_verifier"))}</span>` : ""}${el.manquante ? ` <span class="tag rouge">${esc(this.t("introuvable"))}</span>` : ""}</span>
        ${sous ? `<span class="sous">${esc(sous)}</span>` : ""}</div>
      <div class="chips">${pastilles}</div></div>`;
  }

  // ---- Panneau du bas (fiche d'un élément)
  _nouveau() {
    return { categorie: "autres", cible: { type: "entite" }, action: "", parametres: {}, reprise: { mode: "retour" }, pause_apres: 0, actif: true, nom: "" };
  }
  _domaineFiche() {
    const b = this._fiche;
    if (b.action === "personnalisee") return null;
    return b.cible.type === "entite" ? (b.cible.entity_id || "").split(".")[0] : b.cible.domaine;
  }

  _vueFiche() {
    const b = this._fiche;
    const d = this._d;
    const domaine = this._domaineFiche();
    const nouveau = !b.id;
    const cibleChoisie = b.action === "personnalisee" || (b.cible.type === "entite" ? !!b.cible.entity_id : !!(b.cible.domaine && (b.cible.label_id || b.cible.area_id)));
    const etat = b.cible.type === "entite" ? this._hass.states[b.cible.entity_id] : null;
    const titre = b.nom || (b.cible.type === "entite" && b.cible.entity_id ? this._nomEntite(b.cible.entity_id) : this.t(nouveau ? "nouvel_element" : "modifier_element"));
    let corps = "";

    if (nouveau && !cibleChoisie) {
      const types = [["entite", "mdi:shape-outline"], ["etiquette", "mdi:label-outline"], ["zone", "mdi:sofa-outline"], ...(this._admin ? [["perso", "mdi:code-braces"]] : [])];
      const typeActif = b.action === "personnalisee" ? "perso" : b.cible.type;
      corps += `<div class="titre-bloc">${esc(this.t("qui"))}</div><div class="segments">${types.map(([ty, ic]) => `<button data-a="cible" data-v="${esc(ty)}" class="${typeActif === ty ? "on" : ""}">
        <ha-icon icon="${esc(ic)}"></ha-icon>${esc(ty === "perso" ? this.t("act.personnalisee") : this.t(`cible_${ty}`))}</button>`).join("")}</div>`;
      if (b.cible.type === "entite") {
        const q = this._recherche.toLowerCase();
        const resultats = q.length < 2 ? [] : Object.values(this._hass.states)
          .filter((s) => d.actions_domaine[s.entity_id.split(".")[0]])
          .filter((s) => s.entity_id.includes(q) || String(s.attributes.friendly_name || "").toLowerCase().includes(q)).slice(0, 25);
        corps += `<input type="search" maxlength="100" data-r="recherche" placeholder="${esc(this.t("rechercher"))}" value="${esc(this._recherche)}">
          ${resultats.length ? `<div class="resultats">${resultats.map((s) => `<button class="resultat" data-a="choisir" data-id="${esc(s.entity_id)}">
            <ha-icon icon="${esc(ICONES_DOMAINE[s.entity_id.split(".")[0]] || "mdi:shape-outline")}"></ha-icon><span class="noms"><span>${esc(s.attributes.friendly_name || s.entity_id)}</span><span class="sous">${esc(s.entity_id)}</span></span></button>`).join("")}</div>` : ""}`;
      } else {
        const liste = b.cible.type === "etiquette" ? d.etiquettes : d.zones;
        const cle = b.cible.type === "etiquette" ? "label_id" : "area_id";
        corps += `<div class="deux"><label class="champ">${esc(this.t(b.cible.type === "etiquette" ? "etiquette" : "zone"))}
          <select data-e="cible.${esc(cle)}"><option value=""></option>${liste.map((l) => `<option value="${esc(l.id)}" ${b.cible[cle] === l.id ? "selected" : ""}>${esc(l.nom)}</option>`).join("")}</select></label>
          <label class="champ">${esc(this.t("domaine"))}<select data-e="cible.domaine"><option value=""></option>${Object.keys(d.actions_domaine).sort().map((x) => `<option value="${esc(x)}" ${b.cible.domaine === x ? "selected" : ""}>${esc(x)}</option>`).join("")}</select></label></div>`;
      }
    } else {
      // Au départ
      const actions = d.actions_domaine[domaine] || [];
      if (b.action !== "personnalisee") {
        corps += `<div class="titre-bloc">${esc(this.t("au_depart"))}</div><div class="segments">
          ${actions.map((a) => `<button data-a="act" data-v="${esc(a)}" class="${b.actif !== false && b.action === a ? "on" : ""}">${esc(this.t(`act.${a}`))}</button>`).join("")}
          <button data-a="act" data-v="" class="${b.actif === false ? "on" : ""}">${esc(this.t("ne_pas_toucher"))}</button></div>`;
        const p = b.parametres || {};
        if (b.actif !== false && b.action === "hors_gel") {
          corps += `<div class="pas"><span>${esc(this.t("temperature"))}</span><button class="icone-btn" data-a="temp" data-v="-0.5" aria-label="-"><ha-icon icon="mdi:minus"></ha-icon></button>
            <b>${esc(p.temperature ?? 12)} °C</b><button class="icone-btn" data-a="temp" data-v="0.5" aria-label="+"><ha-icon icon="mdi:plus"></ha-icon></button></div>`;
        }
        if (b.actif !== false && (b.action === "preset" || b.action === "option")) {
          const liste = (b.action === "preset" ? etat?.attributes?.preset_modes : etat?.attributes?.options) || [];
          const cle = b.action === "preset" ? "preset" : "option";
          corps += liste.length ? `<div class="segments">${liste.map((x) => `<button data-a="param" data-c="${esc(cle)}" data-v="${esc(x)}" class="${p[cle] === x ? "on" : ""}">${esc(x)}</button>`).join("")}</div>`
            : `<input type="text" maxlength="${cle === "preset" ? 60 : 120}" data-e="parametres.${esc(cle)}" value="${esc(p[cle] || "")}">`;
        }
        if (b.actif !== false && b.action === "valeur") corps += `<label class="champ">${esc(this.t("valeur"))}<input type="number" step="any" data-e="parametres.valeur" data-n="1" value="${esc(p.valeur ?? "")}"></label>`;
      } else {
        const bloc = (cle, titreBloc) => {
          const a = b.perso?.[cle] || {};
          return `<div class="titre-bloc">${esc(titreBloc)}</div><label class="champ">${esc(this.t("service"))}<input type="text" maxlength="120" data-e="perso.${esc(cle)}.action" value="${esc(a.action || "")}" placeholder="switch.turn_off"></label>
            <label class="champ">${esc(this.t("entites_cible"))}<input type="text" maxlength="3000" data-e="perso.${esc(cle)}.entity_id" data-liste="1" value="${esc((a.entity_id || []).join(", "))}"></label>
            <label class="champ">${esc(this.t("donnees"))}<textarea class="code" rows="2" maxlength="4000" data-e="perso.${esc(cle)}.data">${esc(a.data && typeof a.data === "object" && Object.keys(a.data).length ? JSON.stringify(a.data) : (typeof a.data === "string" ? a.data : ""))}</textarea></label>`;
        };
        corps += bloc("depart", this.t("perso_depart")) + bloc("reprise", this.t("perso_reprise"));
      }
      // Au retour : remettre comme avant (et quand) ou laisser tel quel
      const restaurable = b.action === "personnalisee" || (domaine && !NON_RESTAURABLES.has(domaine));
      if (restaurable && b.actif !== false) {
        const r = b.reprise || { mode: "retour" };
        const remettre = r.mode !== "aucune";
        const laisser = { eteindre: "laisser_eteint", fermer: "laisser_ferme", pause: "laisser_pause", hors_gel: "laisser_hg" }[b.action] || "ne_pas_remettre";
        corps += `<div class="titre-bloc">${esc(this.t("au_retour"))}</div><div class="segments">
          <button data-a="remettre" data-v="1" class="${remettre ? "on" : ""}">${esc(this.t("remettre"))}</button>
          <button data-a="remettre" data-v="" class="${remettre ? "" : "on"}">${esc(this.t(laisser))}</button></div>`;
        if (remettre) {
          const modes = [["retour", this.t("a_larrivee")], ["heures_avant", this.t("h_avant", { h: r.heures || 4 })], ["veille", this.t("la_veille")], ["fixe", this.t("date_fixe_court")]];
          corps += `<div class="sous-bloc">${esc(this.t("quand"))}</div><div class="segments">${modes.map(([m, l]) => `<button data-a="rep" data-v="${esc(m)}" class="${r.mode === m ? "on" : ""}">${esc(l)}</button>`).join("")}</div>`;
          if (r.mode === "heures_avant") corps += `<div class="pas"><span>${esc(this.t("heures_avant_arrivee"))}</span><button class="icone-btn" data-a="heures" data-v="-1" aria-label="-"><ha-icon icon="mdi:minus"></ha-icon></button>
            <b>${esc(r.heures || 4)} h</b><button class="icone-btn" data-a="heures" data-v="1" aria-label="+"><ha-icon icon="mdi:plus"></ha-icon></button></div>`;
          if (r.mode === "veille") corps += `<label class="champ court">${esc(this.t("heure"))}<input type="time" data-e="reprise.heure" value="${esc(r.heure || "06:30")}"></label>`;
          if (r.mode === "fixe") {
            const c = versChamps(r.date);
            corps += `<div class="deux"><label class="champ">${esc(this.t("date"))}<input type="date" data-e="reprise.fdate" value="${esc(c.date)}"></label>
              <label class="champ">${esc(this.t("heure"))}<input type="time" data-e="reprise.fheure" value="${esc(c.heure || "08:00")}"></label></div>`;
          }
        }
      }
      // Plus d'options
      const plus = this._ouverts.has("plus");
      corps += `<button class="lien" data-a="repli" data-v="plus">${esc(this.t(plus ? "moins_options" : "plus_options"))}</button>`;
      if (plus) {
        corps += `<div class="deux"><label class="champ">${esc(this.t("categorie"))}<select data-e="categorie">${CATEGORIES.map(([c]) => `<option value="${esc(c)}" ${b.categorie === c ? "selected" : ""}>${esc(this.t(`cat.${c}`))}</option>`).join("")}</select></label>
          <label class="champ">${esc(this.t("pause_apres"))}<input type="number" min="0" max="600" data-e="pause_apres" data-n="1" value="${esc(b.pause_apres || 0)}"></label></div>
          <label class="champ">${esc(this.t("nom_perso"))}<input type="text" maxlength="80" data-e="nom" value="${esc(b.nom || "")}"></label>`;
      }
    }
    const pret = cibleChoisie && (b.action || b.actif === false);
    return `<div class="voile" data-a="fermer_fiche"></div>
      <div class="fiche" role="dialog" aria-modal="true" aria-label="${esc(titre)}"><div class="poignee"></div>
        <div class="entete"><div class="noms"><span class="nom grand">${esc(titre)}</span>${b.cible.type === "entite" && b.cible.entity_id ? `<span class="sous">${esc(b.cible.entity_id)}</span>` : ""}</div>
          <button class="icone-btn" data-a="fermer_fiche" aria-label="${esc(this.t("fermer"))}"><ha-icon icon="mdi:close"></ha-icon></button></div>
        <div class="corps-fiche">${corps}</div>
        <div class="pied-fiche">${!nouveau ? `<button class="btn danger" data-a="retirer"><ha-icon icon="mdi:delete-outline"></ha-icon>${esc(this.t("retirer_liste"))}</button>` : ""}
          ${pret ? `<button class="btn primaire" data-a="sauver">${esc(this.t(nouveau ? "ajouter" : "termine"))}</button>` : ""}</div></div>`;
  }

  // ---- Réglages
  _interrupteur(cheminR, valeur, titre, desc = "") {
    return `<div class="ligne"><div class="noms"><span>${esc(titre)}</span>${desc ? `<span class="sous">${esc(desc)}</span>` : ""}</div>
      <button class="sw ${valeur ? "on" : ""}" data-a="reglage" data-r="${esc(cheminR)}" data-v="${valeur ? "0" : "1"}" role="switch" aria-checked="${valeur ? "true" : "false"}" aria-label="${esc(titre)}" ${this._admin ? "" : "disabled"}><span></span></button></div>`;
  }
  _choix(cheminR, valeur, options, titre) {
    return `<label class="champ">${esc(titre)}<select data-r="${esc(cheminR)}" ${this._admin ? "" : "disabled"}>${options.map(([v, l]) => `<option value="${esc(v)}" ${String(valeur ?? "") === String(v) ? "selected" : ""}>${esc(l)}</option>`).join("")}</select></label>`;
  }
  _segments(cheminR, valeur, options) {
    return `<div class="segments">${options.map(([v, l]) => `<button data-a="reglage_v" data-r="${esc(cheminR)}" data-v="${esc(v)}" class="${String(valeur) === String(v) ? "on" : ""}" ${this._admin ? "" : "disabled"}>${esc(l)}</button>`).join("")}</div>`;
  }
  _etatAlarme(etat) {
    try { return this._hass.formatEntityState({ entity_id: "alarm_control_panel.x", state: etat, attributes: {} }); } catch (e) { return etat; }
  }
  _section(cle, icone, couleur, titre, contenu, ouvertDefaut = false) {
    const ouvert = ouvertDefaut ? !this._ouverts.has(`ferme:${cle}`) : this._ouverts.has(cle);
    return `<section class="carte"><button class="entete repli" data-a="${ouvertDefaut ? "repli_inv" : "repli"}" data-v="${esc(cle)}" aria-expanded="${ouvert}">
        <span class="rond ${esc(couleur)}"><ha-icon icon="${esc(icone)}"></ha-icon></span><h2>${esc(titre)}</h2><ha-icon icon="${ouvert ? "mdi:chevron-up" : "mdi:chevron-down"}"></ha-icon></button>
      ${ouvert ? `<div class="contenu">${contenu}</div>` : ""}</section>`;
  }

  _vue_reglages() {
    const d = this._d;
    const r = d.reglages;
    const e = d.liaisons_etat;
    const ls = e.simulateur, vi = e.volets_intelligents, pa = e.protocole_alarme;
    const alarmeChoisie = r.liaisons.alarme.entity_id || pa.alarme || "";
    const sousLiaison = (nom, icone, couleur, etat, contenu) => `<div class="sous-section"><div class="ligne"><span class="rond ${esc(couleur)}"><ha-icon icon="${esc(icone)}"></ha-icon></span>
      <div class="noms"><span class="nom">${esc(nom)}</span></div>${this._boutonLiaison(etat)}</div>${etat.statut === "pret" ? contenu : ""}</div>`;
    const liaisons = sousLiaison("Lights Simulator", "mdi:home-lightbulb-outline", "jaune", ls,
      this._interrupteur("liaisons.simulateur.actif", r.liaisons.simulateur.actif, this.t("simulateur_desc"))
      + this._choix("liaisons.simulateur.option", r.liaisons.simulateur.option, ls.options.map((o) => [o, o]), this.t("option_simulateur")))
      + `<div class="sous-section"><div class="ligne"><span class="rond rouge"><ha-icon icon="mdi:shield-home-outline"></ha-icon></span>
          <div class="noms"><span class="nom">${esc(this.t("alarme"))}</span><span class="sous">${esc(this.t("alarme_desc"))}</span></div>${pa.statut === "pret" ? "" : this._boutonLiaison(pa)}</div>
        ${e.alarmes.length ? this._interrupteur("liaisons.alarme.actif", r.liaisons.alarme.actif, this.t("actif"))
          + this._choix("liaisons.alarme.entity_id", alarmeChoisie, e.alarmes.map((a) => [a, this._nomEntite(a)]), this.t("alarme_entite"))
          + (pa.alarme && pa.alarme === alarmeChoisie ? `<p class="sous">${esc(this.t("pa_suit"))}</p>` : "")
          + `<div class="deux">${this._choix("liaisons.alarme.mode", r.liaisons.alarme.mode, ["armed_away", "armed_vacation", "armed_home", "armed_night"].map((m) => [m, this._etatAlarme(m)]), this.t("mode_armement"))}
            <label class="champ">${esc(this.t("attente"))}<input type="number" min="0" max="120" data-r="liaisons.alarme.attente" data-n="1" value="${esc(r.liaisons.alarme.attente)}" ${this._admin ? "" : "disabled"}></label></div>`
          : `<p class="sous">${esc(this.t("aucune_alarme"))}</p>`}</div>`
      + sousLiaison("volets_intelligents", "mdi:window-shutter", "bleu", vi,
        this._interrupteur("liaisons.volets_intelligents.actif", r.liaisons.volets_intelligents.actif, this.t("volets_intel_desc"))
        + this._choix("liaisons.volets_intelligents.scenario", r.liaisons.volets_intelligents.scenario, vi.options.map((o) => [o, o]), this.t("scenario"))
        + this._interrupteur("liaisons.volets_intelligents.horaires", r.liaisons.volets_intelligents.horaires, this.t("couper_horaires"), this.t("n_volets", { n: vi.horaires.length })));
    const v = r.volets;
    const garde = `<p class="sous">${esc(this.t("garde_desc"))}</p>${this._interrupteur("volets.garde", v.garde, this.t("garde_actif"))}
      ${this._interrupteur("volets.respecter_utilisateur", v.respecter_utilisateur, this.t("respecter"), this.t("respecter_desc"))}
      ${this._interrupteur("volets.prevenir", v.prevenir, this.t("prevenir"))}`;
    const pr = r.presence || { personnes: [], arrivee: "demander", personne_absente: "revenir" };
    const suivies = new Set(pr.personnes || []);
    const personnes = Object.keys(this._hass.states).filter((x) => x.startsWith("person.")).sort();
    const presence = `<p class="sous">${esc(this.t("presence_desc"))}</p>
      <div class="sous-titre">${esc(this.t("personnes_suivies"))}</div>
      ${personnes.length ? personnes.map((x) => `<label class="case"><input type="checkbox" data-personne="${esc(x)}" ${suivies.has(x) ? "checked" : ""} ${this._admin ? "" : "disabled"}><span>${esc(this._nomEntite(x))}</span></label>`).join("") : `<p class="sous">${esc(this.t("aucune_personne"))}</p>`}
      ${suivies.size ? `<div class="sous-titre">${esc(this.t("arrivee_titre"))}</div>
      ${this._segments("presence.arrivee", pr.arrivee, [["rien", this.t("arrivee_rien")], ["demander", this.t("arrivee_demander")], ["auto", this.t("arrivee_auto")]])}
      <p class="sous">${esc(this.t(`arrivee_${pr.arrivee}_desc`))}</p>
      <div class="sous-titre">${esc(this.t("absente_titre"))}</div>
      ${this._segments("presence.personne_absente", pr.personne_absente, [["revenir", this.t("absente_revenir")], ["attendre", this.t("absente_attendre")]])}
      <p class="sous">${esc(this.t(`absente_${pr.personne_absente}_desc`))}</p>
      <p class="sous note">${esc(this.t("presence_note"))}</p>` : ""}`;
    const retour = `<label class="champ court">${esc(this.t("heure_defaut"))}<input type="time" data-r="retour.heure" value="${esc(r.retour.heure)}" ${this._admin ? "" : "disabled"}></label>
      <p class="sous">${esc(this.t("heure_defaut_desc"))}</p>${this._interrupteur("retour.resume", r.retour.resume, this.t("resume"))}`;
    const cibles = new Set(r.notifications.cibles || []);
    const nomCible = (c) => (c === "persistent_notification" ? "Home Assistant" : this._hass.states[c]?.attributes?.friendly_name || c.replace("notify.", "").replace("mobile_app_", "").replaceAll("_", " "));
    const notifs = d.notifications.map((c) => `<label class="case"><input type="checkbox" data-cible="${esc(c)}" ${cibles.has(c) ? "checked" : ""} ${this._admin ? "" : "disabled"}><span>${esc(nomCible(c))}</span></label>`).join("")
      + this._interrupteur("notifications.retenir", r.notifications.retenir, this.t("retenir"), this.t("retenir_desc"))
      + `<p class="sous">${esc(this.t("condition_conseil"))}</p>`;
    const entites = d.entites.map((x) => {
      const s = this._hass.states[x.entity_id];
      let etat = x.etat ?? "";
      if (s) { try { etat = this._hass.formatEntityState(s); } catch (err) { /* ancien frontend */ } }
      return `<div class="ligne"><div class="noms"><span class="nom">${esc(x.nom)}</span><span class="sous">${esc(x.entity_id)}</span></div><span class="sous">${esc(etat)}</span></div>`;
    }).join("");
    return `${this._admin ? "" : this._bandeaux()}<div class="grille">
      ${this._section("liaisons", "mdi:puzzle-outline", "violet", this.t("sec_liaisons"), liaisons, true)}
      ${this._section("garde", "mdi:window-shutter-alert", "bleu", this.t("garde"), garde, true)}
      ${this._section("presence", "mdi:account-multiple-outline", "bleu", this.t("sec_presence"), presence, true)}
      ${this._section("retour", "mdi:home-import-outline", "vert", this.t("sec_retour"), retour)}
      ${this._section("notifs", "mdi:bell-outline", "orange", this.t("notifications"), notifs)}
      ${this._section("entites", "mdi:format-list-bulleted", "gris", this.t("onglet_entites"), entites)}
      <section class="carte"><p class="sous">${esc(this.t("barre"))}</p></section></div>`;
  }

  // ------------------------------------------------------------------ événements

  _element(id) { return this._d.elements.find((e) => e.id === id) || (this._d.propositions || []).find((e) => e.id === id); }

  async _clic(e) {
    const b = e.target.closest("[data-a]");
    if (!b || b.tagName === "SELECT") return;
    const a = b.dataset.a;
    const id = b.dataset.id;
    const f = this._fiche;
    switch (a) {
      case "onglet": this._onglet = b.dataset.v; this._fiche = null; this._dessiner(); return;
      case "repli": { const v = b.dataset.v; this._ouverts.has(v) ? this._ouverts.delete(v) : this._ouverts.add(v); this._dessiner(); return; }
      case "repli_inv": { const v = `ferme:${b.dataset.v}`; this._ouverts.has(v) ? this._ouverts.delete(v) : this._ouverts.add(v); this._dessiner(); return; }
      case "groupe": {
        const c = b.dataset.v;
        const v = Number(b.dataset.n) <= 6 ? `ferme:${c}` : `ouvert:${c}`;
        this._ouverts.has(v) ? this._ouverts.delete(v) : this._ouverts.add(v);
        this._dessiner();
        return;
      }
      case "voir_props": this._voirProps = !this._voirProps; this._dessiner(); return;
      case "analyser": await this._envoyer("analyser", {}, (r) => this.t("analyse_faite", { n: r.n })); this._voirProps = true; this._dessiner(); return;
      case "ajouter": await this._envoyer("ajouter", { elements: [this._element(id)] }, this.t("ajoutes", { n: 1 })); return;
      case "tout_ajouter": await this._envoyer("ajouter", { elements: this._d.propositions.filter((p) => !p.verifier) }, (r) => this.t("ajoutes", { n: r.ajoutes })); return;
      case "ignorer": await this._envoyer("ignorer", { entites: [id] }); return;
      case "retablir": await this._envoyer("retablir", { entites: [id] }); return;
      case "categorie": await this._envoyer("categorie", { categorie: b.dataset.v, actif: b.dataset.actif === "1" }); return;
      case "masquer_encart": await this._envoyer("reglages", { reglages: { encart_liaisons: false } }); return;
      case "vider": await this._envoyer("vider", {}); return;
      case "reglage_v": await this._envoyer("reglages", { reglages: chemin(b.dataset.r, b.dataset.v) }, this.t("enregistre")); return;
      case "reglage": await this._envoyer("reglages", { reglages: chemin(b.dataset.r, b.dataset.v === "1") }, this.t("enregistre")); return;
      case "fiche": this._fiche = copie(this._element(id)); this._ouverts.delete("plus"); this._dessiner(); return;
      case "nouveau": this._fiche = this._nouveau(); this._recherche = ""; this._ouverts.delete("plus"); this._dessiner(); this._focusRecherche = true; this._dessiner(); return;
      case "fermer_fiche": this._fiche = null; this._dessiner(); return;
      default: break;
    }
    if (!f) return;
    if (a === "cible") {
      if (b.dataset.v === "perso") { f.action = "personnalisee"; f.cible = { type: "entite" }; f.perso = f.perso || { depart: {}, reprise: null }; f.reprise = { mode: "aucune" }; }
      else { f.action = ""; f.cible = { type: b.dataset.v }; delete f.perso; }
      this._dessiner();
      if (b.dataset.v === "entite") { this._focusRecherche = true; this._dessiner(); }
    } else if (a === "choisir") this._choisirEntite(id);
    else if (a === "act") {
      if (!b.dataset.v) f.actif = false;
      else { f.actif = true; f.action = b.dataset.v; if (f.action === "hors_gel" && f.parametres?.temperature == null) f.parametres = { ...(f.parametres || {}), temperature: 12 }; }
      this._dessiner();
    } else if (a === "temp") {
      const t = Math.round(((f.parametres?.temperature ?? 12) + Number(b.dataset.v)) * 2) / 2;
      f.parametres = { ...(f.parametres || {}), temperature: Math.min(30, Math.max(5, t)) };
      this._dessiner();
    } else if (a === "param") { f.parametres = { ...(f.parametres || {}), [b.dataset.c]: b.dataset.v }; this._dessiner(); }
    else if (a === "remettre") {
      if (!b.dataset.v) f.reprise = { mode: "aucune" };
      else if (f.reprise?.mode === "aucune" || !f.reprise) f.reprise = { mode: "retour" };
      this._dessiner();
    } else if (a === "rep") {
      const m = b.dataset.v;
      f.reprise = { mode: m };
      if (m === "heures_avant") f.reprise.heures = 4;
      if (m === "veille") f.reprise.heure = "06:30";
      if (m === "fixe") f.reprise.date = depuisChamps(versChamps(new Date(Date.now() + 86400000).toISOString()).date, "08:00");
      this._dessiner();
    } else if (a === "heures") {
      f.reprise.heures = Math.min(240, Math.max(1, (f.reprise.heures || 4) + Number(b.dataset.v)));
      this._dessiner();
    } else if (a === "sauver") await this._sauverFiche();
    else if (a === "retirer") {
      const r = await this._envoyer("supprimer", { element_id: f.id, ignorer: true }, f.cible.type === "entite" ? this.t("retire") : null);
      if (r) { this._fiche = null; this._dessiner(); }
    }
  }

  _choisirEntite(entityId) {
    const f = this._fiche;
    const domaine = entityId.split(".")[0];
    f.cible = { type: "entite", entity_id: entityId };
    f.action = (this._d.actions_domaine[domaine] || [""])[0];
    const parDomaine = { light: "lumieres", media_player: "medias", climate: "chauffage", water_heater: "eau_chaude", cover: "volets", automation: "automatisations" };
    f.categorie = parDomaine[domaine] || (domaine === "switch" ? "prises" : "autres");
    f.reprise = ["lumieres", "medias", "volets"].includes(f.categorie) ? { mode: "aucune" } : { mode: "retour" };
    if (f.action === "hors_gel") f.parametres = { temperature: 12 };
    this._recherche = "";
    this._dessiner();
  }

  async _sauverFiche() {
    const b = copie(this._fiche);
    if (b.actif === false && !b.action) b.action = (this._d.actions_domaine[this._domaineFiche()] || ["eteindre"])[0];
    if (b.action === "personnalisee") {
      b.cible = b.cible?.entity_id ? b.cible : { type: "entite", entity_id: (b.perso?.depart?.entity_id || [])[0] || "script.protocole_absent" };
      for (const cle of ["depart", "reprise"]) {
        const a = b.perso?.[cle];
        if (!a || !a.action) { if (b.perso) b.perso[cle] = cle === "depart" ? a : null; continue; }
        a.entity_id = Array.isArray(a.entity_id) ? a.entity_id : String(a.entity_id || "").split(",").map((x) => x.trim()).filter(Boolean);
        if (typeof a.data === "string") {
          try { a.data = a.data.trim() ? JSON.parse(a.data) : {}; } catch (err) { this._annoncer(this.t("err.json"), true); return; }
        }
      }
    }
    const r = await this._envoyer("element", { element: b }, this.t("enregistre"));
    if (r) { this._fiche = null; this._dessiner(); }
  }

  _saisie(e) {
    if (e.target.dataset.r === "recherche") {
      this._recherche = e.target.value;
      clearTimeout(this._minuterieRecherche);
      this._minuterieRecherche = setTimeout(() => { this._focusRecherche = true; this._dessiner(); }, 250);
    }
  }

  async _changement(e) {
    const t = e.target;
    if (t.dataset.e && this._fiche) {
      const cles = t.dataset.e.split(".");
      let o = this._fiche;
      cles.slice(0, -1).forEach((c) => { o[c] = o[c] ?? {}; o = o[c]; });
      let v = t.value;
      if (t.dataset.n) v = v === "" ? undefined : Number(v);
      if (t.dataset.liste) v = v.split(",").map((x) => x.trim()).filter(Boolean);
      const der = cles[cles.length - 1];
      if (der === "fdate" || der === "fheure") {
        const c = versChamps(this._fiche.reprise.date);
        c[der === "fdate" ? "date" : "heure"] = v;
        this._fiche.reprise.date = depuisChamps(c.date, c.heure || "08:00");
      } else if (v === undefined) delete o[der]; else o[der] = v;
      if (t.dataset.e.startsWith("cible.")) this._dessiner();
      return;
    }
    if (t.dataset.r && t.dataset.r !== "recherche") {
      let v = t.value;
      if (t.dataset.n) v = Number(v);
      await this._envoyer("reglages", { reglages: chemin(t.dataset.r, v) }, this.t("enregistre"));
      return;
    }
    if (t.dataset.personne) {
      const personnes = [...this.shadowRoot.querySelectorAll("[data-personne]")].filter((c) => c.checked).map((c) => c.dataset.personne);
      await this._envoyer("reglages", { reglages: { presence: { personnes } } }, this.t("enregistre"));
      return;
    }
    if (t.dataset.cible) {
      const cibles = [...this.shadowRoot.querySelectorAll("[data-cible]")].filter((c) => c.checked).map((c) => c.dataset.cible);
      await this._envoyer("reglages", { reglages: { notifications: { cibles } } }, this.t("enregistre"));
    }
  }
}

const STYLE = `
  :host { display: block; min-height: 100vh; ${THEME} background: var(--pa-fond); color: var(--pa-texte);
    font-family: var(--ha-font-family-body, Roboto, system-ui, sans-serif); }
  * { box-sizing: border-box; }
  ha-icon { --mdc-icon-size: 20px; }
  header { background: var(--app-header-background-color, var(--pa-bleu)); color: var(--app-header-text-color, #fff); padding: 6px 16px 0; position: sticky; top: 0; z-index: 3; }
  .ligne-titre { display: flex; align-items: center; gap: 10px; min-height: 52px; max-width: 1040px; margin: 0 auto; }
  .logo { width: 34px; height: 34px; border-radius: 10px; background: rgba(255,255,255,.18); display: flex; align-items: center; justify-content: center; }
  h1 { margin: 0; font-size: 20px; font-weight: 500; flex: 1; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .pastille { display: inline-flex; align-items: center; gap: 6px; background: rgba(255,255,255,.18); border-radius: 999px; padding: 6px 12px; font-size: 13px; font-weight: 500; white-space: nowrap; }
  .pastille .point { width: 8px; height: 8px; border-radius: 50%; background: currentColor; }
  .pastille.rouge { background: #fff; color: var(--pa-rouge); } .pastille.orange { background: #fff; color: #b26a00; }
  nav { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); max-width: 560px; margin: 2px auto 0; }
  .onglet { border: 0; background: none; padding: 8px 4px 10px; font: inherit; font-size: 13px; font-weight: 500; color: inherit; opacity: .75; border-bottom: 3px solid transparent;
    cursor: pointer; display: flex; flex-direction: column; align-items: center; gap: 2px; position: relative; }
  .onglet.on { opacity: 1; border-bottom-color: currentColor; }
  .badge { position: absolute; top: 4px; left: calc(50% + 8px); min-width: 18px; padding: 0 5px; border-radius: 9px; background: var(--pa-rouge); color: #fff; font-size: 11px; font-weight: 700; line-height: 18px; text-align: center; }
  main { max-width: 1040px; margin: 0 auto; padding: 16px; display: flex; flex-direction: column; gap: 12px; padding-bottom: 40px; }
  .grille { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 360px), 1fr)); gap: 12px; align-items: start; }
  .pile { display: flex; flex-direction: column; gap: 12px; }
  .carte { background: var(--pa-carte); border-radius: var(--ha-card-border-radius, 16px); border: var(--ha-card-border-width, 1px) solid var(--ha-card-border-color, var(--pa-trait));
    box-shadow: var(--ha-card-box-shadow, none); padding: 16px; display: flex; flex-direction: column; gap: 10px; }
  .carte.principale { padding: 18px; }
  .carte.annonce { border: 1px solid color-mix(in srgb, var(--pa-bleu) 40%, transparent); }
  .carte.vide { align-items: center; text-align: center; padding: 28px 16px; color: var(--pa-gris); }
  h2 { margin: 0; font-size: 16px; font-weight: 500; flex: 1; text-align: left; }
  .entete { display: flex; align-items: center; gap: 10px; width: 100%; }
  .entete.repli, .titre-groupe { border: 0; background: none; padding: 0; color: inherit; font: inherit; cursor: pointer; text-align: left; }
  .titre-groupe { display: flex; align-items: center; gap: 10px; flex: 1; min-width: 0; }
  .rond { width: 36px; height: 36px; border-radius: 50%; flex: none; display: inline-flex; align-items: center; justify-content: center; }
  .rond.grand { width: 64px; height: 64px; } .rond.grand ha-icon { --mdc-icon-size: 32px; }
  .rond.jaune { background: color-mix(in srgb, #f4b400 22%, transparent); color: #b88600; } .rond.gris { background: var(--pa-doux); color: var(--pa-gris); }
  .rond.bleu { background: var(--pa-teinte-bleu); color: var(--pa-bleu); } .rond.orange { background: var(--pa-teinte-orange); color: var(--pa-orange); }
  .rond.violet { background: color-mix(in srgb, #8e44ad 18%, transparent); color: #9b59b6; } .rond.rouge { background: var(--pa-teinte-rouge); color: var(--pa-rouge); }
  .rond.vert { background: var(--pa-teinte-vert); color: var(--pa-vert); }
  .noms { flex: 1; display: flex; flex-direction: column; gap: 2px; min-width: 0; text-align: left; }
  .nom { font-size: 15px; font-weight: 500; overflow-wrap: anywhere; } .nom.grand { font-size: 18px; }
  .sous { color: var(--pa-gris); font-size: 13px; margin: 0; overflow-wrap: anywhere; } .sous.alerte { color: var(--pa-rouge); }
  .nb { font-size: 12px; font-weight: 500; background: var(--pa-doux); border-radius: 999px; padding: 1px 9px; color: var(--pa-gris); }
  .bandeau { display: flex; gap: 8px; align-items: flex-start; padding: 10px 14px; border-radius: 12px; background: var(--pa-teinte-bleu); color: var(--pa-texte); font-size: 14px; }
  .bandeau.orange { background: var(--pa-teinte-orange); }
  .ligne { display: flex; align-items: center; gap: 10px; padding: 8px 0; border-top: 1px solid var(--pa-trait); }
  .carte > .ligne:first-of-type, .liste .ligne:first-child, .contenu > .ligne:first-child { border-top: 0; }
  .ligne.element { cursor: pointer; padding: 10px 6px; margin: 0 -6px; border-radius: 10px; }
  .ligne.element:hover { background: var(--pa-doux); }
  .ligne.element.eteint { opacity: .6; }
  .ic-el { color: var(--pa-gris); flex: none; }
  .chips { display: grid; grid-template-columns: 150px 190px; gap: 6px; flex: none; }
  .chip { display: inline-flex; align-items: center; gap: 4px; font-size: 12px; padding: 3px 9px 3px 7px; border-radius: 999px; background: var(--pa-doux); color: var(--pa-texte);
    white-space: nowrap; overflow: hidden; text-overflow: ellipsis; justify-self: start; max-width: 100%; box-sizing: border-box; }
  .chip ha-icon { --mdc-icon-size: 14px; color: var(--pa-gris); flex: none; }
  .chip.orange { background: var(--pa-teinte-orange); } .chip.vert { background: var(--pa-teinte-vert); } .chip.vide { background: none; color: var(--pa-gris); }
  .entete-col { padding-top: 0; padding-bottom: 2px; border: none; min-height: 0; }
  .entete-col .chips span { display: inline-flex; align-items: center; gap: 4px; font-size: 11px; font-weight: 600; letter-spacing: .05em; text-transform: uppercase; color: var(--pa-gris); padding-left: 7px; }
  .entete-col .chips ha-icon { --mdc-icon-size: 14px; }
  .tag { font-size: 11px; font-weight: 600; border-radius: 999px; padding: 2px 8px; background: var(--pa-doux); white-space: nowrap; }
  .tag.orange { background: var(--pa-teinte-orange); } .tag.rouge { background: var(--pa-teinte-rouge); color: var(--pa-rouge); }
  .pret { display: inline-flex; align-items: center; gap: 4px; color: var(--pa-vert); font-size: 13px; font-weight: 500; white-space: nowrap; } .pret ha-icon { --mdc-icon-size: 18px; }
  .ligne-j { display: flex; gap: 10px; align-items: flex-start; padding: 6px 0; font-size: 14px; } .ligne-j ha-icon { color: var(--pa-gris); margin-top: 2px; }
  .sous-section { display: flex; flex-direction: column; gap: 6px; padding: 8px 0; border-top: 1px solid var(--pa-trait); } .sous-section:first-child { border-top: 0; }
  .case { display: flex; align-items: center; gap: 10px; min-height: 40px; font-size: 15px; } .case input { width: 20px; height: 20px; min-height: 0; accent-color: var(--pa-bleu); }
  .btn-mini { display: inline-flex; align-items: center; min-height: 34px; padding: 0 14px; border-radius: 17px; border: 1px solid var(--pa-trait); background: var(--pa-carte); color: var(--pa-bleu);
    text-decoration: none; font: inherit; font-size: 13px; font-weight: 500; white-space: nowrap; cursor: pointer; }
  .icone-btn { width: 40px; height: 40px; border: 0; background: transparent; color: inherit; display: inline-flex; align-items: center; justify-content: center; border-radius: 20px; cursor: pointer; flex: none; }
  .icone-btn:hover { background: var(--pa-doux); }
  .lien { border: 0; background: transparent; color: var(--pa-bleu); font: inherit; font-size: 14px; font-weight: 500; cursor: pointer; padding: 6px 0; text-align: left; }
  .lien.danger { color: var(--pa-rouge); }
  .sw { width: 50px; height: 44px; border: 0; background: transparent; padding: 0; display: flex; align-items: center; justify-content: center; cursor: pointer; flex: none; }
  .sw span { width: 44px; height: 26px; border-radius: 13px; background: color-mix(in srgb, var(--pa-texte) 25%, transparent); position: relative; display: block; }
  .sw span::after { content: ""; position: absolute; top: 3px; left: 3px; width: 20px; height: 20px; border-radius: 50%; background: #fff; transition: left .15s; box-shadow: 0 1px 2px rgba(0,0,0,.25); }
  .sw.on span { background: var(--pa-bleu); } .sw.on span::after { left: 21px; } .sw:disabled { cursor: default; opacity: .6; }
  .btn { min-height: 48px; padding: 0 18px; border-radius: 14px; border: 1px solid var(--pa-trait); background: var(--pa-carte); color: var(--pa-texte); font: inherit;
    font-size: 15px; font-weight: 500; display: inline-flex; align-items: center; justify-content: center; gap: 8px; cursor: pointer; }
  .btn.primaire { background: var(--pa-bleu); border-color: var(--pa-bleu); color: #fff; }
  .btn.danger { color: var(--pa-rouge); border-color: color-mix(in srgb, var(--pa-rouge) 40%, transparent); background: transparent; }
  .btn.pointille { border: 1.5px dashed color-mix(in srgb, var(--pa-bleu) 50%, transparent); background: transparent; color: var(--pa-bleu); min-height: 52px; }
  .champ { display: flex; flex-direction: column; gap: 6px; font-size: 13px; font-weight: 500; color: var(--pa-gris); } .champ.court { max-width: 220px; }
  input[type=text], input[type=number], input[type=search], input[type=time], input[type=date], select, textarea { min-height: 46px; border: 1px solid var(--pa-trait); border-radius: 12px;
    padding: 0 12px; font: inherit; font-size: 16px; background: var(--pa-carte); color: var(--pa-texte); width: 100%; }
  textarea { padding: 10px 12px; resize: vertical; } textarea.code { font-family: ui-monospace, Menlo, Consolas, monospace; font-size: 13px; }
  .deux { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 10px; }
  .titre-bloc { font-size: 12px; font-weight: 600; letter-spacing: .06em; text-transform: uppercase; color: var(--pa-gris); margin-top: 6px; }
  .sous-titre { font-size: 14px; font-weight: 500; margin-top: 16px; margin-bottom: 2px; }
  .note { border-left: 3px solid var(--pa-trait); padding-left: 10px; margin-top: 14px; }
  .sous-bloc { font-size: 13px; color: var(--pa-gris); margin-top: -2px; }
  .segments { display: flex; flex-wrap: wrap; gap: 8px; }
  .segments button { min-height: 42px; padding: 0 14px; border-radius: 12px; border: 1px solid var(--pa-trait); background: var(--pa-carte); color: var(--pa-texte);
    font: inherit; font-size: 14px; font-weight: 500; cursor: pointer; display: inline-flex; align-items: center; gap: 6px; }
  .segments button.on { border: 2px solid var(--pa-bleu); background: var(--pa-teinte-bleu); color: var(--pa-bleu); padding: 0 13px; }
  .pas { display: flex; align-items: center; gap: 6px; font-size: 14px; color: var(--pa-gris); }
  .pas span { flex: 1; } .pas b { min-width: 64px; text-align: center; font-size: 18px; font-weight: 500; color: var(--pa-texte); }
  .pas .icone-btn { border: 1px solid var(--pa-trait); }
  .resultats { display: flex; flex-direction: column; border: 1px solid var(--pa-trait); border-radius: 12px; max-height: 300px; overflow-y: auto; }
  .resultat { display: flex; align-items: center; gap: 10px; padding: 8px 12px; border: 0; border-bottom: 1px solid var(--pa-trait); background: transparent; color: inherit; font: inherit; text-align: left; cursor: pointer; min-height: 52px; }
  .resultat:hover { background: var(--pa-doux); }
  .voile { position: fixed; inset: 0; background: rgba(0,0,0,.45); z-index: 10; }
  .fiche { position: fixed; z-index: 11; left: 50%; bottom: 0; transform: translateX(-50%); width: min(560px, 100%); max-height: 88vh; display: flex; flex-direction: column;
    background: var(--pa-carte); color: var(--pa-texte); border-radius: 20px 20px 0 0; box-shadow: 0 -8px 30px rgba(0,0,0,.25); animation: monte .2s ease-out; }
  @keyframes monte { from { transform: translate(-50%, 30px); opacity: .4; } to { transform: translate(-50%, 0); opacity: 1; } }
  .poignee { width: 40px; height: 4px; border-radius: 2px; background: var(--pa-trait); margin: 10px auto 0; }
  .fiche > .entete { padding: 8px 12px 6px 18px; }
  .corps-fiche { padding: 0 18px 12px; overflow-y: auto; display: flex; flex-direction: column; gap: 10px; }
  .pied-fiche { display: flex; gap: 10px; padding: 12px 18px calc(12px + env(safe-area-inset-bottom)); border-top: 1px solid var(--pa-trait); }
  .pied-fiche .btn { flex: 1; }
  .toast { position: fixed; left: 50%; bottom: 24px; transform: translateX(-50%); z-index: 20; background: var(--pa-texte); color: var(--pa-carte); padding: 10px 18px; border-radius: 12px;
    font-size: 14px; box-shadow: 0 4px 16px rgba(0,0,0,.25); max-width: calc(100% - 32px); }
  .toast.erreur { background: var(--pa-rouge); color: #fff; }
  .pied-version { text-align: center; font-size: 12px; color: var(--pa-gris); margin: 4px 0 0; }
  @media (min-width: 700px) { .fiche { bottom: 50%; transform: translate(-50%, 50%); border-radius: 20px; } @keyframes monte { from { opacity: 0; } to { opacity: 1; } } }
  @media (max-width: 520px) { main { padding: 12px; } .deux { grid-template-columns: 1fr; }
    .ligne.element { flex-wrap: wrap; } .ligne.element .chips { grid-template-columns: 1fr 1fr; width: 100%; padding-left: 34px; box-sizing: border-box; }
    .entete-col { display: none; } }
`;

customElements.define("protocole-absent-panel", ProtocoleAbsentPanel);
