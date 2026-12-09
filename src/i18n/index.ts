import en from './en.ts';
import ptBR from './pt-BR.ts';

/*
 * Tradução do app (#143). Os textos ficam num dicionário por idioma, com chaves iguais; o
 * português é o idioma principal e a base: chave que falta em outro idioma cai nele.
 * Parâmetros vão entre chaves ("{count} sessões") e o plural usa o Intl.PluralRules.
 * A interface recebe o dicionário pelo preload e formata com desktop/i18n.js, que segue as
 * mesmas regras.
 */

export type Lang = 'pt-BR' | 'en';
export type Message = string | { one: string; other: string };
export type Messages = Record<string, Message>;

export const DEFAULT_LANG: Lang = 'pt-BR';
/** Idiomas oferecidos em Exibir → Idioma, com o nome no próprio idioma. */
export const LANGUAGES: readonly { id: Lang; name: string }[] = [
  { id: 'pt-BR', name: 'Português (Brasil)' },
  { id: 'en', name: 'English' },
];
export const MESSAGES: Record<Lang, Messages> = { 'pt-BR': ptBR, en };

export const isLang = (v: unknown): v is Lang => LANGUAGES.some((l) => l.id === v);

/**
 * Idioma em uso: o escolhido pelo usuário; sem escolha, o do sistema (português para pt-*,
 * inglês para o resto).
 */
export function resolveLang(preference: unknown, systemLocale: string): Lang {
  if (isLang(preference)) return preference;
  return /^pt\b/i.test(systemLocale) ? 'pt-BR' : 'en';
}

export type Params = Record<string, string | number>;

/** Formata a mensagem `key` no idioma `lang` (cai no português; sem a chave, devolve a chave). */
export function translate(lang: Lang, key: string, params: Params = {}): string {
  const msg = MESSAGES[lang][key] ?? MESSAGES[DEFAULT_LANG][key];
  if (msg === undefined) return key;
  const text = typeof msg === 'string'
    ? msg
    : msg[new Intl.PluralRules(lang).select(Number(params.count ?? 0)) === 'one' ? 'one' : 'other'];
  return text.replace(/\{(\w+)\}/g, (all, name: string) => {
    const v = params[name];
    if (v === undefined) return all;
    return typeof v === 'number' ? v.toLocaleString(lang) : v;
  });
}

export type Translate = (key: string, params?: Params) => string;
export const translator = (lang: Lang): Translate => (key, params) => translate(lang, key, params);

/** Nomes dos parâmetros de uma mensagem (para conferir que os idiomas usam os mesmos). */
export function paramsOf(msg: Message): string[] {
  const texts = typeof msg === 'string' ? [msg] : [msg.one, msg.other];
  return [...new Set(texts.flatMap((t) => [...t.matchAll(/\{(\w+)\}/g)].map((m) => m[1])))].sort();
}
