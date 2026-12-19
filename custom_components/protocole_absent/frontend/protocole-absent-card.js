/* Protocole Absent — carte du tableau de bord : bouton « Absent » et fenêtre de départ / retour.
   Chargée sur toutes les pages par l'intégration (aucune ressource Lovelace à ajouter). */

const VERSION_URL = new URL(import.meta.url).search;
const { esc, langue, traduire, formatDate, joursAvant } = await import(`./i18n.js${VERSION_URL}`);
await import(`./protocole-absent-depart.js${VERSION_URL}`);

const ENTITE_STATUT = "sensor.protocole_absent_statut";

const STYLE = `
  :host { display: block; }
  ha-card { cursor: pointer; padding: 14px; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 4px; text-align: center;
    min-height: 100px; transition: background .2s; }
  ha-card.actif { background: var(--error-color, #c62828); color: #fff; }
  ha-card.programme { background: #fff1e0; color: #7a3a04; }
  .ic { --mdc-icon-size: 32px; color: var(--error-color, #e57373); } ha-card.actif .ic { color: #fff; } ha-card.programme .ic { color: #9a4a06; }
  .nom { font-size: 15px; font-weight: 500; } .sous { font-size: 12px; color: var(--secondary-text-color); line-height: 1.35; }
  ha-card.actif .sous, ha-card.programme .sous { color: inherit; opacity: .9; }
  dialog { border: 0; border-radius: 20px; padding: 0; width: min(440px, calc(100vw - 24px)); max-height: calc(100vh - 32px);
    background: var(--card-background-color, #fff); color: var(--primary-text-color); box-shadow: 0 12px 40px rgba(0,0,0,.25); }
  dialog::backdrop { background: rgba(0,0,0,.45); }
  .tete { display: flex; align-items: center; gap: 8px; padding: 14px 12px 6px 18px; }
  .tete h2:focus { outline: none; }
  .tete h2 { flex: 1; margin: 0; font-size: 19px; font-weight: 500; }
  .tete button:focus:not(:focus-visible) { outline: none; }
  .tete button { width: 44px; height: 44px; border: 0; border-radius: 22px; background: transparent; color: inherit; cursor: pointer; }
  .corps { padding: 6px 18px 18px; }
  .pied { display: flex; justify-content: center; padding: 0 18px 16px; }
  .pied a { color: var(--primary-color); text-decoration: none; font-size: 14px; display: inline-flex; gap: 6px; align-items: center; }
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
    const corps = dialog.querySelector(".corps");
    corps.replaceChildren(dep);
    dialog.showModal();
  }

  _dessiner() {
    if (!this._hass) return;
    const d = this._d;
    const nom = this._config.name || (langue(this._hass) === "fr" ? "Absent" : "Away");
    let classe = "", icone = "mdi:bag-suitcase", sous = this.t("choisir_retour");
    if (this._erreur && !d) sous = this._erreur;
    else if (d) {
      const s = d.session;
      if (s.statut === "programme") { classe = "programme"; icone = "mdi:calendar-clock"; sous = this.t("depart_le", { d: formatDate(this._hass, s.depart) }); }
      else if (s.statut === "absent" || s.statut === "reveil") {
        classe = "actif"; icone = "mdi:home-lock";
        sous = `${this.t("retour_le", { d: formatDate(this._hass, s.retour, false) })} · ${this.t("j_moins", { n: joursAvant(s.retour) })}`;
      } else if (!d.n_elements) sous = this.t("liste_vide_court");
    }
    const ouvert = this.shadowRoot.querySelector("dialog")?.open;
    if (!this.shadowRoot.querySelector("ha-card")) {
      this.shadowRoot.innerHTML = `<style>${STYLE}</style>
        <ha-card tabindex="0" role="button"><ha-icon class="ic"></ha-icon><div class="nom"></div><div class="sous"></div></ha-card>
        <dialog><div class="tete"><h2 tabindex="-1" autofocus></h2><button class="x" aria-label="${esc(this.t("fermer"))}"><ha-icon icon="mdi:close"></ha-icon></button></div>
          <div class="corps"></div><div class="pied"><a href="/protocole-absent"><ha-icon icon="mdi:cog-outline"></ha-icon><span></span></a></div></dialog>`;
      const carte = this.shadowRoot.querySelector("ha-card");
      carte.addEventListener("click", () => this._ouvrir());
      carte.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); this._ouvrir(); } });
      const dialog = this.shadowRoot.querySelector("dialog");
      dialog.querySelector(".x").addEventListener("click", () => dialog.close());
      dialog.addEventListener("click", (e) => { if (e.target === dialog) dialog.close(); });
      dialog.querySelector(".pied a").addEventListener("click", () => dialog.close());
    }
    const carte = this.shadowRoot.querySelector("ha-card");
    carte.className = classe;
    carte.querySelector(".ic").setAttribute("icon", icone);
    carte.querySelector(".nom").textContent = nom;
    carte.querySelector(".sous").textContent = sous;
    const dialog = this.shadowRoot.querySelector("dialog");
    dialog.querySelector("h2").textContent = this.t("partir_titre");
    dialog.querySelector(".pied span").textContent = this.t("preparer");
    if (ouvert && d) {
      const dep = dialog.querySelector("protocole-absent-depart");
      if (dep) dep.donnees = d;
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
      this._champ.placeholder = langue(this._hass) === "fr" ? "Absent" : "Away";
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
