import { expect, test, type Page } from '@playwright/test';
import { launchApp, type LaunchedApp } from './fixture.ts';

let ctx: LaunchedApp;
let page: Page;

test.beforeEach(async () => {
  ctx = await launchApp('version: 1\nsessions: []\n');
  page = ctx.page;
});

test.afterEach(async () => {
  await ctx?.close();
});

async function openGenerator() {
  await page.click('#btn-tools');
  await page.click('#tools-menu [data-tool="passwords"]');
  return page.locator('.panel:not([hidden])').last();
}

const clipboard = () => ctx.app.evaluate(({ clipboard: c }) => c.readText());

test('gerador de senhas: gera ao abrir, segue as opções e copia', async () => {
  const panel = await openGenerator();
  const passwords = panel.locator('.password-list code.password');

  // Abre já com uma senha nos padrões (16 caracteres, todos os tipos).
  await expect(passwords).toHaveCount(1);
  expect(await passwords.first().textContent()).toHaveLength(16);
  await expect(panel.locator('.password-strength')).toContainText('muito forte');

  // Só números, 6 senhas de 10: gera de novo a cada mudança.
  await panel.locator('[name=upper]').uncheck();
  await panel.locator('[name=lower]').uncheck();
  await panel.locator('[name=symbols]').uncheck();
  await panel.locator('[name=length]').fill('10');
  await panel.locator('[name=count]').fill('6');
  await panel.locator('[name=count]').press('Tab');
  await expect(passwords).toHaveCount(6);
  for (const pw of await passwords.allTextContents()) expect(pw).toMatch(/^[0-9]{10}$/);
  await expect(panel.locator('.password-strength')).toContainText('fraca');

  await panel.locator('.password-list li button').first().click();
  expect(await clipboard()).toBe(await passwords.first().textContent());
  await panel.getByRole('button', { name: 'Copiar todas' }).click();
  expect(await clipboard()).toBe((await passwords.allTextContents()).join('\n'));

  // Nenhum tipo marcado: mensagem de erro e lista vazia.
  await panel.locator('[name=digits]').uncheck();
  await expect(panel.locator('.tool-status')).toContainText('marque ao menos um tipo de caractere');
  await expect(passwords).toHaveCount(0);

  // As opções ficam lembradas na próxima aba; as senhas não.
  const stored = await page.evaluate(() => localStorage.getItem('passwordOptions') ?? '');
  expect(stored).toContain('"length":10');
  await panel.getByRole('button', { name: 'Restaurar padrões' }).click();
  await expect(passwords).toHaveCount(1);
  expect(await passwords.first().textContent()).toHaveLength(16);
});

test('gerador de senhas: segura para CLI tira ? aspas e barra invertida', async () => {
  const panel = await openGenerator();
  await panel.locator('[name=symbolSet]').fill('?"\'`\\#');
  await panel.locator('[name=cliSafe]').check();
  await panel.locator('[name=count]').fill('20');
  await panel.locator('[name=count]').press('Tab');
  const passwords = panel.locator('.password-list code.password');
  await expect(passwords).toHaveCount(20);
  for (const pw of await passwords.allTextContents()) expect(pw).not.toMatch(/[?"'`\\ ]/);
});
