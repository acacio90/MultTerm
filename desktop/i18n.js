// Tradução na interface (#143). O dicionário vem do processo principal (src/i18n) pelo preload;
// a formatação segue as mesmas regras de src/i18n/index.ts: parâmetros "{nome}", plural pelo
// Intl.PluralRules com { one, other } e, sem a chave no idioma, o texto em português.
//
// Textos fixos do HTML levam data-i18n (texto), data-i18n-html (texto com marcação simples, como
// <strong> e <code>, só de chaves do dicionário), data-i18n-title, data-i18n-placeholder ou
// data-i18n-aria-label com a chave; applyTranslations() os preenche e roda de novo a cada troca
// de idioma, sem recarregar a página (o que derrubaria os terminais abertos).

let state = { lang: 'pt-BR', messages: {}, fallback: {} };
const listeners = new Set();

/** Formata `key` com os dicionários dados (exportada para os testes compararem com o TS). */
export function format(dict, key, params = {}) {
  const msg = dict.messages[key] ?? dict.fallback[key];
  if (msg === undefined) return key;
  const text = typeof msg === 'string'
    ? msg
    : msg[new Intl.PluralRules(dict.lang).select(Number(params.count ?? 0)) === 'one' ? 'one' : 'other'];
  return text.replace(/\{(\w+)\}/g, (all, name) => {
    const v = params[name];
    if (v === undefined) return all;
    return typeof v === 'number' ? v.toLocaleString(dict.lang) : String(v);
  });
}

export const t = (key, params) => format(state, key, params);
export const currentLang = () => state.lang;

const ATTRS = [['i18nTitle', 'title'], ['i18nPlaceholder', 'placeholder'], ['i18nAriaLabel', 'aria-label']];

/** Preenche os elementos marcados com data-i18n* dentro de `root`. */
export function applyTranslations(root = document) {
  document.documentElement.lang = state.lang;
  for (const node of root.querySelectorAll('[data-i18n], [data-i18n-html], [data-i18n-title], [data-i18n-placeholder], [data-i18n-aria-label]')) {
    if (node.dataset.i18n) node.textContent = t(node.dataset.i18n);
    // Só texto do próprio dicionário (nunca dado do usuário) entra como HTML.
    if (node.dataset.i18nHtml) node.innerHTML = t(node.dataset.i18nHtml);
    for (const [prop, attr] of ATTRS) if (node.dataset[prop]) node.setAttribute(attr, t(node.dataset[prop]));
  }
}

/** Chamado a cada troca de idioma, depois de aplicar os textos marcados. */
export function onLanguageChange(cb) {
  listeners.add(cb);
  return () => listeners.delete(cb);
}

function setState(payload) {
  if (!payload || typeof payload.lang !== 'string') return;
  state = { lang: payload.lang, messages: payload.messages ?? {}, fallback: payload.fallback ?? {} };
}

/** Liga a tradução à ponte do app (window.multterm). */
export function initI18n(api) {
  setState(api?.i18n);
  applyTranslations();
  api?.onLanguageChanged?.((payload) => {
    setState(payload);
    applyTranslations();
    for (const cb of listeners) cb(state.lang);
  });
}
