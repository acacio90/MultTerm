import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  AMBIGUOUS, CLI_UNSAFE, DEFAULT_OPTIONS, DIGITS, LOWER, UPPER,
  charGroups, entropyBits, generatePassword, generatePasswords, strengthOf, validateOptions,
} from '../src/password/generator.ts';

const opts = (o: Partial<typeof DEFAULT_OPTIONS> = {}) => ({ ...DEFAULT_OPTIONS, ...o });

test('validateOptions: completa com os padrões e recusa valores fora da faixa', () => {
  assert.deepEqual(validateOptions({}), DEFAULT_OPTIONS);
  assert.deepEqual(validateOptions(null), DEFAULT_OPTIONS);
  assert.equal(validateOptions({ length: '32', count: '5' }).length, 32);
  assert.equal(validateOptions({ length: '32', count: '5' }).count, 5);
  assert.throws(() => validateOptions({ length: 3 }), /comprimento.*4 a 128/);
  assert.throws(() => validateOptions({ length: 129 }), /comprimento/);
  assert.throws(() => validateOptions({ length: 10.5 }), /comprimento/);
  assert.throws(() => validateOptions({ count: 0 }), /quantidade.*1 a 100/);
  assert.throws(() => validateOptions({ count: 101 }), /quantidade/);
});

test('comprimento e quantidade pedidos', () => {
  for (const length of [4, 16, 128]) {
    const r = generatePasswords({ length, count: 7 });
    assert.equal(r.passwords.length, 7);
    for (const pw of r.passwords) assert.equal(pw.length, length);
  }
});

test('só caracteres do conjunto escolhido', () => {
  const only = (o: Partial<typeof DEFAULT_OPTIONS>, allowed: string) => {
    for (const pw of generatePasswords({ ...opts(o), length: 64, count: 20 }).passwords) {
      for (const c of pw) assert.ok(allowed.includes(c), `"${c}" fora de "${allowed}"`);
    }
  };
  only({ upper: false, lower: false, symbols: false }, DIGITS);
  only({ upper: true, lower: false, digits: false, symbols: false }, UPPER);
  only({ upper: false, digits: false, symbolSet: '#' }, `${LOWER}#`);
});

test('exclusões: ambíguos, CLI e caracteres digitados', () => {
  const o = opts({ excludeAmbiguous: true, cliSafe: true, exclude: 'aB%', symbolSet: '!?"\'`\\ %#|' });
  const removed = `${AMBIGUOUS}${CLI_UNSAFE}aB%`;
  for (const pw of generatePasswords({ ...o, length: 128, count: 20 }).passwords) {
    for (const c of pw) assert.ok(!removed.includes(c), `"${c}" deveria ter sido excluído`);
  }
  assert.equal(charGroups(o).find((g) => g.name === 'símbolos')?.chars, '!#');
});

test('ao menos um de cada tipo marcado, inclusive no comprimento mínimo', () => {
  for (let i = 0; i < 300; i++) {
    const pw = generatePassword(opts({ length: 4 }));
    assert.match(pw, /[A-Z]/);
    assert.match(pw, /[a-z]/);
    assert.match(pw, /[0-9]/);
    assert.match(pw, /[^A-Za-z0-9]/);
  }
});

test('erros de configuração com mensagem clara', () => {
  assert.throws(() => generatePasswords({ upper: false, lower: false, digits: false, symbols: false }), /ao menos um tipo/);
  assert.throws(() => generatePasswords({ upper: false, lower: false, symbols: false, exclude: DIGITS }), /nenhum caractere em números/);
  assert.throws(() => generatePasswords({ symbolSet: '' }), /nenhum caractere em símbolos/);
  assert.throws(() => generatePassword(opts({ length: 3 })), /comprimento \(3\) é menor que o número de tipos obrigatórios \(4\)/);
  // Sem "ao menos um de cada", o comprimento pode ser menor que o número de tipos.
  assert.equal(generatePassword(opts({ length: 3, requireEach: false })).length, 3);
});

test('entropia e faixas de força', () => {
  assert.equal(entropyBits(10, 2), 10);
  assert.equal(entropyBits(10, 1), 0);
  assert.equal(strengthOf(39.9), 'fraca');
  assert.equal(strengthOf(40), 'razoável');
  assert.equal(strengthOf(60), 'forte');
  assert.equal(strengthOf(80), 'muito forte');
  const r = generatePasswords({});
  assert.equal(r.poolSize, 26 + 26 + 10 + 27);
  assert.ok(Math.abs(r.entropy - 16 * Math.log2(89)) < 1e-9);
  assert.equal(r.strength, 'muito forte');
  assert.equal(generatePasswords({ length: 8, upper: false, lower: false, symbols: false }).strength, 'fraca');
});

test('sorteio aproximadamente uniforme numa amostra grande', () => {
  const o = opts({ upper: false, lower: false, symbols: false, requireEach: false, length: 128 });
  const counts = new Map<string, number>();
  const total = 128 * 100;
  for (const pw of generatePasswords({ ...o, count: 100 }).passwords) for (const c of pw) counts.set(c, (counts.get(c) ?? 0) + 1);
  assert.equal(counts.size, 10);
  // 1280 esperados por dígito; ±15% fica muito além de 5 desvios-padrão (~34).
  for (const [c, n] of counts) assert.ok(Math.abs(n - total / 10) < total / 10 * 0.15, `"${c}" saiu ${n} vezes`);
});

test('os obrigatórios não ficam sempre nas primeiras posições', () => {
  const firstIsUpper = Array.from({ length: 200 }, () => /[A-Z]/.test(generatePassword(opts({ length: 16 }))[0])).filter(Boolean).length;
  assert.ok(firstIsUpper < 150, `a primeira posição foi maiúscula ${firstIsUpper} de 200 vezes`);
});
