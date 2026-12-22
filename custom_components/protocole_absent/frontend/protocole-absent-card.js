/* Protocole Absent — carte du tableau de bord : compte à rebours et fenêtre de départ / retour.
   Déclarée comme ressource Lovelace par l'intégration (aucune ressource à ajouter à la main). */

const VERSION_URL = new URL(import.meta.url).search;
const { THEME, esc, langue, traduire, formatDate, joursAvant } = await import(`./i18n.js${VERSION_URL}`);
await import(`./protocole-absent-depart.js${VERSION_URL}`);

const ENTITE_STATUT = "sensor.protocole_absent_statut";

const STYLE = `
  :host { display: block; ${THEME} }
  ha-card { cursor: pointer; color: var(--pa-texte); padding: 14px; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 4px; text-align: center;
    min-height: 112px; height: 100%; box-sizing: border-box; transition: background .2s; overflow: hidden; }
  ha-card.actif { background: var(--pa-rouge); color: #fff; }
  ha-card.programme { background: var(--pa-teinte-orange); }
  .rond { width: 44px; height: 44px; border-radius: 50%; display: flex; align-items: center; justify-content: center; background: var(--pa-teinte-vert); color: var(--pa-vert); }
  ha-card.vide .rond { background: var(--pa-fond); color: var(--pa-gris); }
  .rond ha-icon { --mdc-icon-size: 26px; }
  ha-card.programme .rond { background: var(--pa-carte); color: var(--pa-orange); }
  ha-card.attente { background: var(--pa-teinte-bleu); }
  ha-card.attente .rond { background: var(--pa-carte); color: var(--pa-bleu); }
  .compte { font-size: 30px; font-weight: 600; line-height: 1; }
  .nom { font-size: 15px; font-weight: 500; } .sous { font-size: 12px; color: var(--pa-gris); line-height: 1.35; }
  ha-card.actif .sous { color: #fff; opacity: .92; }
  .barre { width: 80%; height: 5px; border-radius: 3px; background: rgba(255,255,255,.35); overflow: hidden; margin: 4px 0 2px; }
  .barre i { display: block; height: 100%; background: #fff; border-radius: 3px; }
  dialog { border: 0; padding: 0; width: min(480px, 100vw); max-height: min(92vh, 900px); margin: auto auto 0; border-radius: 22px 22px 0 0;
    background: var(--pa-carte); color: var(--pa-texte); box-shadow: 0 -8px 40px rgba(0,0,0,.3); }
  @media (min-width: 700px) { dialog { margin: auto; border-radius: 22px; } }
  dialog::backdrop { background: rgba(0,0,0,.45); }
  .poignee { width: 40px; height: 4px; border-radius: 2px; background: var(--pa-trait); margin: 10px auto 0; }
  .tete { display: flex; align-items: center; gap: 8px; padding: 8px 12px 4px 20px; }
  .tete h2 { flex: 1; margin: 0; font-size: 19px; font-weight: 500; } .tete h2:focus { outline: none; }
  .tete button { width: 44px; height: 44px; border: 0; border-radius: 22px; background: transparent; color: inherit; cursor: pointer; }
  .tete button:focus:not(:focus-visible) { outline: none; }
  .corps { padding: 6px 20px 8px; }
  .pied { display: flex; justify-content: center; padding: 4px 20px calc(16px + env(safe-area-inset-bottom)); }
  .pied a { color: var(--pa-bleu); text-decoration: none; font-size: 14px; display: inline-flex; gap: 6px; align-items: center; }
`;

class ProtocoleAbsentCard extends HTMLElement {
  constructor() {
    super();
    this.attachShadow({ mode: "open" });
    this._config = {};
    this._d = null;
    this._cle = null;
  }

  static getStubConfig() { return {}; }
  static getConfigElement() { return document.createElement("protocole-absent-card-editor"); }
  setConfig(config) { this._config = { ...(config || {}) }; this._dessiner(); }
  getCardSize() { return 2; }
  getGridOptions() { return { columns: 6, rows: 2, min_columns: 3 }; }

  set hass(hass) {
    this._hass = hass;
    const etat = hass.states[ENTITE_STATUT];
    const cle = etat ? `${etat.state}|${etat.last_updated}` : "";
    if (cle !== this._cle || !this._d) {
      this._cle = cle;
      this._charger();
    }
    const dep = this.shadowRoot.querySelector("protocole-absent-depart");
    if (dep) dep.hass = hass;
  }

  t(cle, vars) { return traduire(this._hass, cle, vars); }

  async _charger() {
    if (!this._hass || this._chargement) return;
    this._chargement = true;
    try {
      this._d = await this._hass.callWS({ type: "protocole_absent/carte" });
      this._erreur = null;
    } catch (err) {
      this._erreur = err?.message || String(err);
    }
    this._chargement = false;
    this._dessiner();
  }

  _ouvrir() {
    const dialog = this.shadowRoot.querySelector("dialog");
    if (!dialog || !this._d) return;
    const dep = document.createElement("protocole-absent-depart");
    dep.lienPanneau = true;
    dep.hass = this._hass;
    dep.donnees = this._d;
    dep.addEventListener("pa-maj", () => this._charger());
    dialog.querySelector(".corps").replaceChildren(dep);
    dialog.showModal();
  }

  _contenu() {
    const d = this._d;
    const nom = this._config.name;
    const contenu = { classe: "vide", haut: { icone: "mdi:home-outline" }, nom: nom || this.t("titre_vide"), sous: this.t("choisir_retour"), avance: null };
    if (this._erreur && !d) contenu.sous = this._erreur;
    if (!d) return contenu;
    const s = d.session;
    if (s.statut === "programme") {
      Object.assign(contenu, {
        classe: "programme", haut: { icone: "mdi:calendar-clock" }, nom: nom || this.t("titre_programme"),
        sous: this.t("prog_sous", { d: formatDate(this._hass, s.depart), r: formatDate(this._hass, s.retour) }),
      });
    } else if ((s.statut === "absent" || s.statut === "reveil") && s.attente) {
      Object.assign(contenu, {
        classe: "attente", haut: { icone: "mdi:account-clock-outline" }, nom: nom || this.t("titre_attente"), sous: this.t("attente_sous"),
      });
    } else if (s.statut === "absent" || s.statut === "reveil") {
      const debut = new Date(s.debut || Date.now()).getTime();
      const fin = new Date(s.retour).getTime();
      const prochaine = d.reprises?.[0];
      Object.assign(contenu, {
        classe: "actif", nom: nom || this.t("titre_absent"),
        haut: { compte: this.t("j_moins", { n: joursAvant(s.retour) }) },
        sous: prochaine ? this.t("etape", { n: prochaine.nom, d: formatDate(this._hass, prochaine.quand) }) : this.t("retour_le", { d: formatDate(this._hass, s.retour) }),
        avance: Math.min(100, Math.max(0, Math.round(((Date.now() - debut) / Math.max(1, fin - debut)) * 100))),
      });
    } else if (d.n_elements) {
      Object.assign(contenu, {
        classe: "repos", haut: { icone: "mdi:home" }, nom: nom || this.t("titre_repos"),
        sous: this.t(d.n_elements === 1 ? "pret_1" : "pret_n", { n: d.n_elements }),
      });
    } else {
      contenu.sous = this.t("liste_vide_court");
    }
    return contenu;
  }

  _dessiner() {
    if (!this._hass) return;
    if (!this.shadowRoot.querySelector("ha-card")) {
      this.shadowRoot.innerHTML = `<style>${STYLE}</style>
        <ha-card tabindex="0" role="button"><div class="haut"></div><div class="nom"></div><div class="barre" hidden><i></i></div><div class="sous"></div></ha-card>
        <dialog><div class="poignee"></div><div class="tete"><h2 tabindex="-1" autofocus></h2><button class="x"><ha-icon icon="mdi:close"></ha-icon></button></div>
          <div class="corps"></div><div class="pied"><a href="/protocole-absent"><ha-icon icon="mdi:cog-outline"></ha-icon><span></span></a></div></dialog>`;
      const carte = this.shadowRoot.querySelector("ha-card");
      carte.addEventListener("click", () => this._ouvrir());
      carte.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); this._ouvrir(); } });
      const dialog = this.shadowRoot.querySelector("dialog");
      dialog.querySelector(".x").addEventListener("click", () => dialog.close());
      dialog.addEventListener("click", (e) => { if (e.target === dialog) dialog.close(); });
      dialog.querySelector(".pied a").addEventListener("click", () => dialog.close());
    }
    const c = this._contenu();
    const carte = this.shadowRoot.querySelector("ha-card");
    carte.className = c.classe;
    const haut = carte.querySelector(".haut");
    if (c.haut.compte) {
      const compte = document.createElement("div");
      compte.className = "compte";
      compte.textContent = c.haut.compte;
      haut.replaceChildren(compte);
    } else {
      const rond = document.createElement("div");
      rond.className = "rond";
      const icone = document.createElement("ha-icon");
      icone.setAttribute("icon", c.haut.icone);
      rond.append(icone);
      haut.replaceChildren(rond);
    }
    carte.querySelector(".nom").textContent = c.nom;
    carte.querySelector(".sous").textContent = c.sous;
    const barre = carte.querySelector(".barre");
    barre.hidden = c.avance === null;
    if (c.avance !== null) barre.firstElementChild.style.width = `${Number(c.avance)}%`;
    carte.setAttribute("aria-label", `${c.nom} · ${c.sous}`);
    const dialog = this.shadowRoot.querySelector("dialog");
    dialog.querySelector("h2").textContent = this.t("partir_titre");
    dialog.querySelector(".x").setAttribute("aria-label", this.t("fermer"));
    dialog.querySelector(".pied span").textContent = this.t("preparer");
    if (dialog.open && this._d) {
      const dep = dialog.querySelector("protocole-absent-depart");
      if (dep) dep.donnees = this._d;
    }
  }
}

class ProtocoleAbsentCardEditor extends HTMLElement {
  constructor() {
    super();
    this._config = {};
  }

  // Home Assistant peut donner hass avant ou après setConfig : on ne dessine qu'avec les deux
  setConfig(config) {
    this._config = { ...(config || {}) };
    this._aConfig = true;
    this._dessiner();
  }

  set hass(hass) {
    this._hass = hass;
    this._dessiner();
  }

  _dessiner() {
    if (!this._hass || !this._aConfig) return;
    if (!this._champ) {
      const etiquette = document.createElement("label");
      etiquette.style.cssText = "display:flex;flex-direction:column;gap:6px;font-size:14px";
      etiquette.append(document.createTextNode(langue(this._hass) === "fr" ? "Titre (facultatif)" : "Title (optional)"));
      this._champ = document.createElement("input");
      this._champ.maxLength = 40;
      this._champ.style.cssText = "min-height:40px;border-radius:8px;border:1px solid var(--divider-color);padding:0 10px;font:inherit;background:var(--card-background-color);color:var(--primary-text-color)";
      this._champ.placeholder = langue(this._hass) === "fr" ? "Selon l'état (par défaut)" : "Based on status (default)";
      this._champ.addEventListener("change", () => {
        const config = { ...this._config, name: this._champ.value.trim() };
        if (!config.name) delete config.name;
        this._config = config;
        this.dispatchEvent(new CustomEvent("config-changed", { detail: { config }, bubbles: true, composed: true }));
      });
      etiquette.append(this._champ);
      this.replaceChildren(etiquette);
    }
    if (document.activeElement !== this._champ) this._champ.value = this._config.name || "";
  }
}

if (!customElements.get("protocole-absent-card")) customElements.define("protocole-absent-card", ProtocoleAbsentCard);
if (!customElements.get("protocole-absent-card-editor")) customElements.define("protocole-absent-card-editor", ProtocoleAbsentCardEditor);
window.customCards = window.customCards || [];
if (!window.customCards.some((c) => c.type === "protocole-absent-card")) {
  window.customCards.push({
    type: "protocole-absent-card",
    name: "Protocole Absent",
    description: "Absent : partir, prolonger, revenir · Away: leave, extend, come back",
    preview: true,
  });
}
