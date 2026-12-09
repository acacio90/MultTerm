import { expect, test } from '@playwright/test';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { clickMenu, launchApp, type LaunchedApp } from './fixture.ts';

const SESSIONS = 'version: 1\nsessions:\n  - {name: web-01, host: 127.0.0.1}\n';

let ctx: LaunchedApp | undefined;

test.afterEach(async () => {
  await ctx?.close();
  ctx = undefined;
});

const topMenu = (c: LaunchedApp) => c.app.evaluate(({ Menu }) => Menu.getApplicationMenu()!.items.map((i) => i.label));
const checkedLanguage = (c: LaunchedApp) => c.app.evaluate(({ Menu }) =>
  ['lang-pt-BR', 'lang-en'].find((id) => Menu.getApplicationMenu()!.getMenuItemById(id)?.checked));

test('trocar o idioma pelo menu muda o menu e a barra na hora e fica gravado', async () => {
  ctx = await launchApp(SESSIONS);
  const { page } = ctx;
  expect(await topMenu(ctx)).toEqual(['&Arquivo', '&Sessão', '&Ferramentas', '&Exibir', 'Aj&uda']);
  expect(await checkedLanguage(ctx)).toBe('lang-pt-BR');
  await expect(page.locator('html')).toHaveAttribute('lang', 'pt-BR');

  // Um terminal aberto continua aberto: a troca não recarrega a página.
  await page.click('#btn-tools');
  await page.click('#tools-menu [data-tool^="local-"]:visible');
  const tabs = page.locator('#tabs .tab');
  const before = await tabs.count();

  await clickMenu(ctx.app, 'lang-en');
  await expect.poll(() => topMenu(ctx!)).toEqual(['&File', '&Session', '&Tools', '&View', '&Help']);
  expect(await checkedLanguage(ctx)).toBe('lang-en');
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  await expect(page.locator('#btn-new')).toHaveText('+ New session');
  await expect(page.locator('#btn-tools')).toHaveText('Tools ▾');
  await expect(page.locator('#tools-menu [data-tool="portscan"]')).toHaveText('Port scanner');
  await expect(tabs).toHaveCount(before);

  await expect.poll(async () => JSON.parse(await readFile(join(ctx!.dir, 'userdata', 'config.json'), 'utf8')).language).toBe('en');

  // E de volta ao português.
  await clickMenu(ctx.app, 'lang-pt-BR');
  await expect(page.locator('#btn-new')).toHaveText('+ Nova sessão');
  expect((await topMenu(ctx))[0]).toBe('&Arquivo');
});

test('sem escolha gravada, segue o idioma do sistema', async () => {
  ctx = await launchApp(SESSIONS, { MULTTERM_LANG: 'en-US' });
  expect(await topMenu(ctx)).toEqual(['&File', '&Session', '&Tools', '&View', '&Help']);
  await expect(ctx.page.locator('#btn-new')).toHaveText('+ New session');
  await expect(ctx.page.locator('html')).toHaveAttribute('lang', 'en');
});
