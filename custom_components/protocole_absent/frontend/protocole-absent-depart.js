// Protocole Absent — formulaire de départ et de retour, partagé par la carte et le panneau.

const VERSION_URL = new URL(import.meta.url).search;
const { CATEGORIES, esc, traduire, formatDate, joursAvant, versChamps, depuisChamps, texteErreur } = await import(`./i18n.js${VERSION_URL}`);

const DOMAINE = "protocole_absent";

const STYLE = `
  :host { display: block; --bleu: var(--primary-color, #0b6bcb); --rouge: var(--error-color, #c62828); --trait: var(--divider-color, #e3e6ea);
    --gris: var(--secondary-text-color, #5f6368); color: var(--primary-text-color, #1c1c1e); font-family: var(--ha-font-family-body, Roboto, system-ui, sans-serif); }
  * { box-sizing: border-box; }
  ha-icon { --mdc-icon-size: 20px; }
  .pile { display: flex; flex-direction: column; gap: 12px; }
  .deux { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 10px; }
  .champ { display: flex; flex-direction: column; gap: 4px; font-size: 13px; color: var(--gris); font-weight: 500; }
  input, select { min-height: 44px; border: 1px solid #c9ced6; border-radius: 12px; padding: 0 12px; font: inherit; font-size: 16px; width: 100%;
    background: var(--card-background-color, #fff); color: var(--primary-text-color, #1c1c1e); }
  .seg { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 4px; background: var(--secondary-background-color, #e8eaed); border-radius: 12px; padding: 4px; }
  .seg button { min-height: 40px; border: 0; border-radius: 9px; background: transparent; color: inherit; font: inherit; font-size: 14px; font-weight: 500; cursor: pointer; }
  .seg button.on { background: var(--card-background-color, #fff); color: var(--bleu); box-shadow: 0 1px 2px rgba(0,0,0,.12); }
  .titre-bloc { font-size: 13px; font-weight: 600; color: var(--gris); margin: 4px 0 -4px; }
  .ligne { display: flex; align-items: center; justify-content: space-between; gap: 10px; padding: 6px 0; border-bottom: 1px solid var(--trait); font-size: 14px; }
  .ligne:last-child { border-bottom: 0; } .ligne span:first-child { display: flex; align-items: center; gap: 8px; min-width: 0; }
  .ligne .q { color: var(--gris); white-space: nowrap; }
  .phrase { font-size: 13px; line-height: 1.55; background: var(--secondary-background-color, #f4f5f7); border-radius: 10px; padding: 10px 12px; }
  .btn { min-height: 48px; width: 100%; padding: 0 16px; border-radius: 12px; border: 1px solid #c9ced6; background: var(--card-background-color, #fff);
    color: var(--primary-text-color, #1c1c1e); font: inherit; font-size: 15px; font-weight: 500; display: inline-flex; align-items: center; justify-content: center; gap: 8px; cursor: pointer; }
  .btn.rouge { background: var(--rouge); border-color: var(--rouge); color: #fff; } .btn.bleu { background: var(--bleu); border-color: var(--bleu); color: #fff; }
  .btn:disabled { opacity: .5; cursor: default; }
  .etat { display: flex; align-items: center; gap: 12px; } .etat .ic { width: 44px; height: 44px; border-radius: 50%; display: flex; align-items: center; justify-content: center; flex: none; }
  .ic.rouge { background: color-mix(in srgb, var(--rouge) 14%, transparent); color: var(--rouge); } .ic.orange { background: #fff1e0; color: #9a4a06; } .ic.vert { background: #e3f4ea; color: #1d6b3a; }
  .etat .t { font-size: 17px; font-weight: 500; } .etat .s { font-size: 13px; color: var(--gris); }
  .infos { display: flex; flex-direction: column; gap: 4px; font-size: 13px; color: var(--gris); }
  .infos div { display: flex; gap: 6px; align-items: flex-start; } .infos ha-icon { --mdc-icon-size: 16px; flex: none; margin-top: 1px; }
  .erreur { background: #fde7e9; color: #9b1c1c; border-radius: 10px; padding: 8px 12px; font-size: 13px; }
  .sw { display: flex; align-items: center; justify-content: space-between; gap: 12px; padding: 4px 0; cursor: pointer; font-size: 14px; }
  .sw .s { font-size: 12px; color: var(--gris); }
  .sw i { width: 40px; height: 24px; border-radius: 12px; background: #b9bec6; position: relative; flex: none; }
  .sw i::after { content: ""; position: absolute; top: 3px; left: 3px; width: 18px; height: 18px; border-radius: 50%; background: #fff; transition: left .15s; }
  .sw.on i { background: var(--bleu); } .sw.on i::after { left: 19px; }
  .puces { display: flex; flex-wrap: wrap; gap: 6px; align-items: center; font-size: 13px; color: var(--gris); }
  .puces button { min-height: 34px; padding: 0 12px; border-radius: 17px; border: 1px solid var(--trait); background: transparent; color: var(--bleu); font: inherit; font-size: 13px; font-weight: 500; cursor: pointer; }
  .duree { font-size: 13px; color: var(--gris); margin-top: -4px; }
  a.lien { color: var(--bleu); font-size: 14px; text-decoration: none; display: inline-flex; align-items: center; gap: 6px; }
`;

class ProtocoleAbsentDepart extends HTMLElement {
  constructor() {
    super();
    this.attachShadow({ mode: "open" });
    this._mode = "maintenant";
    this._champs = null;
    this._confirmer = null;
    this._erreur = null;
    this._reprises = null;
    this._occupe = false;
    this.shadowRoot.addEventListener("click", (e) => this._clic(e));
    this.shadowRoot.addEventListener("change", (e) => this._changement(e));
  }

  set hass(hass) { this._hass = hass; if (!this._dessine) this._dessiner(); }
  set donnees(d) {
    if (this._d && d && this._d.session.statut !== d.session.statut) { this._champs = null; this._confirmer = null; }
    this._d = d;
    this._dessiner();
  }
  set lienPanneau(v) { this._lien = v; }

  t(cle, vars) { return traduire(this._hass, cle, vars); }
  _ws(type, extra = {}) { return this._hass.callWS({ type: `${DOMAINE}/${type}`, ...extra }); }

  _initChamps() {
    const d = this._d;
    const source = d.session.statut !== "inactif" ? d.session.retour : d.brouillon?.retour;
    const retour = versChamps(source);
    if (!retour.date) {
      retour.date = versChamps(new Date(Date.now() + 7 * 86400000).toISOString()).date;
      retour.heure = d.heure_retour || "00:00";
    }
    const depart = versChamps(d.brouillon?.depart);
    this._mode = depart.date ? "programmer" : "maintenant";
    // Départ programmé proposé par défaut : demain à 8 h
    const demain = versChamps(new Date(Date.now() + 86400000).toISOString()).date;
    this._champs = { rDate: retour.date, rHeure: retour.heure, dDate: depart.date || demain, dHeure: depart.heure || "08:00" };
    this._apercu();
  }

  get _retourIso() { return depuisChamps(this._champs.rDate, this._champs.rHeure); }
  get _departIso() { return this._mode === "programmer" ? depuisChamps(this._champs.dDate, this._champs.dHeure) : null; }

  async _apercu() {
    const iso = this._retourIso;
    if (!iso || !this._hass) return;
    try {
      this._reprises = (await this._ws("apercu", { retour: iso })).reprises;
    } catch (e) { this._reprises = null; }
    this._dessiner();
  }

  async _action(type, extra = {}) {
    if (this._occupe) return;
    this._occupe = true;
    this._erreur = null;
    this._dessiner();
    try {
      this._d = await this._ws(type, extra);
      this._champs = null;
      this._confirmer = null;
      this.dispatchEvent(new CustomEvent("pa-maj", { bubbles: true, composed: true }));
    } catch (err) {
      this._erreur = texteErreur(this._hass, err);
    }
    this._occupe = false;
    this._dessiner();
  }

  _clic(e) {
    const b = e.target.closest("[data-a]");
    if (!b) return;
    const a = b.dataset.a;
    if (a === "mode") { this._mode = b.dataset.v; this._dessiner(); return; }
    if (a === "plus") {
      const base = new Date();
      base.setDate(base.getDate() + Number(b.dataset.v));
      this._champs.rDate = versChamps(base.toISOString()).date;
      this._confirmer = null;
      this._apercu();
      return;
    }
    if (a === "preparer") { this.dispatchEvent(new CustomEvent("pa-preparer", { bubbles: true, composed: true })); return; }
    if (["activer", "prolonger"].includes(a)) {
      const probleme = this._verifier(a === "activer");
      if (probleme) { this._erreur = this.t(probleme); this._confirmer = null; this._dessiner(); return; }
    }
    if (["activer", "revenir", "annuler", "prolonger"].includes(a) && this._confirmer !== a) {
      this._confirmer = a; this._dessiner(); return;
    }
    if (a === "activer") this._action("activer", { retour: this._retourIso, depart: this._departIso });
    else if (a === "prolonger") this._action("prolonger", { retour: this._retourIso });
    else if (a === "revenir") this._action("revenir");
    else if (a === "annuler") this._action("annuler");
    else if (a === "garde") this._action("garde", { actif: !this._d.garde_volets });
    else if (a === "non") { this._confirmer = null; this._dessiner(); }
  }

  // Mêmes contrôles que le serveur, avant de demander la confirmation
  _verifier(avecDepart) {
    const retour = this._retourIso ? new Date(this._retourIso).getTime() : NaN;
    if (Number.isNaN(retour)) return "err.retour_manquant";
    if (retour <= Date.now() + 60000) return "err.retour_passe";
    if (retour - Date.now() > 366 * 86400000) return "err.retour_trop_loin";
    const depart = avecDepart && this._departIso ? new Date(this._departIso).getTime() : null;
    if (depart && depart >= retour) return "err.depart_apres_retour";
    return null;
  }

  _texteDuree() {
    const retour = this._retourIso ? new Date(this._retourIso).getTime() : NaN;
    if (Number.isNaN(retour) || retour <= Date.now()) return "";
    const debut = this._mode === "programmer" && this._departIso ? new Date(this._departIso).getTime() : Date.now();
    const jours = Math.ceil((retour - debut) / 86400000);
    return jours >= 1 ? this.t("duree", { n: jours }) : this.t("duree_heures");
  }

  _changement(e) {
    const c = e.target.dataset.c;
    if (!c || !this._champs) return;
    this._champs[c] = e.target.value;
    this._confirmer = null;
    this._erreur = null;
    if (c.startsWith("r")) this._apercu(); else this._dessiner();
  }

  _resumeCategories() {
    const d = this._d;
    const morceaux = CATEGORIES.filter(([c]) => d.categories?.[c]).map(([c]) => `${esc(this.t(`cat.${c}`))} (${d.categories[c]})`);
    const l = d.liaisons || {};
    if (l.volets_intelligents) morceaux.push("volets_intelligents");
    if (l.alarme) morceaux.push(this.t("alarme"));
    if (l.simulateur) morceaux.push("Lights Simulator");
    return morceaux.join(" · ");
  }

  _listeReprises(reprises) {
    if (!reprises || !reprises.length) return `<div class="phrase">${esc(this.t("aucune_reprise"))}</div>`;
    const ic = Object.fromEntries(CATEGORIES.map(([c, i]) => [c, i]));
    return `<div>${reprises.map((r) => `<div class="ligne"><span><ha-icon icon="${esc(ic[r.categorie] || "mdi:restart")}"></ha-icon>${esc(r.nom)}</span>
      <span class="q">${esc(formatDate(this._hass, r.quand))}</span></div>`).join("")}</div>`;
  }

  _boutonConfirme(action, libelle, classe) {
    const conf = this._confirmer === action;
    return `<button class="btn ${esc(classe)}" data-a="${esc(action)}" ${this._occupe ? "disabled" : ""}>${esc(conf ? this.t("confirmer") : libelle)}</button>
      ${conf ? `<button class="btn" data-a="non">${esc(this.t("annuler"))}</button>` : ""}`;
  }

  _champsRetour(raccourcis = false) {
    const c = this._champs;
    const duree = this._texteDuree();
    return `<div class="deux"><label class="champ">${esc(this.t("date_retour"))}<input type="date" data-c="rDate" value="${esc(c.rDate)}"></label>
      <label class="champ">${esc(this.t("heure_retour"))}<input type="time" data-c="rHeure" value="${esc(c.rHeure)}"></label></div>
      ${raccourcis ? `<div class="puces">${esc(this.t("raccourcis"))} <button data-a="plus" data-v="3">${esc(this.t("plus_3j"))}</button>
        <button data-a="plus" data-v="7">${esc(this.t("plus_1s"))}</button><button data-a="plus" data-v="14">${esc(this.t("plus_2s"))}</button></div>` : ""}
      ${duree ? `<div class="duree">${esc(duree)}</div>` : ""}`;
  }

  _dessiner() {
    if (!this._hass) return;
    this._dessine = true;
    const d = this._d;
    if (!d) { this.shadowRoot.innerHTML = `<style>${STYLE}</style><div>${esc(this.t("chargement"))}</div>`; return; }
    if (!this._champs) this._initChamps();
    const s = d.session;
    const err = this._erreur ? `<div class="erreur">${esc(this._erreur)}</div>` : "";
    let corps = "";

    if (s.statut === "inactif") {
      const c = this._champs;
      const vide = !d.n_elements;
      corps = `
        <div class="seg"><button data-a="mode" data-v="maintenant" class="${this._mode === "maintenant" ? "on" : ""}">${esc(this.t("maintenant"))}</button>
          <button data-a="mode" data-v="programmer" class="${this._mode === "programmer" ? "on" : ""}">${esc(this.t("programmer"))}</button></div>
        ${this._mode === "programmer" ? `<div class="deux"><label class="champ">${esc(this.t("depart"))}<input type="date" data-c="dDate" value="${esc(c.dDate)}"></label>
          <label class="champ">${esc(this.t("heure"))}<input type="time" data-c="dHeure" value="${esc(c.dHeure)}"></label></div>` : ""}
        ${this._champsRetour(true)}
        <div class="titre-bloc">${esc(this.t("reprises_calc"))}</div>
        ${this._listeReprises(this._reprises)}
        <div class="titre-bloc">${esc(this.t("ce_qui_va"))}</div>
        <div class="phrase">${vide ? esc(this.t(this._lien ? "liste_vide_court" : "commencer_desc")) : esc(this._resumeCategories())}</div>
        ${err}
        ${vide ? (this._lien ? `<a class="lien" href="/protocole-absent"><ha-icon icon="mdi:format-list-checks"></ha-icon>${esc(this.t("preparer"))}</a>`
            : `<button class="btn bleu" data-a="preparer"><ha-icon icon="mdi:magnify-scan"></ha-icon>${esc(this.t("commencer"))}</button>`)
          : this._boutonConfirme("activer", this._mode === "programmer" ? this.t("programmer_depart") : this.t("activer"), "rouge")}`;
    } else if (s.statut === "programme") {
      corps = `
        <div class="etat"><div class="ic orange"><ha-icon icon="mdi:calendar-clock"></ha-icon></div>
          <div><div class="t">${esc(this.t("depart_le", { d: formatDate(this._hass, s.depart) }))}</div>
          <div class="s">${esc(this.t("retour_le", { d: formatDate(this._hass, s.retour) }))}</div></div></div>
        <div class="titre-bloc">${esc(this.t("reprises_calc"))}</div>${this._listeReprises(d.reprises)}
        ${this._champsRetour()}${err}
        ${this._boutonConfirme("prolonger", this.t("maj_retour"), "bleu")}
        ${this._boutonConfirme("annuler", this.t("annuler_depart"), "")}`;
    } else {
      const jours = joursAvant(s.retour);
      const infos = [
        ["mdi:power-plug-off-outline", this.t("elements_coupes", { n: s.coupes.length - s.reprises_faites.length })],
        d.reprises?.length ? ["mdi:restart", this.t("prochaine", { n: d.reprises[0].nom, d: formatDate(this._hass, d.reprises[0].quand) })] : null,
        s.volets_refermes.length ? ["mdi:window-shutter-alert", this.t("volets_refermes", { n: s.volets_refermes.length })] : null,
        s.n_messages ? ["mdi:email-lock-outline", this.t("messages_retenus", { n: s.n_messages })] : null,
        s.alarme.length ? ["mdi:alarm-light", this.t("alarme_declenchee", { n: s.alarme.length })] : null,
        s.erreurs.length ? ["mdi:alert-circle-outline", this.t("erreurs", { n: s.erreurs.length })] : null,
      ].filter(Boolean);
      corps = `
        <div class="etat"><div class="ic rouge"><ha-icon icon="mdi:home-lock"></ha-icon></div>
          <div><div class="t">${esc(this.t("absent_jusqu", { d: formatDate(this._hass, s.retour) }))}</div>
          <div class="s">${esc(this.t("j_moins", { n: jours }))}${s.par ? " · " + esc(this.t("par", { p: s.par })) : ""}</div></div></div>
        <div class="infos">${infos.map(([i, t]) => `<div><ha-icon icon="${esc(i)}"></ha-icon><span>${esc(t)}</span></div>`).join("")}</div>
        <div class="sw ${d.garde_volets ? "on" : ""}" data-a="garde" role="switch" aria-checked="${!!d.garde_volets}" tabindex="0">
          <span><div>${esc(this.t("garde_carte"))}</div><div class="s">${esc(this.t("garde_carte_desc"))}</div></span><i></i></div>
        <div class="titre-bloc">${esc(this.t("nouvelle_date"))}</div>
        ${this._champsRetour()}${err}
        ${this._boutonConfirme("prolonger", this.t("maj_retour"), "bleu")}
        ${this._confirmer === "revenir" ? `<div class="phrase">${esc(this.t("confirm_retour"))}</div>` : ""}
        ${this._boutonConfirme("revenir", this.t("retour_anticipe"), "")}`;
    }
    this.shadowRoot.innerHTML = `<style>${STYLE}</style><div class="pile">${corps}</div>`;
  }
}

if (!customElements.get("protocole-absent-depart")) customElements.define("protocole-absent-depart", ProtocoleAbsentDepart);
