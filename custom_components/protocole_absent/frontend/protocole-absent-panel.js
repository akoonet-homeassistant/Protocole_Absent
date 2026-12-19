// Protocole Absent — panneau latéral : départ, à couper, à relancer, liaisons, réglages, entités.

const VERSION_URL = new URL(import.meta.url).search;
const { CATEGORIES, esc, traduire, formatDate, texteErreur, versChamps, depuisChamps } = await import(`./i18n.js${VERSION_URL}`);
await import(`./protocole-absent-depart.js${VERSION_URL}`);

const DOMAINE = "protocole_absent";
const ONGLETS = ["depart", "couper", "relancer", "liaisons", "reglages", "entites"];
const ANTICIPEES = ["heures_avant", "veille", "fixe"];
const NON_RESTAURABLES = new Set(["script", "scene"]);
const ICONES_DOMAINE = {
  light: "mdi:lightbulb", switch: "mdi:toggle-switch", input_boolean: "mdi:toggle-switch-outline", fan: "mdi:fan",
  humidifier: "mdi:air-humidifier", siren: "mdi:bullhorn", media_player: "mdi:cast", automation: "mdi:robot",
  climate: "mdi:thermostat", water_heater: "mdi:water-boiler", cover: "mdi:window-shutter", select: "mdi:format-list-bulleted",
  input_select: "mdi:format-list-bulleted", number: "mdi:numeric", input_number: "mdi:numeric", script: "mdi:script-text", scene: "mdi:palette",
};
const STATUT_PASTILLE = { inactif: "", programme: "orange", absent: "rouge", reveil: "rouge" };
const J_ICONES = {
  depart: "mdi:airplane-takeoff", retour: "mdi:home-import-outline", reprise: "mdi:restart", erreur: "mdi:alert-circle-outline",
  volet_referme: "mdi:window-shutter-alert", prolonge: "mdi:calendar-edit", alarme: "mdi:alarm-light", message: "mdi:email-outline",
  programme: "mdi:calendar-clock", annule: "mdi:calendar-remove",
};

function copie(o) { return JSON.parse(JSON.stringify(o)); }
function chemin(cheminTexte, valeur) {
  const cles = cheminTexte.split(".");
  const racine = {};
  let o = racine;
  cles.forEach((c, i) => { o[c] = i === cles.length - 1 ? valeur : {}; o = o[c]; });
  return racine;
}

class ProtocoleAbsentPanel extends HTMLElement {
  constructor() {
    super();
    this.attachShadow({ mode: "open" });
    this._onglet = "depart";
    this._vue = "liste";
    this._brouillon = null;
    this._recherche = "";
    this._ouverts = new Set();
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
    // Rechargement quand l'intégration change d'état (départ, reprise, retour…), sans attendre la minuterie
    const cle = ["sensor.protocole_absent_statut", "sensor.protocole_absent_elements_coupes", "sensor.protocole_absent_messages_retenus"]
      .map((e) => hass.states[e]?.last_updated || "").join("|");
    if (premier) { this._cle = cle; this._charger(); }
    else if (cle !== this._cle) { this._cle = cle; if (this._vue === "liste") this._charger(true); }
  }
  set narrow(v) { this._narrow = v; }
  set panel(v) { this._panel = v; }

  connectedCallback() {
    if (!this._ecoute) {
      this.shadowRoot.addEventListener("click", (e) => this._clic(e));
      this.shadowRoot.addEventListener("change", (e) => this._changement(e));
      this.shadowRoot.addEventListener("input", (e) => this._saisie(e));
      this.shadowRoot.addEventListener("pa-maj", () => this._charger(true));
      this.shadowRoot.addEventListener("pa-preparer", () => {
        this._onglet = "couper";
        this._dessiner();
        if (this._admin && !(this._d?.propositions || []).length) this._envoyer("analyser", {});
      });
      this._ecoute = true;
    }
    this._minuterie = setInterval(() => { if (!document.hidden && this._vue === "liste") this._charger(true); }, 60000);
    this._dessiner();
  }
  disconnectedCallback() { clearInterval(this._minuterie); clearTimeout(this._minuterieMessage); }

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
    this._minuterieMessage = setTimeout(() => { this._message = null; this._dessiner(); }, erreur ? 7000 : 3000);
  }

  async _envoyer(type, extra, messageOk) {
    try {
      const r = await this._ws(type, extra);
      await this._charger(true);
      if (messageOk) this._annoncer(typeof messageOk === "function" ? messageOk(r) : messageOk);
      return r;
    } catch (err) {
      this._annoncer(texteErreur(this._hass, err), true);
      return null;
    }
  }

  // ------------------------------------------------------------------ libellés

  _nomEntite(id) { return this._hass?.states?.[id]?.attributes?.friendly_name || id; }
  _texteAction(el) {
    const p = el.parametres || {};
    let t = this.t(`act.${el.action}`);
    if (el.action === "hors_gel") t += ` ${p.temperature ?? 12} °C`;
    if (el.action === "preset") t += ` : ${p.preset}`;
    if (el.action === "option") t += ` : ${p.option}`;
    if (el.action === "valeur") t += ` : ${p.valeur}`;
    return t;
  }
  _texteReprise(el) {
    const r = el.reprise || { mode: "retour" };
    if (r.mode === "heures_avant") return this.t("rep.heures_avant", { h: r.heures || 4 });
    if (r.mode === "veille") return this.t("rep.veille", { h: r.heure || "06:30" });
    if (r.mode === "fixe") return this.t("rep.fixe", { d: formatDate(this._hass, r.date) });
    return this.t(`rep.${r.mode}`);
  }
  _icone(el) {
    const cat = CATEGORIES.find(([c]) => c === el.categorie);
    return ICONES_DOMAINE[el.domaine] || (cat ? cat[1] : "mdi:shape-outline");
  }
  _couleur(categorie) { return (CATEGORIES.find(([c]) => c === categorie) || [])[2] || "gris"; }
  _restaurable(el) {
    if (el.action === "personnalisee") return !!el.perso?.reprise;
    return !NON_RESTAURABLES.has(el.domaine);
  }

  // ------------------------------------------------------------------ rendu

  _dessiner() {
    if (!this._hass) return;
    if (!this._d) {
      this.shadowRoot.innerHTML = `<style>${STYLE}</style><main><div class="carte">${esc(this._erreur ? this.t("erreur_affichage") + " " + this._erreur : this.t("chargement"))}</div></main>`;
      return;
    }
    try {
      const d = this._d;
      const s = d.session;
      const pastille = `<span class="pastille ${esc(STATUT_PASTILLE[s.statut] || "")}"><span class="point"></span>${esc(this.t(`st_${s.statut}`))}</span>`;
      const nProps = (d.propositions || []).length;
      const onglets = ONGLETS.map((o) => `<button class="onglet ${this._onglet === o ? "on" : ""}" data-a="onglet" data-v="${esc(o)}">${esc(this.t(`onglet_${o}`))}${o === "couper" && nProps ? `<span class="badge">${nProps}</span>` : ""}</button>`).join("");
      const message = this._message ? `<div class="message ${this._message.erreur ? "erreur" : ""}">${esc(this._message.texte)}</div>` : "";
      const contenu = this._vue === "editeur" ? this._vueEditeur() : this[`_vue_${this._onglet}`]();
      this.shadowRoot.innerHTML = `<style>${STYLE}</style>
        <header><div class="ligne-titre">${this._narrow ? `<ha-menu-button></ha-menu-button>` : ""}<ha-icon class="logo" icon="mdi:bag-suitcase"></ha-icon><h1>${esc(this.t("titre"))}</h1>${pastille}</div>
        <nav>${onglets}</nav></header>${message}<main>${contenu}
        <p class="pied-version">${esc(this.t("version", { v: d.version }))}</p></main>`;
      const menu = this.shadowRoot.querySelector("ha-menu-button");
      if (menu) { menu.hass = this._hass; menu.narrow = this._narrow; }
      const place = this.shadowRoot.querySelector("#depart");
      if (place) {
        if (!this._depart) {
          this._depart = document.createElement("protocole-absent-depart");
          this._depart.hass = this._hass;
        }
        this._depart.donnees = d;
        place.replaceChildren(this._depart);
      }
    } catch (err) {
      this.shadowRoot.innerHTML = `<style>${STYLE}</style><main><div class="carte">${esc(this.t("erreur_affichage"))}<pre>${esc(err.stack || err)}</pre></div></main>`;
    }
  }

  _bandeauAbsent() {
    return ["absent", "reveil"].includes(this._d.session.statut) ? `<div class="bandeau orange">${esc(this.t("bandeau_absent"))}</div>` : "";
  }

  _lectureSeule() { return this._admin ? "" : `<div class="bandeau">${esc(this.t("lecture_seule"))}</div>`; }

  // ---- Départ
  _vue_depart() {
    const d = this._d;
    const sejour = d.sejours?.[0];
    const journal = (d.journal || []).slice(0, 30);
    return `<div class="grille">
      <section class="carte"><h2>${esc(this.t("partir_titre"))}</h2><div id="depart"></div></section>
      <div class="pile">${this._encartLiaisons()}
        ${sejour ? `<section class="carte"><h2>${esc(this.t("dernier_sejour"))}</h2>
          <p class="sous">${esc(this.t("sejour_resume", { d: formatDate(this._hass, sejour.debut, false), f: formatDate(this._hass, sejour.fin, false), j: sejour.jours, n: sejour.coupes }))}
          · ${esc(this.t(`r.${sejour.raison}`))}</p>
          ${sejour.reprises?.length ? `<p class="sous">${esc(this.t("reprises_faites", { l: sejour.reprises.join(", ") }))}</p>` : ""}
          ${sejour.volets_refermes?.length ? `<p class="sous">${esc(this.t("volets_refermes", { n: sejour.volets_refermes.length }))}</p>` : ""}
          ${sejour.alarme?.length ? `<p class="sous alerte">${esc(this.t("alarme_declenchee", { n: sejour.alarme.length }))}</p>` : ""}
          ${sejour.erreurs?.length ? `<p class="sous alerte">${esc(this.t("erreurs", { n: sejour.erreurs.length }))} : ${esc(sejour.erreurs.map((e) => e.element).join(", "))}</p>` : ""}
        </section>` : ""}
        <section class="carte"><h2>${esc(this.t("journal"))}</h2>
          ${journal.length ? journal.map((j) => `<div class="ligne-j"><ha-icon icon="${esc(J_ICONES[j.type] || "mdi:information-outline")}"></ha-icon>
            <div class="noms"><span>${esc(this.t(`j.${j.type}`))}${j.detail ? " · " + esc(j.type === "retour" ? this.t(`r.${j.detail}`) : j.detail) : ""}</span>
            <span class="sous">${esc(formatDate(this._hass, j.quand))}${j.retour ? " → " + esc(formatDate(this._hass, j.retour)) : ""}</span></div></div>`).join("")
            : `<p class="sous">${esc(this.t("aucun_journal"))}</p>`}
          ${this._admin && journal.length ? `<div><button class="lien danger" data-a="vider">${esc(this.t("vider_journal"))}</button></div>` : ""}
        </section>
      </div></div>`;
  }

  _boutonLiaison(etat, mini = true) {
    const classe = mini ? "btn-mini" : "btn contour";
    if (etat.statut === "absent") return `<a class="${classe}" href="${esc(etat.lien_hacs)}" target="_blank" rel="noreferrer">${esc(this.t(mini ? "installer" : "installer_hacs"))}</a>`;
    if (etat.statut === "non_configure") return `<a class="${classe}" href="${esc(etat.lien_config)}" target="_blank" rel="noreferrer"><ha-icon icon="mdi:cog-outline"></ha-icon>&nbsp;${esc(this.t("configurer"))}</a>`;
    return `<span class="pret"><ha-icon icon="mdi:check"></ha-icon>${esc(this.t("pret"))}</span>`;
  }

  _encartLiaisons() {
    const d = this._d;
    if (!this._admin || !d.reglages.encart_liaisons) return "";
    const e = d.liaisons_etat;
    const liste = [
      ["Lights Simulator", "ls_court", "mdi:home-lightbulb", "jaune", e.simulateur],
      ["Protocole Alarme", "pa_court", "mdi:shield-home", "orange", e.protocole_alarme],
      ["volets_intelligents", "vi_court", "mdi:window-shutter", "bleu", e.volets_intelligents],
    ];
    if (liste.every(([, , , , x]) => x.statut === "pret")) return "";
    return `<section class="carte"><div class="entete-vue"><h2>${esc(this.t("aller_plus_loin"))}</h2>
        <button class="icone-btn" data-a="masquer_encart" aria-label="${esc(this.t("masquer"))}" title="${esc(this.t("masquer"))}"><ha-icon icon="mdi:close"></ha-icon></button></div>
      <p class="sous">${esc(this.t("aller_plus_loin_desc"))}</p>
      ${liste.map(([nom, desc, icone, couleur, etat]) => `<div class="ligne-el"><span class="ic ${esc(couleur)}"><ha-icon icon="${esc(icone)}"></ha-icon></span>
        <div class="noms"><span class="nom">${esc(nom)}</span><span class="sous">${esc(this.t(desc))}</span></div>${this._boutonLiaison(etat)}</div>`).join("")}
    </section>`;
  }

  // ---- À couper
  _ligneElement(el, proposition = false) {
    const raison = el.raison?.length ? ` · ${esc(this.t("rallume", { l: el.raison.map((e) => this._nomEntite(e)).join(", ") }))}` : "";
    const sous = proposition
      ? `${esc(this._texteAction(el))} · ${esc(this._texteReprise(el))}${esc(raison)}`
      : `${esc(this._texteAction(el))} · ${esc(this._texteReprise(el))}${el.cible.type !== "entite" ? " · " + esc(this.t("n_entites", { n: el.n_entites })) : ""}`;
    const id = el.cible.type === "entite" ? el.cible.entity_id : `${el.cible.type} · ${el.cible.domaine || ""}`;
    let boutons = "";
    if (proposition && this._admin) {
      boutons = `<button class="btn-mini" data-a="ajouter" data-id="${esc(el.id)}">${esc(this.t("ajouter"))}</button>
        <button class="icone-btn" data-a="ignorer" data-id="${esc(el.cible.entity_id)}" title="${esc(this.t("ignorer"))}" aria-label="${esc(this.t("ignorer"))}"><ha-icon icon="mdi:eye-off-outline"></ha-icon></button>`;
    } else if (!proposition && this._admin) {
      boutons = `<button class="sw ${el.actif ? "on" : ""}" data-a="actif" data-id="${esc(el.id)}" role="switch" aria-checked="${!!el.actif}" aria-label="${esc(el.nom_affiche)}"><span></span></button>
        <button class="icone-btn" data-a="modifier" data-id="${esc(el.id)}" aria-label="${esc(this.t("modifier"))}"><ha-icon icon="mdi:pencil-outline"></ha-icon></button>
        <button class="icone-btn danger" data-a="supprimer" data-id="${esc(el.id)}" aria-label="${esc(this.t("supprimer"))}"><ha-icon icon="mdi:close"></ha-icon></button>`;
    }
    return `<div class="ligne-el ${!proposition && !el.actif ? "eteint" : ""}">
      <span class="ic ${esc(this._couleur(el.categorie))}"><ha-icon icon="${esc(this._icone(el))}"></ha-icon></span>
      <div class="noms"><span class="nom">${esc(el.nom_affiche)}${el.verifier ? ` <span class="tag orange" title="${esc(this.t("a_verifier_desc"))}">${esc(this.t("a_verifier"))}</span>` : ""}
        ${el.manquante ? ` <span class="tag rouge">${esc(this.t("introuvable"))}</span>` : ""}</span>
        <span class="sous">${sous}</span><span class="id">${esc(id)}</span></div>${boutons}</div>`;
  }

  _groupes(elements, prefixe, proposition) {
    return CATEGORIES.filter(([c]) => elements.some((e) => e.categorie === c)).map(([c, icone]) => {
      const liste = elements.filter((e) => e.categorie === c);
      const cle = `${prefixe}:${c}`;
      const ouvert = this._ouverts.has(cle) || (proposition && liste.length <= 6);
      const actifs = liste.filter((e) => e.actif !== false).length;
      return `<div class="groupe"><button class="titre-groupe" data-a="groupe" data-v="${esc(cle)}" aria-expanded="${ouvert}">
        <ha-icon icon="${esc(icone)}"></ha-icon><span class="nom-groupe">${esc(this.t(`cat.${c}`))}</span>
        <span class="nb">${proposition ? liste.length : `${actifs}/${liste.length}`}</span><ha-icon class="chevron" icon="${esc(ouvert ? "mdi:chevron-up" : "mdi:chevron-down")}"></ha-icon></button>
        ${ouvert ? `<div class="liste">${liste.map((e) => this._ligneElement(e, proposition)).join("")}</div>` : ""}</div>`;
    }).join("");
  }

  _vue_couper() {
    const d = this._d;
    const props = d.propositions || [];
    const surs = props.filter((p) => !p.verifier).length;
    return `${this._lectureSeule()}${this._bandeauAbsent()}
      ${this._admin ? `<section class="carte"><div class="entete-vue"><h2>${esc(this.t("propositions"))} · ${props.length}</h2>
          <button class="btn-mini" data-a="analyser"><ha-icon icon="mdi:magnify-scan"></ha-icon>&nbsp;${esc(this.t("analyser"))}</button></div>
        <p class="sous">${esc(this.t("propositions_desc"))}</p>
        ${surs ? `<button class="btn primaire" data-a="tout_ajouter"><ha-icon icon="mdi:playlist-plus"></ha-icon>${esc(this.t("tout_ajouter"))} · ${surs}</button>` : ""}
        ${props.length ? this._groupes(props, "p", true) : ""}
      </section>` : ""}
      <section class="carte"><div class="entete-vue"><h2>${esc(this.t("onglet_couper"))} · ${d.elements.length}</h2></div>
        ${d.elements.length ? this._groupes(d.elements, "e", false) : `<p class="sous">${esc(this.t("aucun_element"))}</p>`}
        ${this._admin ? `<button class="btn pointille" data-a="nouveau"><ha-icon icon="mdi:plus"></ha-icon>${esc(this.t("ajouter_manuel"))}</button>` : ""}
      </section>
      ${this._admin && d.ignores.length ? `<section class="carte"><button class="titre-groupe" data-a="groupe" data-v="ignores">
          <ha-icon icon="mdi:eye-off-outline"></ha-icon><span class="nom-groupe">${esc(this.t("ignores", { n: d.ignores.length }))}</span>
          <ha-icon class="chevron" icon="${esc(this._ouverts.has("ignores") ? "mdi:chevron-up" : "mdi:chevron-down")}"></ha-icon></button>
        ${this._ouverts.has("ignores") ? d.ignores.map((i) => `<div class="ligne-el"><div class="noms"><span class="nom">${esc(i.nom)}</span><span class="id">${esc(i.entity_id)}</span></div>
          <button class="btn-mini" data-a="retablir" data-id="${esc(i.entity_id)}">${esc(this.t("retablir"))}</button></div>`).join("") : ""}</section>` : ""}`;
  }

  // ---- Éditeur
  _nouveau() {
    return { categorie: "autres", cible: { type: "entite" }, action: "", parametres: {}, reprise: { mode: "retour" }, pause_apres: 0, actif: true, nom: "" };
  }

  _domaineBrouillon() {
    const b = this._brouillon;
    if (b.action === "personnalisee") return null;
    return b.cible.type === "entite" ? (b.cible.entity_id || "").split(".")[0] : b.cible.domaine;
  }

  _vueEditeur() {
    const b = this._brouillon;
    const d = this._d;
    const domaine = this._domaineBrouillon();
    const actions = [...(d.actions_domaine[domaine] || []), ...(this._admin ? ["personnalisee"] : [])];
    const etat = b.cible.type === "entite" ? this._hass.states[b.cible.entity_id] : null;
    const seg = ["entite", "etiquette", "zone"].map((c) => `<button data-a="cible" data-v="${esc(c)}" class="${b.cible.type === c ? "on" : ""}">${esc(this.t(`cible_${c}`))}</button>`).join("");
    let cible = "";
    if (b.action !== "personnalisee") {
      if (b.cible.type === "entite") {
        const q = this._recherche.toLowerCase();
        const resultats = q.length < 2 ? [] : Object.values(this._hass.states)
          .filter((s) => d.actions_domaine[s.entity_id.split(".")[0]])
          .filter((s) => s.entity_id.includes(q) || String(s.attributes.friendly_name || "").toLowerCase().includes(q)).slice(0, 25);
        cible = `${b.cible.entity_id ? `<div class="choisie"><ha-icon icon="${esc(ICONES_DOMAINE[domaine] || "mdi:shape-outline")}"></ha-icon><div class="noms"><span class="nom">${esc(this._nomEntite(b.cible.entity_id))}</span><span class="id">${esc(b.cible.entity_id)}</span></div></div>` : ""}
          <input type="search" maxlength="100" data-r="recherche" placeholder="${esc(this.t("rechercher"))}" value="${esc(this._recherche)}">
          ${resultats.length ? `<div class="resultats">${resultats.map((s) => `<button class="resultat" data-a="choisir" data-id="${esc(s.entity_id)}">
            <ha-icon icon="${esc(ICONES_DOMAINE[s.entity_id.split(".")[0]] || "mdi:shape-outline")}"></ha-icon><span class="noms"><span>${esc(s.attributes.friendly_name || s.entity_id)}</span><span class="id">${esc(s.entity_id)}</span></span></button>`).join("")}</div>` : ""}`;
      } else {
        const liste = b.cible.type === "etiquette" ? d.etiquettes : d.zones;
        const cle = b.cible.type === "etiquette" ? "label_id" : "area_id";
        cible = `<div class="deux"><label class="champ">${esc(this.t(b.cible.type === "etiquette" ? "etiquette" : "zone"))}
          <select data-e="cible.${cle}"><option value=""></option>${liste.map((l) => `<option value="${esc(l.id)}" ${b.cible[cle] === l.id ? "selected" : ""}>${esc(l.nom)}</option>`).join("")}</select></label>
          <label class="champ">${esc(this.t("domaine"))}<select data-e="cible.domaine"><option value=""></option>${Object.keys(d.actions_domaine).sort().map((x) => `<option value="${esc(x)}" ${b.cible.domaine === x ? "selected" : ""}>${esc(x)}</option>`).join("")}</select></label></div>`;
      }
    }
    const p = b.parametres || {};
    let params = "";
    if (b.action === "hors_gel") params = `<label class="champ court">${esc(this.t("temperature"))}<input type="number" step="0.5" min="-10" max="40" data-e="parametres.temperature" data-n="1" value="${esc(p.temperature ?? 12)}"></label>`;
    if (b.action === "preset") {
      const presets = etat?.attributes?.preset_modes || [];
      params = `<label class="champ">${esc(this.t("preset"))}${presets.length ? `<select data-e="parametres.preset"><option value=""></option>${presets.map((x) => `<option ${p.preset === x ? "selected" : ""}>${esc(x)}</option>`).join("")}</select>` : `<input type="text" maxlength="60" data-e="parametres.preset" value="${esc(p.preset || "")}">`}</label>`;
    }
    if (b.action === "option") {
      const options = etat?.attributes?.options || [];
      params = `<label class="champ">${esc(this.t("option"))}${options.length ? `<select data-e="parametres.option"><option value=""></option>${options.map((x) => `<option ${p.option === x ? "selected" : ""}>${esc(x)}</option>`).join("")}</select>` : `<input type="text" maxlength="120" data-e="parametres.option" value="${esc(p.option || "")}">`}</label>`;
    }
    if (b.action === "valeur") params = `<label class="champ court">${esc(this.t("valeur"))}<input type="number" step="any" data-e="parametres.valeur" data-n="1" value="${esc(p.valeur ?? "")}"></label>`;
    if (b.action === "personnalisee") {
      const bloc = (cle, titre) => {
        const a = b.perso?.[cle] || {};
        return `<h4>${titre}</h4><label class="champ">${esc(this.t("service"))}<input type="text" maxlength="120" data-e="perso.${cle}.action" value="${esc(a.action || "")}" placeholder="switch.turn_off"></label>
          <label class="champ">${esc(this.t("entites_cible"))}<input type="text" maxlength="3000" data-e="perso.${cle}.entity_id" data-liste="1" value="${esc((a.entity_id || []).join(", "))}"></label>
          <label class="champ">${esc(this.t("donnees"))}<textarea class="code" rows="3" maxlength="4000" data-e="perso.${cle}.data" data-json="1">${esc(a.data && Object.keys(a.data).length ? JSON.stringify(a.data, null, 2) : "")}</textarea></label>`;
      };
      params = bloc("depart", this.t("perso_depart")) + bloc("reprise", this.t("perso_reprise"));
    }
    const restaurable = b.action === "personnalisee" || (domaine && !NON_RESTAURABLES.has(domaine));
    return `<div class="assistant">
      <div class="entete-vue"><button class="icone-btn" data-a="retour_liste" aria-label="${esc(this.t("annuler"))}"><ha-icon icon="mdi:arrow-left"></ha-icon></button>
        <h2>${esc(this.t(b.id ? "modifier_element" : "nouvel_element"))}</h2></div>
      <section class="carte">
        ${b.action !== "personnalisee" ? `<div class="champ">${esc(this.t("cible"))}<div class="seg trois">${seg}</div></div>${cible}` : ""}
        <div class="deux"><label class="champ">${esc(this.t("action"))}<select data-e="action"><option value=""></option>${actions.map((a) => `<option value="${esc(a)}" ${b.action === a ? "selected" : ""}>${esc(this.t(`act.${a}`))}</option>`).join("")}</select></label>
          <label class="champ">${esc(this.t("categorie"))}<select data-e="categorie">${CATEGORIES.map(([c]) => `<option value="${esc(c)}" ${b.categorie === c ? "selected" : ""}>${esc(this.t(`cat.${c}`))}</option>`).join("")}</select></label></div>
        ${params}
        ${restaurable ? this._champsReprise(b, "e") : ""}
        <div class="deux"><label class="champ">${esc(this.t("nom_perso"))}<input type="text" maxlength="80" data-e="nom" value="${esc(b.nom || "")}"></label>
          <label class="champ">${esc(this.t("pause_apres"))}<input type="number" min="0" max="600" data-e="pause_apres" data-n="1" value="${esc(b.pause_apres || 0)}"></label></div>
      </section>
      <div class="pied"><button class="btn" data-a="retour_liste">${esc(this.t("annuler"))}</button><button class="btn primaire" data-a="sauver">${esc(this.t("enregistrer"))}</button></div></div>`;
  }

  _champsReprise(el, attr, id = "") {
    const r = el.reprise || { mode: "retour" };
    const modes = attr === "e" ? ["aucune", "retour", ...ANTICIPEES] : ["retour", ...ANTICIPEES];
    const champs = versChamps(r.date);
    const data = (cle) => (attr === "e" ? `data-e="reprise.${cle}"` : `data-rel="${esc(cle)}" data-id="${esc(id)}"`);
    let valeur = "";
    if (r.mode === "heures_avant") valeur = `<label class="champ court">${esc(this.t("heures"))}<input type="number" min="1" max="240" ${data("heures")} data-n="1" value="${esc(r.heures || 4)}"></label>`;
    if (r.mode === "veille") valeur = `<label class="champ court">${esc(this.t("heure"))}<input type="time" ${data("heure")} value="${esc(r.heure || "06:30")}"></label>`;
    if (r.mode === "fixe") valeur = `<div class="deux"><label class="champ">${esc(this.t("date"))}<input type="date" ${data("fdate")} value="${esc(champs.date)}"></label>
      <label class="champ">${esc(this.t("heure"))}<input type="time" ${data("fheure")} value="${esc(champs.heure || "08:00")}"></label></div>`;
    return `<label class="champ">${esc(attr === "e" ? this.t("reprise") : this.t("quand_relancer"))}<select ${data("mode")}>${modes.map((m) => `<option value="${esc(m)}" ${r.mode === m ? "selected" : ""}>${esc(this.t(`mode.${m}`))}</option>`).join("")}</select></label>${valeur}`;
  }

  // ---- À relancer
  _vue_relancer() {
    const d = this._d;
    const els = d.elements.filter((e) => e.actif !== false);
    const anticipes = els.filter((e) => ANTICIPEES.includes(e.reprise?.mode));
    const auRetour = els.filter((e) => e.reprise?.mode === "retour" && this._restaurable(e));
    const nonRemis = els.filter((e) => e.reprise?.mode === "aucune" && this._restaurable(e));
    const candidats = [...auRetour, ...nonRemis];
    const prevues = Object.fromEntries((d.reprises || []).map((r) => [r.id, r.quand]));
    const ligne = (e, interrupteur) => `<div class="ligne-el"><span class="ic ${esc(this._couleur(e.categorie))}"><ha-icon icon="${esc(this._icone(e))}"></ha-icon></span>
      <div class="noms"><span class="nom">${esc(e.nom_affiche)}</span><span class="sous">${esc(this._texteAction(e))}</span></div>
      ${this._admin && interrupteur ? `<button class="sw ${e.reprise.mode === "retour" ? "on" : ""}" data-a="remis" data-id="${esc(e.id)}" role="switch" aria-checked="${e.reprise.mode === "retour"}" aria-label="${esc(this.t("remettre_retour"))}"><span></span></button>` : ""}</div>`;
    return `${this._lectureSeule()}${this._bandeauAbsent()}
      <section class="carte"><h2>${esc(this.t("onglet_relancer"))} · ${anticipes.length}</h2><p class="sous">${esc(this.t("relancer_desc"))}</p>
        ${anticipes.length ? anticipes.map((e) => `<div class="relance">
          <div class="ligne-el"><span class="ic ${esc(this._couleur(e.categorie))}"><ha-icon icon="${esc(this._icone(e))}"></ha-icon></span>
            <div class="noms"><span class="nom">${esc(e.nom_affiche)}</span><span class="sous bleu">${esc(this._texteReprise(e))}</span>
              ${prevues[e.id] ? `<span class="sous">${esc(this.t("relance_prevue", { d: formatDate(this._hass, prevues[e.id]) }))}</span>` : ""}</div>
            ${this._admin ? `<button class="icone-btn danger" data-a="sans_relance" data-id="${esc(e.id)}" aria-label="${esc(this.t("retirer_relance"))}" title="${esc(this.t("retirer_relance"))}"><ha-icon icon="mdi:close"></ha-icon></button>` : ""}</div>
          ${this._admin ? `<div class="reglage-relance">${this._champsReprise(e, "r", e.id)}</div>` : ""}</div>`).join("")
          : `<p class="sous">${esc(this.t("aucune_relance"))}</p>`}
        ${this._admin && candidats.length ? `<label class="champ">${esc(this.t("ajouter_relance"))}<select data-a-change="ajouter_relance"><option value="">${esc(this.t("choisir_element"))}</option>
          ${candidats.map((e) => `<option value="${esc(e.id)}">${esc(e.nom_affiche)} · ${esc(this.t(`cat.${e.categorie}`))}</option>`).join("")}</select></label>` : ""}
      </section>
      <section class="carte"><h2>${esc(this.t("remis_retour"))} · ${auRetour.length}</h2>${auRetour.map((e) => ligne(e, true)).join("")}</section>
      ${nonRemis.length ? `<section class="carte"><h2>${esc(this.t("non_remis"))} · ${nonRemis.length}</h2>${nonRemis.map((e) => ligne(e, true)).join("")}</section>` : ""}`;
  }

  // ---- Liaisons
  _interrupteur(cheminR, valeur, titre, desc = "") {
    return `<div class="ligne-r"><div class="noms"><span>${esc(titre)}</span>${desc ? `<span class="sous">${esc(desc)}</span>` : ""}</div>
      <button class="sw ${valeur ? "on" : ""}" data-a="reglage" data-r="${esc(cheminR)}" data-v="${esc(valeur ? "0" : "1")}" role="switch" aria-checked="${!!valeur}" aria-label="${esc(titre)}" ${this._admin ? "" : "disabled"}><span></span></button></div>`;
  }
  _choix(cheminR, valeur, options, titre) {
    return `<label class="champ">${esc(titre)}<select data-r="${esc(cheminR)}" ${this._admin ? "" : "disabled"}>${options.map(([v, l]) => `<option value="${esc(v)}" ${String(valeur ?? "") === String(v) ? "selected" : ""}>${esc(l)}</option>`).join("")}</select></label>`;
  }
  _statutLiaison(etat) {
    if (etat.statut === "pret") return `<span class="tag vert">${esc(this.t("pret"))}</span>`;
    if (etat.statut === "non_configure") return `<span class="tag orange">${esc(this.t("installe_non_configure"))}</span>`;
    return `<span class="tag">${esc(this.t("non_installe"))}</span>`;
  }

  _vue_liaisons() {
    const d = this._d;
    const r = d.reglages.liaisons;
    const e = d.liaisons_etat;
    const ls = e.simulateur, vi = e.volets_intelligents, pa = e.protocole_alarme;
    const alarmeChoisie = r.alarme.entity_id || pa.alarme || "";
    const installer = (x) => (x.statut === "pret" ? "" : `${x.statut === "non_configure" ? `<p class="sous">${esc(this.t("configurer_desc"))}</p>` : ""}${this._boutonLiaison(x, false)}`);
    const v = d.reglages.volets;
    return `${this._lectureSeule()}<div class="grille">
      <section class="carte"><div class="entete-vue"><h2>${esc(this.t("simulateur"))}</h2>${this._statutLiaison(ls)}</div><p class="sous">${esc(this.t("simulateur_desc"))}</p>
        ${ls.statut === "pret" ? `${this._interrupteur("liaisons.simulateur.actif", r.simulateur.actif, this.t("actif"))}
          ${this._choix("liaisons.simulateur.option", r.simulateur.option, ls.options.map((o) => [o, o]), this.t("option_simulateur"))}` : installer(ls)}</section>
      <section class="carte"><div class="entete-vue"><h2>${esc(this.t("alarme"))}</h2>${pa.statut === "pret" ? `<span class="tag vert">Protocole Alarme</span>` : ""}</div><p class="sous">${esc(this.t("alarme_desc"))}</p>
        ${e.alarmes.length ? `${this._interrupteur("liaisons.alarme.actif", r.alarme.actif, this.t("actif"))}
          ${this._choix("liaisons.alarme.entity_id", alarmeChoisie, e.alarmes.map((a) => [a, this._nomEntite(a)]), this.t("alarme_entite"))}
          ${pa.alarme && pa.alarme === alarmeChoisie ? `<p class="sous">${esc(this.t("pa_suit"))}</p>` : ""}
          <div class="deux">${this._choix("liaisons.alarme.mode", r.alarme.mode, [["armed_away", this._etatAlarme("armed_away")], ["armed_vacation", this._etatAlarme("armed_vacation")], ["armed_home", this._etatAlarme("armed_home")], ["armed_night", this._etatAlarme("armed_night")]], this.t("mode_armement"))}
          <label class="champ">${esc(this.t("attente"))}<input type="number" min="0" max="120" data-r="liaisons.alarme.attente" data-n="1" value="${esc(r.alarme.attente)}" ${this._admin ? "" : "disabled"}></label></div>`
          : `<p class="sous">${esc(this.t("aucune_alarme"))}</p>`}
        ${pa.statut !== "pret" ? installer(pa) : ""}</section>
      <section class="carte"><div class="entete-vue"><h2>${esc(this.t("volets_intel"))}</h2>${this._statutLiaison(vi)}</div><p class="sous">${esc(this.t("volets_intel_desc"))}</p>
        ${vi.statut === "pret" ? `${this._interrupteur("liaisons.volets_intelligents.actif", r.volets_intelligents.actif, this.t("actif"))}
          ${this._choix("liaisons.volets_intelligents.scenario", r.volets_intelligents.scenario, vi.options.map((o) => [o, o]), this.t("scenario"))}
          ${this._interrupteur("liaisons.volets_intelligents.horaires", r.volets_intelligents.horaires, this.t("couper_horaires"), this.t("n_volets", { n: vi.horaires.length }))}` : installer(vi)}</section>
      <section class="carte"><h2>${esc(this.t("garde"))}</h2><p class="sous">${esc(this.t("garde_desc"))}</p>
        ${this._interrupteur("volets.garde", v.garde, this.t("garde_actif"))}
        ${this._interrupteur("volets.respecter_utilisateur", v.respecter_utilisateur, this.t("respecter"), this.t("respecter_desc"))}
        ${this._interrupteur("volets.prevenir", v.prevenir, this.t("prevenir"))}
        ${d.volets_surveilles?.length ? `<p class="sous">${esc(d.volets_surveilles.map((x) => this._nomEntite(x)).join(", "))}</p>` : ""}</section>
    </div>`;
  }
  _etatAlarme(etat) {
    try { return this._hass.formatEntityState({ entity_id: "alarm_control_panel.x", state: etat, attributes: {} }); } catch (e) { return etat; }
  }

  // ---- Réglages
  _vue_reglages() {
    const d = this._d;
    const r = d.reglages;
    const cibles = new Set(r.notifications.cibles || []);
    const nomCible = (c) => (c === "persistent_notification" ? "Home Assistant" : this._hass.states[c]?.attributes?.friendly_name || c.replace("notify.", "").replace("mobile_app_", "").replaceAll("_", " "));
    return `${this._lectureSeule()}<div class="grille">
      <section class="carte"><h2>${esc(this.t("retour"))}</h2>
        <label class="champ court">${esc(this.t("heure_defaut"))}<input type="time" data-r="retour.heure" value="${esc(r.retour.heure)}" ${this._admin ? "" : "disabled"}></label>
        <p class="sous">${esc(this.t("heure_defaut_desc"))}</p>
        ${this._interrupteur("retour.resume", r.retour.resume, this.t("resume"))}</section>
      <section class="carte"><h2>${esc(this.t("notifications"))}</h2>
        ${d.notifications.map((c) => `<label class="case"><input type="checkbox" data-cible="${esc(c)}" ${cibles.has(c) ? "checked" : ""} ${this._admin ? "" : "disabled"}><span>${esc(nomCible(c))}</span></label>`).join("")}
        ${this._interrupteur("notifications.retenir", r.notifications.retenir, this.t("retenir"), this.t("retenir_desc"))}
        <p class="sous">${esc(this.t("condition_conseil"))}</p></section>
      <section class="carte"><p class="sous">${esc(this.t("barre"))}</p></section></div>`;
  }

  // ---- Entités
  _vue_entites() {
    return `<section class="carte"><h2>${esc(this.t("onglet_entites"))}</h2>${this._d.entites.map((e) => {
      const s = this._hass.states[e.entity_id];
      let etat = e.etat ?? "";
      if (s) { try { etat = this._hass.formatEntityState(s); } catch (err) { /* ancien frontend */ } }
      return `<div class="ligne-el"><div class="noms"><span class="nom">${esc(e.nom)}</span><span class="id">${esc(e.entity_id)}</span></div><span class="sous">${esc(etat)}</span></div>`;
    }).join("")}</section>`;
  }

  // ------------------------------------------------------------------ événements

  _element(id) { return this._d.elements.find((e) => e.id === id) || (this._d.propositions || []).find((e) => e.id === id); }

  async _clic(e) {
    const b = e.target.closest("[data-a]");
    if (!b || b.tagName === "SELECT") return;
    const a = b.dataset.a;
    const id = b.dataset.id;
    if (a === "onglet") { this._onglet = b.dataset.v; this._vue = "liste"; this._dessiner(); return; }
    if (a === "groupe") { const v = b.dataset.v; this._ouverts.has(v) ? this._ouverts.delete(v) : this._ouverts.add(v); this._dessiner(); return; }
    if (a === "analyser") { await this._envoyer("analyser", {}, (r) => this.t("analyse_faite", { n: r.n })); return; }
    if (a === "ajouter") { await this._envoyer("ajouter", { elements: [this._element(id)] }, this.t("ajoutes", { n: 1 })); return; }
    if (a === "tout_ajouter") {
      const liste = this._d.propositions.filter((p) => !p.verifier);
      await this._envoyer("ajouter", { elements: liste }, (r) => this.t("ajoutes", { n: r.ajoutes }));
      return;
    }
    if (a === "ignorer") { await this._envoyer("ignorer", { entites: [id] }); return; }
    if (a === "retablir") { await this._envoyer("retablir", { entites: [id] }); return; }
    if (a === "supprimer") {
      const el = this._element(id);
      await this._envoyer("supprimer", { element_id: id, ignorer: true }, el?.cible?.type === "entite" ? this.t("retire") : null);
      return;
    }
    if (a === "actif") { const el = this._element(id); await this._envoyer("element", { element: { ...el, actif: !el.actif } }); return; }
    if (a === "modifier") { this._brouillon = copie(this._element(id)); this._recherche = ""; this._vue = "editeur"; this._dessiner(); return; }
    if (a === "nouveau") { this._brouillon = this._nouveau(); this._recherche = ""; this._vue = "editeur"; this._dessiner(); return; }
    if (a === "retour_liste") { this._vue = "liste"; this._brouillon = null; this._dessiner(); return; }
    if (a === "cible") { this._brouillon.cible = { type: b.dataset.v }; this._brouillon.action = ""; this._dessiner(); return; }
    if (a === "choisir") { this._choisirEntite(id); return; }
    if (a === "sauver") { await this._sauverBrouillon(); return; }
    if (a === "sans_relance") { const el = this._element(id); await this._envoyer("element", { element: { ...el, reprise: { mode: "retour" } } }); return; }
    if (a === "remis") {
      const el = this._element(id);
      await this._envoyer("element", { element: { ...el, reprise: { mode: el.reprise.mode === "retour" ? "aucune" : "retour" } } });
      return;
    }
    if (a === "reglage") { await this._envoyer("reglages", { reglages: chemin(b.dataset.r, b.dataset.v === "1") }, this.t("enregistre")); return; }
    if (a === "vider") { await this._envoyer("vider", {}); return; }
    if (a === "masquer_encart") { await this._envoyer("reglages", { reglages: { encart_liaisons: false } }); }
  }

  _choisirEntite(entityId) {
    const b = this._brouillon;
    const domaine = entityId.split(".")[0];
    b.cible = { type: "entite", entity_id: entityId };
    b.action = (this._d.actions_domaine[domaine] || [""])[0];
    const parDomaine = { light: "lumieres", media_player: "medias", climate: "chauffage", water_heater: "eau_chaude", cover: "volets", automation: "automatisations" };
    b.categorie = parDomaine[domaine] || (domaine === "switch" ? "prises" : "autres");
    b.reprise = ["lumieres", "medias", "volets"].includes(b.categorie) ? { mode: "aucune" } : { mode: "retour" };
    if (b.action === "hors_gel") b.parametres = { temperature: 12 };
    this._recherche = "";
    this._dessiner();
  }

  async _sauverBrouillon() {
    const b = copie(this._brouillon);
    if (b.action === "personnalisee") {
      b.cible = b.cible?.entity_id ? b.cible : { type: "entite", entity_id: (b.perso?.depart?.entity_id || [])[0] || "script.protocole_absent" };
      for (const cle of ["depart", "reprise"]) {
        const a = b.perso?.[cle];
        if (!a || !a.action) { if (b.perso) delete b.perso[cle]; continue; }
        a.entity_id = Array.isArray(a.entity_id) ? a.entity_id : String(a.entity_id || "").split(",").map((x) => x.trim()).filter(Boolean);
        if (typeof a.data === "string") {
          try { a.data = a.data.trim() ? JSON.parse(a.data) : {}; } catch (err) { this._annoncer(this.t("err.json"), true); return; }
        }
      }
      if (b.perso && !b.perso.reprise) b.perso.reprise = null;
    }
    const r = await this._envoyer("element", { element: b }, this.t("enregistre"));
    if (r) { this._vue = "liste"; this._brouillon = null; this._dessiner(); }
  }

  _saisie(e) {
    if (e.target.dataset.r === "recherche") {
      this._recherche = e.target.value;
      clearTimeout(this._minuterieRecherche);
      this._minuterieRecherche = setTimeout(() => {
        this._dessiner();
        const champ = this.shadowRoot.querySelector('[data-r="recherche"]');
        if (champ) { champ.focus(); champ.setSelectionRange(champ.value.length, champ.value.length); }
      }, 250);
    }
  }

  async _changement(e) {
    const t = e.target;
    // Éditeur
    if (t.dataset.e && this._brouillon) {
      const cles = t.dataset.e.split(".");
      let o = this._brouillon;
      cles.slice(0, -1).forEach((c) => { o[c] = o[c] ?? {}; o = o[c]; });
      let v = t.value;
      if (t.dataset.n) v = v === "" ? undefined : Number(v);
      if (t.dataset.liste) v = v.split(",").map((x) => x.trim()).filter(Boolean);
      const der = cles[cles.length - 1];
      if (der === "fdate" || der === "fheure") {
        const c = versChamps(this._brouillon.reprise.date);
        c[der === "fdate" ? "date" : "heure"] = v;
        this._brouillon.reprise.date = depuisChamps(c.date, c.heure || "08:00");
      } else if (v === undefined) delete o[der]; else o[der] = v;
      if (t.dataset.e === "action" || t.dataset.e === "reprise.mode" || t.dataset.e.startsWith("cible.")) this._dessiner();
      return;
    }
    // Relances (enregistrées tout de suite)
    if (t.dataset.rel) {
      const el = copie(this._element(t.dataset.id));
      const r = el.reprise;
      const cle = t.dataset.rel;
      if (cle === "mode") { el.reprise = { mode: t.value }; if (t.value === "fixe") el.reprise.date = depuisChamps(versChamps(new Date(Date.now() + 86400000).toISOString()).date, "08:00"); }
      else if (cle === "heures") r.heures = Number(t.value);
      else if (cle === "heure") r.heure = t.value;
      else {
        const c = versChamps(r.date);
        c[cle === "fdate" ? "date" : "heure"] = t.value;
        r.date = depuisChamps(c.date, c.heure || "08:00");
      }
      await this._envoyer("element", { element: el }, this.t("enregistre"));
      return;
    }
    if (t.dataset.aChange === "ajouter_relance" && t.value) {
      const el = this._element(t.value);
      await this._envoyer("element", { element: { ...el, reprise: { mode: "heures_avant", heures: 4 } } }, this.t("enregistre"));
      return;
    }
    // Réglages
    if (t.dataset.r && t.dataset.r !== "recherche") {
      let v = t.value;
      if (t.dataset.n) v = Number(v);
      await this._envoyer("reglages", { reglages: chemin(t.dataset.r, v) }, this.t("enregistre"));
      return;
    }
    if (t.dataset.cible) {
      const cibles = [...this.shadowRoot.querySelectorAll("[data-cible]")].filter((c) => c.checked).map((c) => c.dataset.cible);
      await this._envoyer("reglages", { reglages: { notifications: { cibles } } }, this.t("enregistre"));
    }
  }
}

const STYLE = `
  :host { display: block; min-height: 100vh; background: var(--primary-background-color, #f4f5f7); color: var(--primary-text-color, #1c1c1e);
    font-family: var(--ha-font-family-body, Roboto, system-ui, sans-serif); --bleu: var(--primary-color, #0b6bcb); --carte: var(--card-background-color, #fff);
    --trait: var(--divider-color, #e3e6ea); --gris: var(--secondary-text-color, #5f6368); }
  * { box-sizing: border-box; }
  ha-icon { --mdc-icon-size: 20px; }
  header { background: var(--app-header-background-color, var(--bleu)); color: var(--app-header-text-color, #fff); padding: 8px 16px 0; position: sticky; top: 0; z-index: 2; }
  .ligne-titre { display: flex; align-items: center; gap: 10px; min-height: 52px; max-width: 980px; margin: 0 auto; }
  .ligne-titre .logo { --mdc-icon-size: 26px; }
  h1 { margin: 0; font-size: 21px; font-weight: 500; flex: 1; }
  .pastille { display: inline-flex; align-items: center; gap: 6px; background: rgba(255,255,255,.18); border-radius: 999px; padding: 6px 12px; font-size: 13px; font-weight: 500; white-space: nowrap; }
  .pastille .point { width: 8px; height: 8px; border-radius: 50%; background: currentColor; }
  .pastille.rouge { background: #fde7e9; color: #9b1c1c; } .pastille.orange { background: #fff1e0; color: #8a4204; }
  nav { display: flex; gap: 2px; overflow-x: auto; max-width: 980px; margin: 4px auto 0; }
  .onglet { border: 0; background: none; padding: 12px 14px; font: inherit; font-size: 14px; font-weight: 500; color: inherit; opacity: .8; border-bottom: 3px solid transparent; cursor: pointer; min-height: 48px; white-space: nowrap; }
  .onglet.on { opacity: 1; border-bottom-color: currentColor; }
  .badge { display: inline-block; min-width: 18px; margin-left: 6px; padding: 0 5px; border-radius: 9px; background: #fff; color: var(--bleu); font-size: 11px; font-weight: 700; line-height: 18px; text-align: center; }
  main { max-width: 980px; margin: 0 auto; padding: 16px; display: flex; flex-direction: column; gap: 12px; }
  .message { max-width: 948px; margin: 12px auto 0; padding: 10px 16px; border-radius: 10px; background: #e3f0fb; color: #0b4f96; font-size: 14px; }
  .message.erreur { background: #fde7e9; color: #9b1c1c; }
  .bandeau { padding: 10px 14px; border-radius: 10px; background: #e3f0fb; color: #0b4f96; font-size: 14px; }
  .bandeau.orange { background: #fff1e0; color: #7a3a04; }
  .carte { background: var(--carte); border-radius: var(--ha-card-border-radius, 14px); border: 1px solid var(--trait); padding: 16px; display: flex; flex-direction: column; gap: 10px; }
  .grille { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 340px), 1fr)); gap: 12px; align-items: start; }
  .pile { display: flex; flex-direction: column; gap: 12px; }
  h2 { margin: 0; font-size: 18px; font-weight: 500; } h4 { margin: 8px 0 0; font-size: 15px; font-weight: 500; }
  .sous { color: var(--gris); font-size: 13px; margin: 0; } .sous.bleu { color: var(--bleu); font-weight: 500; } .sous.alerte { color: var(--error-color, #b3261e); }
  .pied-version { text-align: center; font-size: 13px; color: var(--gris); margin: 0 0 8px; }
  .entete-vue { display: flex; align-items: center; gap: 8px; } .entete-vue h2 { flex: 1; }
  .groupe { display: flex; flex-direction: column; }
  .titre-groupe { display: flex; align-items: center; gap: 8px; width: 100%; padding: 8px 4px; min-height: 44px; border: 0; background: none; cursor: pointer; font: inherit;
    font-size: 14px; font-weight: 600; text-transform: uppercase; letter-spacing: .04em; color: var(--gris); text-align: left; border-radius: 8px; }
  .titre-groupe:hover { background: rgba(0,0,0,.04); } .titre-groupe .nom-groupe { flex: 1; }
  .titre-groupe .nb { font-weight: 500; background: var(--secondary-background-color, #eceff1); border-radius: 999px; padding: 1px 9px; font-size: 12px; }
  .ligne-el { display: flex; align-items: center; gap: 10px; padding: 8px 0; border-bottom: 1px solid var(--trait); }
  .liste .ligne-el:last-child { border-bottom: 0; } .ligne-el.eteint { opacity: .55; }
  .noms { flex: 1; display: flex; flex-direction: column; gap: 2px; min-width: 0; text-align: left; }
  .nom { font-size: 15px; font-weight: 500; overflow-wrap: anywhere; } .id { font-size: 12px; color: var(--gris); overflow-wrap: anywhere; }
  .ic { width: 38px; height: 38px; flex: none; border-radius: 12px; display: inline-flex; align-items: center; justify-content: center; }
  .ic.gris { background: #eef0f3; color: #3c4043; } .ic.bleu { background: #e6f0fb; color: #0b4f96; } .ic.jaune { background: #fff6d6; color: #7a5a00; }
  .ic.orange { background: #fff1e0; color: #9a4a06; } .ic.violet { background: #f3e8fb; color: #6b2e9a; }
  .tag { font-size: 11px; font-weight: 700; border-radius: 999px; padding: 2px 8px; background: #eef0f3; color: #3c4043; white-space: nowrap; }
  .pret { display: inline-flex; align-items: center; gap: 4px; color: #1d6b3a; font-size: 13px; font-weight: 500; white-space: nowrap; } .pret ha-icon { --mdc-icon-size: 16px; }
  a.btn { text-decoration: none; }
  .tag.orange { background: #fff1e0; color: #8a4204; } .tag.rouge { background: #fde7e9; color: #9b1c1c; } .tag.vert { background: #e3f4ea; color: #1d6b3a; }
  .ligne-j { display: flex; gap: 10px; align-items: flex-start; padding: 6px 0; border-bottom: 1px solid var(--trait); font-size: 14px; }
  .ligne-j ha-icon { color: var(--gris); margin-top: 2px; }
  .relance { border-bottom: 1px solid var(--trait); padding-bottom: 10px; } .relance .ligne-el { border: 0; }
  .reglage-relance { display: flex; flex-direction: column; gap: 8px; padding-left: 48px; }
  .ligne-r { display: flex; align-items: center; gap: 12px; min-height: 52px; padding: 4px 0; }
  .ligne-r + .ligne-r { border-top: 1px solid var(--trait); }
  .case { display: flex; align-items: center; gap: 10px; min-height: 40px; font-size: 15px; } .case input { width: 20px; height: 20px; min-height: 0; }
  .btn-mini { display: inline-flex; align-items: center; min-height: 36px; padding: 0 14px; border-radius: 18px; border: 1px solid var(--trait); background: transparent; color: var(--bleu);
    text-decoration: none; font: inherit; font-size: 14px; font-weight: 500; white-space: nowrap; cursor: pointer; }
  .icone-btn { width: 40px; height: 40px; border: 0; background: transparent; color: inherit; display: inline-flex; align-items: center; justify-content: center; border-radius: 20px; cursor: pointer; flex: none; }
  .icone-btn:hover { background: rgba(0,0,0,.06); } .icone-btn.danger, .lien.danger { color: var(--error-color, #b3261e); }
  .lien { min-height: 40px; border: 0; background: transparent; color: var(--bleu); font: inherit; font-size: 14px; font-weight: 500; cursor: pointer; padding: 0 4px; }
  .sw { width: 48px; height: 44px; border: 0; background: transparent; padding: 0; display: flex; align-items: center; justify-content: center; cursor: pointer; flex: none; }
  .sw span { width: 44px; height: 26px; border-radius: 13px; background: #b9bec6; position: relative; display: block; }
  .sw span::after { content: ""; position: absolute; top: 3px; left: 3px; width: 20px; height: 20px; border-radius: 50%; background: #fff; transition: left .15s; }
  .sw.on span { background: var(--bleu); } .sw.on span::after { left: 21px; } .sw:disabled { cursor: default; opacity: .6; }
  .btn { min-height: 46px; padding: 0 16px; border-radius: 12px; border: 1px solid #c9ced6; background: var(--carte); color: var(--primary-text-color, #1c1c1e); font: inherit;
    font-size: 15px; font-weight: 500; display: inline-flex; align-items: center; justify-content: center; gap: 8px; cursor: pointer; }
  .btn.primaire { background: var(--bleu); border-color: var(--bleu); color: #fff; } .btn.contour { border-color: var(--bleu); color: var(--bleu); }
  .btn.pointille { border: 1px dashed #9aa3ae; background: transparent; color: var(--bleu); }
  .assistant { display: flex; flex-direction: column; gap: 14px; max-width: 640px; width: 100%; margin: 0 auto; }
  .pied { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px; position: sticky; bottom: 0; padding: 12px 0; background: var(--primary-background-color, #f4f5f7); }
  .champ { display: flex; flex-direction: column; gap: 6px; font-size: 13px; font-weight: 500; color: var(--gris); } .champ.court { max-width: 220px; }
  input[type=text], input[type=number], input[type=search], input[type=time], input[type=date], select, textarea { min-height: 46px; border: 1px solid #c9ced6; border-radius: 12px;
    padding: 0 12px; font: inherit; font-size: 16px; background: var(--carte); color: var(--primary-text-color, #1c1c1e); width: 100%; }
  textarea { padding: 10px 12px; resize: vertical; } textarea.code { font-family: ui-monospace, Menlo, Consolas, monospace; font-size: 13px; }
  .deux { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 10px; }
  .seg { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 4px; background: var(--secondary-background-color, #e8eaed); border-radius: 12px; padding: 4px; }
  .seg.trois { grid-template-columns: repeat(3, minmax(0, 1fr)); }
  .seg button { min-height: 40px; border: 0; border-radius: 9px; background: transparent; color: inherit; font: inherit; font-size: 14px; font-weight: 500; cursor: pointer; }
  .seg button.on { background: var(--carte); color: var(--bleu); box-shadow: 0 1px 2px rgba(0,0,0,.12); }
  .resultats { display: flex; flex-direction: column; border: 1px solid var(--trait); border-radius: 12px; max-height: 320px; overflow-y: auto; }
  .resultat { display: flex; align-items: center; gap: 10px; padding: 8px 12px; border: 0; border-bottom: 1px solid var(--trait); background: transparent; color: inherit; font: inherit; text-align: left; cursor: pointer; min-height: 48px; }
  .resultat:hover { background: rgba(0,0,0,.04); }
  .choisie { display: flex; align-items: center; gap: 10px; padding: 10px 12px; border-radius: 12px; border: 2px solid var(--bleu); }
  @media (max-width: 520px) { .deux { grid-template-columns: 1fr; } main { padding: 12px; } .reglage-relance { padding-left: 0; } }
`;

customElements.define("protocole-absent-panel", ProtocoleAbsentPanel);
