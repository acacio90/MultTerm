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

test('as chaves usadas no menu, no main.ts, no HTML e no renderer existem no dicionário', () => {
  const keys = new Set(Object.keys(MESSAGES[DEFAULT_LANG]));
  const used = [
    ...[...read('src/desktop/menu.ts').matchAll(/\bt\('([\w.]+)'/g)].map((m) => m[1]),
    ...[...read('src/desktop/main.ts').matchAll(/\bt\('([\w.]+)'/g)].map((m) => m[1]),
    ...[...read('desktop/index.html').matchAll(/data-i18n(?:-[a-z-]+)?="([\w.]+)"/g)].map((m) => m[1]),
    ...[...read('desktop/app.js').matchAll(/\btr\('([\w.]+)'/g)].map((m) => m[1]),
    ...[...read('desktop/app.js').matchAll(/`(agent\.mode|menu\.tools\.local)\.\$\{/g)].flatMap((m) => Object.keys(MESSAGES[DEFAULT_LANG]).filter((k) => k.startsWith(`${m[1]}.`))),
    // tools.js passa chaves para el()/field()/tr() e guarda outras em tabelas: todo literal com cara de chave conta.
    ...[...read('desktop/tools.js').matchAll(/'([a-z][\w-]*(?:\.[\w-]+)+)'/g)].map((m) => m[1]).filter((k) => !k.endsWith('.csv')),
  ];
  assert.ok(used.length > 450);
  // Chaves montadas em tempo de execução no tools.js.
  for (const kind of ['portscan', 'netscan', 'dns', 'snmp', 'localports', 'wol', 'passwords', 'capture', 'vpn', 'servers', 'agent']) used.push(`tools.title.${kind}`);
  for (const level of ['fraca', 'razoavel', 'forte', 'muito-forte']) used.push(`passwords.strength.${level}`);
  for (const key of used) assert.ok(keys.has(key), `chave inexistente: ${key}`);
});

// Letras acentuadas (sem × e ÷, que caem na mesma faixa).
const ACCENT = /[À-ÖØ-öø-ÿ]/;

test('o menu e a interface (app.js, tools.js, index.html) não têm texto fixo em português', () => {
  // Só os literais de string do código (os comentários continuam em português).
  for (const file of ['src/desktop/menu.ts', 'desktop/app.js', 'desktop/tools.js']) {
    const code = read(file).split('\n').filter((l) => !/^\s*(\/\/|\*|\/\*)/.test(l)).join('\n').replace(/\/\/.*$/gm, '');
    const literals = code.match(/'[^'\n]*'|`[^`\n]*`/g) ?? [];
    assert.deepEqual(literals.filter((l) => ACCENT.test(l)), [], file);
  }
  // No HTML, todo texto com acento está num elemento com data-i18n (o texto é o padrão em português).
  // Os <script> do index.html são todos externos (sem texto dentro). O que fica dentro de um elemento com
  // data-i18n-html vem inteiro do dicionário: esses trechos são pulados, sem reescrever o HTML.
  const html = read('desktop/index.html');
  const fromDictionary = [...html.matchAll(/<(\w+)[^>]*data-i18n-html[^>]*>[\s\S]*?<\/\1>/g)].map((m) => [m.index, m.index + m[0].length]);
  const inDictionary = (at: number) => fromDictionary.some(([start, end]) => at >= start && at < end);
  const loose = [...html.matchAll(/<([a-z0-9]+)([^>]*)>([^<]*[À-ÿ][^<]*)</g)]
    .filter((m) => !/data-i18n/.test(m[2]) && !inDictionary(m.index))
    .map((m) => m[3].trim());
  assert.deepEqual(loose, []);
  const attrs = [...html.matchAll(/<[^>]*\s(placeholder|title|aria-label)="([^"]*[À-ÿ][^"]*)"[^>]*>/g)].filter((m) => !new RegExp(`data-i18n-${m[1]}=`).test(m[0])).map((m) => m[2]);
  assert.deepEqual(attrs, []);
});
