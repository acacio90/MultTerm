import { randomInt } from 'node:crypto';

/*
 * Gerador de senhas (Ferramentas → Gerador de senhas). Lógica pura, sem Electron: o sorteio usa
 * o gerador criptográfico do Node (crypto.randomInt, sem viés de módulo) e nada é gravado.
 */

export const UPPER = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
export const LOWER = 'abcdefghijklmnopqrstuvwxyz';
export const DIGITS = '0123456789';
export const DEFAULT_SYMBOLS = '!@#$%&*()-_=+[]{};:,.<>/?~^';
/** Caracteres fáceis de confundir na leitura. */
export const AMBIGUOUS = '0Oo1lI|';
/** Caracteres que atrapalham no console de equipamentos: `?` abre a ajuda do Cisco IOS, aspas, `\` e espaço. */
export const CLI_UNSAFE = '?"\'`\\ ';

export const MIN_LENGTH = 4;
export const MAX_LENGTH = 128;
export const MAX_COUNT = 100;

export interface PasswordOptions {
  length: number;
  upper: boolean;
  lower: boolean;
  digits: boolean;
  symbols: boolean;
  /** Conjunto de símbolos usado quando `symbols` está marcado. */
  symbolSet: string;
  excludeAmbiguous: boolean;
  /** Caracteres a tirar, além dos ambíguos. */
  exclude: string;
  /** Tira os caracteres de CLI_UNSAFE. */
  cliSafe: boolean;
  /** Ao menos um caractere de cada tipo marcado. */
  requireEach: boolean;
  count: number;
}

export const DEFAULT_OPTIONS: PasswordOptions = {
  length: 16,
  upper: true,
  lower: true,
  digits: true,
  symbols: true,
  symbolSet: DEFAULT_SYMBOLS,
  excludeAmbiguous: false,
  exclude: '',
  cliSafe: false,
  requireEach: true,
  count: 1,
};

export type Strength = 'fraca' | 'razoável' | 'forte' | 'muito forte';

export interface PasswordResult {
  passwords: string[];
  /** Entropia aproximada de cada senha, em bits (comprimento × log2 do tamanho do conjunto). */
  entropy: number;
  strength: Strength;
  /** Tamanho do conjunto de caracteres depois das exclusões. */
  poolSize: number;
}

function integer(v: unknown, fallback: number, min: number, max: number, what: string): number {
  if (v === undefined || v === '') return fallback;
  const n = Number(v);
  if (!Number.isInteger(n) || n < min || n > max) throw new Error(`${what} deve ser um número inteiro de ${min} a ${max}`);
  return n;
}

const flag = (v: unknown, fallback: boolean) => (typeof v === 'boolean' ? v : fallback);
const str = (v: unknown, fallback: string) => (typeof v === 'string' ? v : fallback);

/** Opções vindas da interface: completa com os padrões e recusa valores fora da faixa. */
export function validateOptions(raw: unknown): PasswordOptions {
  const o = (typeof raw === 'object' && raw !== null ? raw : {}) as Record<string, unknown>;
  const d = DEFAULT_OPTIONS;
  return {
    length: integer(o.length, d.length, MIN_LENGTH, MAX_LENGTH, 'o comprimento'),
    upper: flag(o.upper, d.upper),
    lower: flag(o.lower, d.lower),
    digits: flag(o.digits, d.digits),
    symbols: flag(o.symbols, d.symbols),
    symbolSet: str(o.symbolSet, d.symbolSet),
    excludeAmbiguous: flag(o.excludeAmbiguous, d.excludeAmbiguous),
    exclude: str(o.exclude, d.exclude),
    cliSafe: flag(o.cliSafe, d.cliSafe),
    requireEach: flag(o.requireEach, d.requireEach),
    count: integer(o.count, d.count, 1, MAX_COUNT, 'a quantidade'),
  };
}

/** Os conjuntos de cada tipo marcado, já sem os caracteres excluídos e sem repetições. */
export function charGroups(opts: PasswordOptions): { name: string; chars: string }[] {
  const removed = new Set([...opts.exclude, ...(opts.excludeAmbiguous ? AMBIGUOUS : ''), ...(opts.cliSafe ? CLI_UNSAFE : '')]);
  const clean = (s: string) => [...new Set(s)].filter((c) => !removed.has(c) && !/\s/.test(c)).join('');
  const groups = [
    { name: 'letras maiúsculas', on: opts.upper, chars: UPPER },
    { name: 'letras minúsculas', on: opts.lower, chars: LOWER },
    { name: 'números', on: opts.digits, chars: DIGITS },
    { name: 'símbolos', on: opts.symbols, chars: opts.symbolSet },
  ];
  const seen = new Set<string>();
  const out: { name: string; chars: string }[] = [];
  for (const g of groups) {
    if (!g.on) continue;
    // Um caractere digitado em dois conjuntos (ex.: "a" nos símbolos) conta só no primeiro.
    const chars = [...clean(g.chars)].filter((c) => !seen.has(c)).join('');
    for (const c of chars) seen.add(c);
    if (!chars) throw new Error(`não sobrou nenhum caractere em ${g.name} depois das exclusões`);
    out.push({ name: g.name, chars });
  }
  if (!out.length) throw new Error('marque ao menos um tipo de caractere');
  return out;
}

export function entropyBits(length: number, poolSize: number): number {
  return poolSize > 1 ? length * Math.log2(poolSize) : 0;
}

export function strengthOf(bits: number): Strength {
  if (bits < 40) return 'fraca';
  if (bits < 60) return 'razoável';
  if (bits < 80) return 'forte';
  return 'muito forte';
}

type Random = (max: number) => number;
const secureRandom: Random = (max) => randomInt(max);

/** Uma senha: um caractere de cada tipo (se pedido), o resto do conjunto inteiro, embaralhado. */
export function generatePassword(opts: PasswordOptions, random: Random = secureRandom): string {
  const groups = charGroups(opts);
  if (opts.requireEach && opts.length < groups.length) {
    throw new Error(`o comprimento (${opts.length}) é menor que o número de tipos obrigatórios (${groups.length})`);
  }
  const pool = groups.map((g) => g.chars).join('');
  const pick = (s: string) => s[random(s.length)];
  const chars = opts.requireEach ? groups.map((g) => pick(g.chars)) : [];
  while (chars.length < opts.length) chars.push(pick(pool));
  // Fisher-Yates: os obrigatórios não ficam sempre no começo.
  for (let i = chars.length - 1; i > 0; i--) {
    const j = random(i + 1);
    [chars[i], chars[j]] = [chars[j], chars[i]];
  }
  return chars.join('');
}

export function generatePasswords(raw: unknown, random: Random = secureRandom): PasswordResult {
  const opts = validateOptions(raw);
  const poolSize = charGroups(opts).reduce((n, g) => n + g.chars.length, 0);
  const passwords = Array.from({ length: opts.count }, () => generatePassword(opts, random));
  const entropy = entropyBits(opts.length, poolSize);
  return { passwords, entropy, strength: strengthOf(entropy), poolSize };
}
