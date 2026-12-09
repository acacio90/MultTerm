import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { DEFAULT_LANG, LANGUAGES, MESSAGES, paramsOf, resolveLang, translate, type Lang } from '../src/i18n/index.ts';
import { format } from '../desktop/i18n.js';

const root = join(import.meta.dirname, '..');
const read = (path: string) => readFileSync(join(root, path), 'utf8');

test('todos os idiomas têm as mesmas chaves e os mesmos parâmetros do português', () => {
  const base = MESSAGES[DEFAULT_LANG];
  for (const { id } of LANGUAGES) {
    const dict = MESSAGES[id];
    assert.deepEqual(Object.keys(dict).sort(), Object.keys(base).sort(), `chaves de ${id}`);
    for (const [key, msg] of Object.entries(dict)) {
      assert.deepEqual(paramsOf(msg), paramsOf(base[key]), `parâmetros de ${key} em ${id}`);
      assert.equal(typeof msg, typeof base[key], `forma (texto ou plural) de ${key} em ${id}`);
    }
  }
});

test('resolveLang: escolha do usuário; sem ela, o idioma do sistema', () => {
  assert.equal(resolveLang('en', 'pt-BR'), 'en');
  assert.equal(resolveLang('pt-BR', 'en-US'), 'pt-BR');
  assert.equal(resolveLang(undefined, 'pt-BR'), 'pt-BR');
  assert.equal(resolveLang(undefined, 'pt-PT'), 'pt-BR');
  assert.equal(resolveLang(undefined, 'pt'), 'pt-BR');
  assert.equal(resolveLang(undefined, 'en-US'), 'en');
  assert.equal(resolveLang(undefined, 'es-ES'), 'en');
  assert.equal(resolveLang('xx', 'de-DE'), 'en');
});

test('translate: parâmetros, plural, números e chave ausente', () => {
  const saved = { pt: MESSAGES['pt-BR'], en: MESSAGES.en };
  try {
    MESSAGES['pt-BR'] = { ...saved.pt, 'x.n': { one: '{count} sessão', other: '{count} sessões' }, 'x.p': 'Olá, {name}!', 'x.only': 'só em pt' };
    MESSAGES.en = { ...saved.en, 'x.n': { one: '{count} session', other: '{count} sessions' }, 'x.p': 'Hi, {name}!' };
    assert.equal(translate('pt-BR', 'x.n', { count: 1 }), '1 sessão');
    assert.equal(translate('pt-BR', 'x.n', { count: 1500 }), '1.500 sessões');
    assert.equal(translate('en', 'x.n', { count: 1 }), '1 session');
    assert.equal(translate('en', 'x.n', { count: 1500 }), '1,500 sessions');
    assert.equal(translate('en', 'x.p', { name: 'Ana' }), 'Hi, Ana!');
    assert.equal(translate('en', 'x.p'), 'Hi, {name}!');
    assert.equal(translate('en', 'x.only'), 'só em pt', 'cai no português');
    assert.equal(translate('en', 'nao.existe'), 'nao.existe');

    // A interface (desktop/i18n.js) formata igual ao processo principal.
    for (const lang of ['pt-BR', 'en'] as Lang[]) {
      const dict = { lang, messages: MESSAGES[lang], fallback: MESSAGES['pt-BR'] };
      for (const [key, params] of [['x.n', { count: 1 }], ['x.n', { count: 1500 }], ['x.p', { name: 'Ana' }], ['x.only', {}], ['nao.existe', {}]] as const) {
        assert.equal(format(dict, key, params), translate(lang, key, params), `${lang} ${key}`);
      }
    }
  } finally {
    MESSAGES['pt-BR'] = saved.pt;
    MESSAGES.en = saved.en;
  }
});

test('as chaves usadas no menu, no main.ts e no HTML existem no dicionário', () => {
  const keys = new Set(Object.keys(MESSAGES[DEFAULT_LANG]));
  const used = [
    ...[...read('src/desktop/menu.ts').matchAll(/\bt\('([\w.]+)'/g)].map((m) => m[1]),
    ...[...read('src/desktop/main.ts').matchAll(/\bt\('([\w.]+)'/g)].map((m) => m[1]),
    ...[...read('desktop/index.html').matchAll(/data-i18n(?:-[a-z-]+)?="([\w.]+)"/g)].map((m) => m[1]),
  ];
  assert.ok(used.length > 50);
  for (const key of used) assert.ok(keys.has(key), `chave inexistente: ${key}`);
});

test('o menu não tem texto fixo em português fora do dicionário', () => {
  // Só os literais de string (os comentários continuam em português).
  const literals = read('src/desktop/menu.ts').match(/'[^'\n]*'/g) ?? [];
  const portuguese = literals.filter((l) => /[À-ÿ]/.test(l));
  assert.deepEqual(portuguese, []);
});
