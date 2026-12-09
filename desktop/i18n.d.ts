// Tipos de desktop/i18n.js para os testes (a interface é JavaScript puro).
export interface Dict {
  lang: string;
  messages: Record<string, string | { one: string; other: string }>;
  fallback: Record<string, string | { one: string; other: string }>;
}
export function format(dict: Dict, key: string, params?: Record<string, string | number>): string;
export function t(key: string, params?: Record<string, string | number>): string;
export function currentLang(): string;
export function applyTranslations(root?: ParentNode): void;
export function onLanguageChange(cb: (lang: string) => void): () => boolean;
export function initI18n(api: unknown): void;
