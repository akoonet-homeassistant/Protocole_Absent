// Protocole Absent — partir, suivre et revenir. Partagé par la carte et l'onglet Absence du panneau.

const VERSION_URL = new URL(import.meta.url).search;
const { CATEGORIES, THEME, STYLE_FRISE, esc, frise, traduire, formatDate, joursAvant, versChamps, depuisChamps, texteErreur } =
  await import(`./i18n.js${VERSION_URL}`);

const DOMAINE = "protocole_absent";
const RACCOURCIS = [["3", "dans_3j"], ["7", "dans_1s"], ["14", "dans_2s"]];

const STYLE = `
  :host { display: block; ${THEME} color: var(--pa-texte); font-family: var(--ha-font-family-body, Roboto, system-ui, sans-serif); }
  * { box-sizing: border-box; }
  ha-icon { --mdc-icon-size: 20px; }
  .pile { display: flex; flex-direction: column; gap: 16px; }
  .titre-bloc { font-size: 12px; font-weight: 600; letter-spacing: .06em; text-transform: uppercase; color: var(--pa-gris); margin-bottom: -8px; }
  .choix { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 8px; }
  .choix button { min-height: 52px; border-radius: 14px; border: 1px solid var(--pa-trait); background: var(--pa-carte); color: var(--pa-texte);
    font: inherit; font-size: 15px; font-weight: 500; cursor: pointer; display: inline-flex; align-items: center; justify-content: center; gap: 6px; transition: background .15s, border-color .15s; }
  .choix button.on { border: 2px solid var(--pa-bleu); background: var(--pa-teinte-bleu); color: var(--pa-bleu); }
  .resume { font-size: 13px; color: var(--pa-gris); line-height: 1.6; }
  .resume b { color: var(--pa-texte); font-weight: 500; }
  .resume button { border: 0; background: none; padding: 0; color: var(--pa-bleu); font: inherit; font-weight: 500; cursor: pointer; }
  .deux { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 10px; }
  .champ { display: flex; flex-direction: column; gap: 4px; font-size: 12px; color: var(--pa-gris); font-weight: 500; }
  input { min-height: 46px; border: 1px solid var(--pa-trait); border-radius: 12px; padding: 0 12px; font: inherit; font-size: 16px; width: 100%;
    background: var(--pa-carte); color: var(--pa-texte); }
  .tuiles { display: flex; flex-wrap: wrap; gap: 6px; }
  .tuile { display: inline-flex; align-items: center; gap: 6px; padding: 4px 12px 4px 4px; border-radius: 999px; background: var(--pa-doux); font-size: 13px; color: var(--pa-gris); }
  .tuile b { font-size: 14px; font-weight: 600; color: var(--pa-texte); }
  .tuile .rond { width: 28px; height: 28px; border-radius: 50%; display: flex; align-items: center; justify-content: center; } .tuile ha-icon { --mdc-icon-size: 16px; }
  .rond.jaune { background: color-mix(in srgb, #f4b400 22%, transparent); color: #b88600; } .rond.gris { background: var(--pa-carte); color: var(--pa-gris); }
  .rond.bleu { background: var(--pa-teinte-bleu); color: var(--pa-bleu); } .rond.orange { background: var(--pa-teinte-orange); color: var(--pa-orange); }
  .rond.violet { background: color-mix(in srgb, #8e44ad 18%, transparent); color: #8e44ad; } .rond.rouge { background: var(--pa-teinte-rouge); color: var(--pa-rouge); }
  .rond.vert { background: var(--pa-teinte-vert); color: var(--pa-vert); }
  .btn { min-height: 54px; width: 100%; padding: 0 16px; border-radius: 16px; border: 1px solid var(--pa-trait); background: var(--pa-carte);
    color: var(--pa-texte); font: inherit; font-size: 16px; font-weight: 500; display: inline-flex; align-items: center; justify-content: center; gap: 8px; cursor: pointer; }
  .btn.rouge { background: var(--pa-rouge); border-color: var(--pa-rouge); color: #fff; } .btn.bleu { background: var(--pa-bleu); border-color: var(--pa-bleu); color: #fff; }
  .btn.discret { border: 0; background: none; color: var(--pa-gris); min-height: 40px; font-size: 14px; }
  .btn:disabled { opacity: .5; cursor: default; }
  .heros { display: flex; align-items: center; gap: 16px; padding: 16px; border-radius: 18px; }
  .heros.rouge { background: var(--pa-teinte-rouge); } .heros.orange { background: var(--pa-teinte-orange); } .heros.bleu { background: var(--pa-teinte-bleu); }
  .heros.bleu .gros { color: var(--pa-bleu); }
  .heros .gros { width: 72px; height: 72px; border-radius: 50%; flex: none; display: flex; flex-direction: column; align-items: center; justify-content: center; background: var(--pa-carte); }
  .heros .gros b { font-size: 26px; font-weight: 600; line-height: 1; } .heros .gros small { font-size: 11px; color: var(--pa-gris); margin-top: 2px; }
  .heros.rouge .gros b { color: var(--pa-rouge); } .heros.orange .gros { color: var(--pa-orange); }
  .heros .t { font-size: 16px; font-weight: 500; } .heros .s { font-size: 13px; color: var(--pa-gris); margin-top: 2px; }
  .barre { height: 6px; border-radius: 3px; background: color-mix(in srgb, var(--pa-texte) 10%, transparent); margin-top: 10px; overflow: hidden; }
  .barre i { display: block; height: 100%; background: var(--pa-rouge); border-radius: 3px; }
  .puces { display: flex; flex-wrap: wrap; gap: 6px; }
  .puce { display: inline-flex; align-items: center; gap: 5px; font-size: 12px; padding: 5px 10px; border-radius: 999px; background: var(--pa-doux); color: var(--pa-texte); }
  .puce.orange { background: var(--pa-teinte-orange); } .puce.rouge { background: var(--pa-teinte-rouge); color: var(--pa-rouge); }
  .puce ha-icon { --mdc-icon-size: 15px; }
  .erreur { background: var(--pa-teinte-rouge); color: var(--pa-rouge); border-radius: 12px; padding: 10px 12px; font-size: 13px; }
  .sw { display: flex; align-items: center; justify-content: space-between; gap: 12px; cursor: pointer; font-size: 14px; padding: 12px 14px; border-radius: 14px; background: var(--pa-doux); }
  .sw .s { font-size: 12px; color: var(--pa-gris); }
  .sw i { width: 44px; height: 26px; border-radius: 13px; background: color-mix(in srgb, var(--pa-texte) 25%, transparent); position: relative; flex: none; }
  .sw i::after { content: ""; position: absolute; top: 3px; left: 3px; width: 20px; height: 20px; border-radius: 50%; background: #fff; transition: left .15s; box-shadow: 0 1px 2px rgba(0,0,0,.25); }
  .sw.on i { background: var(--pa-bleu); } .sw.on i::after { left: 21px; }
  .confirm { font-size: 13px; color: var(--pa-gris); text-align: center; line-height: 1.5; }
  a.lien { color: var(--pa-bleu); font-size: 14px; text-decoration: none; display: inline-flex; align-items: center; gap: 6px; justify-content: center; }
  .vide { display: flex; flex-direction: column; align-items: center; gap: 12px; text-align: center; padding: 10px 0; }
  .vide .rond { width: 64px; height: 64px; } .vide ha-icon { --mdc-icon-size: 32px; }
  ${STYLE_FRISE}
`;

class ProtocoleAbsentDepart extends HTMLElement {
  constructor() {
    super();
    this.attachShadow({ mode: "open" });
    this._champs = null;
    this._confirmer = null;
    this._erreur = null;
    this._reprises = null;
    this._occupe = false;
    this._detail = false;
    this._programmer = false;
    this._changer = false;
    this.shadowRoot.addEventListener("click", (e) => this._clic(e));
    this.shadowRoot.addEventListener("change", (e) => this._changement(e));
    this.shadowRoot.addEventListener("keydown", (e) => {
      if ((e.key === "Enter" || e.key === " ") && e.target.getAttribute?.("role") === "switch") { e.preventDefault(); e.target.click(); }
    });
  }

  set hass(hass) { this._hass = hass; if (!this._dessine) this._dessiner(); }
  set donnees(d) {
    if (this._d && d && this._d.session.statut !== d.session.statut) {
      this._champs = null; this._confirmer = null; this._changer = false; this._detail = false;
    }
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
    this._programmer = !!depart.date;
    const demain = versChamps(new Date(Date.now() + 86400000).toISOString()).date;
    this._champs = { rDate: retour.date, rHeure: retour.heure, dDate: depart.date || demain, dHeure: depart.heure || "08:00" };
    if (d.session.statut === "inactif") this._apercu();
  }

  get _retourIso() { return depuisChamps(this._champs.rDate, this._champs.rHeure); }
  get _departIso() { return this._programmer ? depuisChamps(this._champs.dDate, this._champs.dHeure) : null; }
  get _jours() {
    const r = this._retourIso ? new Date(this._retourIso).getTime() : NaN;
    const debut = this._departIso ? new Date(this._departIso).getTime() : Date.now();
    return Number.isNaN(r) ? 0 : Math.max(0, Math.ceil((r - debut) / 86400000));
  }
  _raccourciActif() {
    for (const [n] of RACCOURCIS) {
      if (versChamps(new Date(Date.now() + Number(n) * 86400000).toISOString()).date === this._champs.rDate) return n;
    }
    return null;
  }

  async _apercu() {
    const iso = this._retourIso;
    if (!iso || !this._hass) return;
    try { this._reprises = (await this._ws("apercu", { retour: iso })).reprises; } catch (e) { this._reprises = null; }
    this._dessiner();
  }

  async _action(type, extra = {}) {
    if (this._occupe) return;
    this._occupe = true;
    this._erreur = null;
    this._dessiner();
    try {
      this._d = await this._ws(type, extra);
      this._champs = null; this._confirmer = null; this._changer = false; this._detail = false;
      this.dispatchEvent(new CustomEvent("pa-maj", { bubbles: true, composed: true }));
    } catch (err) {
      this._erreur = texteErreur(this._hass, err);
    }
    this._occupe = false;
    this._dessiner();
  }

  _verifier(avecDepart) {
    const retour = this._retourIso ? new Date(this._retourIso).getTime() : NaN;
    if (Number.isNaN(retour)) return "err.retour_manquant";
    if (retour <= Date.now() + 60000) return "err.retour_passe";
    if (retour - Date.now() > 366 * 86400000) return "err.retour_trop_loin";
    const depart = avecDepart && this._departIso ? new Date(this._departIso).getTime() : null;
    if (depart && depart >= retour) return "err.depart_apres_retour";
    return null;
  }

  _clic(e) {
    const b = e.target.closest("[data-a]");
    if (!b) return;
    const a = b.dataset.a;
    if (a === "plus") {
      this._champs.rDate = versChamps(new Date(Date.now() + Number(b.dataset.v) * 86400000).toISOString()).date;
      this._detail = false; this._confirmer = null; this._erreur = null;
      if (this._d.session.statut === "inactif") this._apercu();
      this._dessiner();
      return;
    }
    if (a === "detail") { this._detail = true; this._dessiner(); return; }
    if (a === "programmer") { this._programmer = !this._programmer; this._confirmer = null; this._erreur = null; this._dessiner(); return; }
    if (a === "changer") { this._changer = !this._changer; this._confirmer = null; this._dessiner(); return; }
    if (a === "preparer") { this.dispatchEvent(new CustomEvent("pa-preparer", { bubbles: true, composed: true })); return; }
    if (a === "garde") { this._action("garde", { actif: !this._d.garde_volets }); return; }
    if (a === "non") { this._confirmer = null; this._dessiner(); return; }
    if (["activer", "prolonger"].includes(a)) {
      const probleme = this._verifier(a === "activer");
      if (probleme) { this._erreur = this.t(probleme); this._confirmer = null; this._dessiner(); return; }
    }
    if (["activer", "revenir", "annuler", "prolonger"].includes(a) && this._confirmer !== a) { this._confirmer = a; this._dessiner(); return; }
    if (a === "activer") this._action("activer", { retour: this._retourIso, depart: this._departIso });
    else if (a === "prolonger") this._action("prolonger", { retour: this._retourIso });
    else if (a === "revenir") this._action("revenir");
    else if (a === "annuler") this._action("annuler");
  }

  _changement(e) {
    const c = e.target.dataset.c;
    if (!c || !this._champs) return;
    this._champs[c] = e.target.value;
    this._confirmer = null; this._erreur = null;
    if (c.startsWith("r") && this._d.session.statut === "inactif") this._apercu(); else this._dessiner();
  }

  // ---------------------------------------------------------------- morceaux

  _choixRetour() {
    const actif = this._raccourciActif();
    const detail = this._detail || !actif;
    return `<div class="choix">${RACCOURCIS.map(([n, cle]) => `<button data-a="plus" data-v="${esc(n)}" class="${actif === n && !this._detail ? "on" : ""}">${esc(this.t(cle))}</button>`).join("")}
      <button data-a="detail" class="${detail ? "on" : ""}"><ha-icon icon="mdi:calendar-month-outline"></ha-icon>${esc(this.t("autre_date"))}</button></div>
      ${detail ? `<div class="deux"><label class="champ">${esc(this.t("date_retour"))}<input type="date" data-c="rDate" value="${esc(this._champs.rDate)}"></label>
        <label class="champ">${esc(this.t("heure_retour"))}<input type="time" data-c="rHeure" value="${esc(this._champs.rHeure)}"></label></div>` : ""}`;
  }

  _tuiles() {
    const d = this._d;
    const cats = CATEGORIES.filter(([c]) => d.categories?.[c]);
    const liaisons = [
      d.liaisons?.alarme ? ["mdi:shield-lock-outline", "rouge", this.t("alarme")] : null,
      d.liaisons?.simulateur ? ["mdi:home-lightbulb-outline", "jaune", "Simulation"] : null,
    ].filter(Boolean);
    if (!cats.length && !liaisons.length) return "";
    return `<div class="tuiles">${cats.map(([c, i, coul]) => `<div class="tuile"><span class="rond ${esc(coul)}"><ha-icon icon="${esc(i)}"></ha-icon></span>
        <b>${esc(d.categories[c])}</b><span>${esc(this.t(`cat.${c}`))}</span></div>`).join("")}
      ${liaisons.map(([i, coul, nom]) => `<div class="tuile"><span class="rond ${esc(coul)}"><ha-icon icon="${esc(i)}"></ha-icon></span><span>${esc(nom)}</span></div>`).join("")}</div>`;
  }

  _bouton(action, libelle, classe) {
    const conf = this._confirmer === action;
    return `${conf && action === "revenir" ? `<div class="confirm">${esc(this.t("confirm_retour"))}</div>` : ""}
      <button class="btn ${esc(classe)}" data-a="${esc(action)}" ${this._occupe ? "disabled" : ""}>${esc(conf ? (action === "activer" ? this.t("confirmer_depart") : this.t("confirmer")) : libelle)}</button>
      ${conf ? `<button class="btn discret" data-a="non">${esc(this.t("annuler"))}</button>` : ""}`;
  }

  _vueInactif() {
    const d = this._d;
    const err = this._erreur ? `<div class="erreur">${esc(this._erreur)}</div>` : "";
    if (!d.n_elements) {
      return `<div class="vide"><span class="rond bleu"><ha-icon icon="mdi:bag-suitcase-outline"></ha-icon></span>
        <div class="resume">${esc(this.t(this._lien ? "liste_vide_court" : "commencer_desc"))}</div>
        ${this._lien ? `<a class="lien" href="/protocole-absent"><ha-icon icon="mdi:format-list-checks"></ha-icon>${esc(this.t("preparer"))}</a>`
          : `<button class="btn bleu" data-a="preparer"><ha-icon icon="mdi:magnify-scan"></ha-icon>${esc(this.t("commencer"))}</button>`}</div>`;
    }
    const c = this._champs;
    const libelle = this._programmer ? this.t("programmer_n", { d: formatDate(this._hass, this._departIso) }) : this.t("partir_n", { n: this._jours });
    return `<div class="titre-bloc">${esc(this.t("je_rentre"))}</div>${this._choixRetour()}
      <div class="resume"><b>${esc(this.t("resume_retour", { d: formatDate(this._hass, this._retourIso) }))}</b> ·
        ${esc(this._programmer ? this.t("depart_court", { d: formatDate(this._hass, this._departIso) }) : this.t("depart_maintenant"))} ·
        <button data-a="programmer">${esc(this.t(this._programmer ? "partir_maintenant_lien" : "programmer_lien"))}</button></div>
      ${this._programmer ? `<div class="deux"><label class="champ">${esc(this.t("depart"))}<input type="date" data-c="dDate" value="${esc(c.dDate)}"></label>
        <label class="champ">${esc(this.t("heure"))}<input type="time" data-c="dHeure" value="${esc(c.dHeure)}"></label></div>` : ""}
      ${this._tuiles()}
      <div class="titre-bloc">${esc(this.t("votre_sejour"))}</div>
      ${frise(this._hass, d, this._reprises, this._retourIso, this._departIso)}
      ${err}${this._bouton("activer", libelle, "rouge")}`;
  }

  _vueProgramme() {
    const s = this._d.session;
    const err = this._erreur ? `<div class="erreur">${esc(this._erreur)}</div>` : "";
    return `<div class="heros orange"><div class="gros"><ha-icon icon="mdi:calendar-clock" style="--mdc-icon-size:34px"></ha-icon></div>
        <div><div class="t">${esc(this.t("depart_le", { d: formatDate(this._hass, s.depart) }))}</div>
        <div class="s">${esc(this.t("retour_le", { d: formatDate(this._hass, s.retour) }))}</div></div></div>
      ${this._tuiles()}
      <div class="titre-bloc">${esc(this.t("votre_sejour"))}</div>
      ${frise(this._hass, this._d, this._d.reprises, s.retour, s.depart)}
      ${this._blocChanger()}${err}
      ${this._bouton("annuler", this.t("annuler_depart"), "")}`;
  }

  _blocChanger() {
    if (!this._changer) return `<button class="btn" data-a="changer"><ha-icon icon="mdi:calendar-edit"></ha-icon>${esc(this.t("changer_retour"))}</button>`;
    return `<div class="titre-bloc">${esc(this.t("nouvelle_date"))}</div>${this._choixRetour()}
      ${this._bouton("prolonger", this.t("maj"), "bleu")}`;
  }

  _vueAbsent() {
    const d = this._d;
    const s = d.session;
    const debut = new Date(s.debut || Date.now()).getTime();
    const fin = new Date(s.retour).getTime();
    const avance = Math.min(100, Math.max(0, Math.round(((Date.now() - debut) / Math.max(1, fin - debut)) * 100)));
    const err = this._erreur ? `<div class="erreur">${esc(this._erreur)}</div>` : "";
    const puces = [
      s.volets_refermes.length ? ["mdi:window-shutter-alert", this.t("volets_refermes", { n: s.volets_refermes.length }), "orange"] : null,
      s.n_messages ? ["mdi:email-lock-outline", this.t("messages_retenus", { n: s.n_messages }), ""] : null,
      s.alarme.length ? ["mdi:alarm-light", this.t("alarme_declenchee", { n: s.alarme.length }), "rouge"] : null,
      s.erreurs.length ? ["mdi:alert-circle-outline", this.t("erreurs", { n: s.erreurs.length }), "rouge"] : null,
    ].filter(Boolean);
    const jours = joursAvant(s.retour);
    const heros = s.attente
      ? `<div class="heros bleu"><div class="gros"><ha-icon icon="mdi:account-clock-outline" style="--mdc-icon-size:34px"></ha-icon></div>
        <div style="flex:1;min-width:0"><div class="t">${esc(this.t("titre_attente"))}</div>
        <div class="s">${esc(this.t("attente_depuis", { d: formatDate(this._hass, s.attente) }))}</div></div></div>`
      : `<div class="heros rouge"><div class="gros"><b>${esc(jours)}</b><small>${esc(this.t("jours_court"))}</small></div>
        <div style="flex:1;min-width:0"><div class="t">${esc(this.t("absent_jusqu", { d: formatDate(this._hass, s.retour) }))}</div>
        ${s.par ? `<div class="s">${esc(this.t("par", { p: s.par }))}</div>` : ""}
        <div class="barre" role="progressbar" aria-valuenow="${Number(avance)}" aria-valuemin="0" aria-valuemax="100"><i style="width:${Number(avance)}%"></i></div></div></div>`;
    return `${heros}
      ${puces.length ? `<div class="puces">${puces.map(([i, t, c]) => `<span class="puce ${esc(c)}"><ha-icon icon="${esc(i)}"></ha-icon>${esc(t)}</span>`).join("")}</div>` : ""}
      ${this._tuiles()}
      <div class="titre-bloc">${esc(this.t("votre_sejour"))}</div>
      ${frise(this._hass, d, d.reprises, s.retour, null)}
      <div class="sw ${d.garde_volets ? "on" : ""}" data-a="garde" role="switch" aria-checked="${d.garde_volets ? "true" : "false"}" tabindex="0">
        <span><div>${esc(this.t("garde_carte"))}</div><div class="s">${esc(this.t("garde_carte_desc"))}</div></span><i></i></div>
      ${this._blocChanger()}${err}
      ${this._bouton("revenir", this.t("je_suis_rentre"), "")}`;
  }

  _dessiner() {
    if (!this._hass) return;
    this._dessine = true;
    const d = this._d;
    if (!d) { this.shadowRoot.innerHTML = `<style>${STYLE}</style><div>${esc(this.t("chargement"))}</div>`; return; }
    if (!this._champs) this._initChamps();
    const statut = d.session.statut;
    const corps = statut === "inactif" ? this._vueInactif() : statut === "programme" ? this._vueProgramme() : this._vueAbsent();
    this.shadowRoot.innerHTML = `<style>${STYLE}</style><div class="pile">${corps}</div>`;
  }
}

if (!customElements.get("protocole-absent-depart")) customElements.define("protocole-absent-depart", ProtocoleAbsentDepart);
