import { expect, test } from '@playwright/test';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { createServer, type AddressInfo } from 'node:net';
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

test('em inglês: formulário, rodapé, menus de contexto, diálogos e ajuda', async () => {
  ctx = await launchApp('version: 1\nsessions:\n  - {name: web-01, folder: Prod, host: 127.0.0.1}\n  - {name: sw-01, folder: Prod, type: serial, host: /dev/ttyUSB0}\n');
  const { page } = ctx;
  await page.locator('#tree li.session', { hasText: 'web-01' }).click();
  await expect(page.locator('#form [name=name]')).toHaveValue('web-01');
  await expect(page.locator('#status-count')).toHaveText('2 sessões · sem limite');

  // Troca com o formulário aberto: os textos mudam sem perder o que está na tela.
  await clickMenu(ctx.app, 'lang-en');
  await expect(page.locator('#status-count')).toHaveText('2 sessions · no limit');
  await expect(page.locator('#form-title')).toHaveText('web-01');
  await expect(page.locator('#form label', { has: page.locator('[name=user]') })).toHaveText('User');
  await expect(page.locator('#form button[type=submit]')).toHaveText('Save');
  await expect(page.locator('#tab-editor')).toHaveText('Session');
  await expect(page.locator('#search')).toHaveAttribute('placeholder', 'Search session, host or folder');
  await expect(page.locator('#form [name=identityFile]')).toHaveAttribute('placeholder', '~/.ssh/id_ed25519 (empty = SSH agent)');

  // Rótulo do host segue o tipo, no idioma atual.
  await page.locator('#tree li.session', { hasText: 'sw-01' }).click();
  await expect(page.locator('#host-label')).toHaveText('Serial line');
  await expect(page.locator('#form [name=parity] option[value=even]')).toHaveText('Even');

  // Menus de contexto e mensagens montados depois da troca.
  await page.locator('#tree li.session', { hasText: 'web-01' }).click({ button: 'right' });
  await expect(page.locator('#tree-menu button').first()).toHaveText('Connect');
  await page.keyboard.press('Escape');
  await page.locator('#tree li.folder', { hasText: 'Prod' }).click({ button: 'right' });
  await expect(page.locator('#tree-menu')).toContainText('New subfolder…');
  await page.keyboard.press('Escape');
  await clickMenu(ctx.app, 'new-session');
  await expect(page.locator('#form-title')).toHaveText('New session');
  await page.fill('#form [name=name]', 'db-01');
  await page.fill('#form [name=host]', '10.0.0.9');
  await page.click('#form button[type=submit]');
  await expect(page.locator('#messages')).toHaveText('Session saved.');
  await expect(page.locator('#status-count')).toHaveText('3 sessions · no limit');

  // Ajuda.
  await clickMenu(ctx.app, 'help');
  await expect(page.locator('#help h3').first()).toHaveText('Updates');
  await expect(page.locator('#help li').first()).toContainText('Double-click');
});

test('ferramentas: textos em inglês e troca de idioma com o painel aberto', async () => {
  ctx = await launchApp(SESSIONS, { MULTTERM_LANG: 'en-US' });
  const { page } = ctx;
  const server = createServer((s) => s.end());
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address() as AddressInfo;
  try {
    await page.click('#btn-tools');
    await page.click('#tools-menu [data-tool="portscan"]');
    const panel = page.locator('.tool-panel:not([hidden])');
    await expect(page.locator('#tabs .tab.active .title')).toHaveText('Port scanner');
    await expect(panel.locator('h2')).toHaveText('Port scanner');
    await expect(panel.locator('.tool-form label').first()).toHaveText('Host or IP');
    await expect(panel.locator('button[type=submit]')).toHaveText('Scan');
    await expect(panel.locator('table.results th')).toHaveText(['Port', 'Service', 'State']);

    await panel.locator('[name=host]').fill('127.0.0.1');
    await panel.locator('[name=ports]').fill(`${port}`);
    await panel.locator('[name=timeout]').fill('8000');
    await panel.locator('button[type=submit]').click();
    await expect(panel.locator('.tool-status')).toHaveText('Done: 1 open, 0 closed, 0 filtered.');
    await expect(panel.locator('table.results tbody tr')).toHaveText([new RegExp(`^${port}.*open$`)]);

    // Trocar o idioma traduz os textos fixos sem perder o resultado.
    await clickMenu(ctx.app, 'lang-pt-BR');
    await expect(page.locator('#tabs .tab.active .title')).toHaveText('Scanner de portas');
    await expect(panel.locator('h2')).toHaveText('Scanner de portas');
    await expect(panel.locator('button[type=submit]')).toHaveText('Escanear');
    await expect(panel.locator('table.results th')).toHaveText(['Porta', 'Serviço', 'Estado']);
    await expect(panel.locator('table.results tbody tr')).toHaveCount(1);
  } finally {
    server.close();
  }

  // Gerador de senhas: rótulos e medidor de força.
  await page.click('#btn-tools');
  await page.click('#tools-menu [data-tool="passwords"]');
  await clickMenu(ctx.app, 'lang-en');
  const pw = page.locator('.tool-panel:not([hidden])');
  await expect(pw.locator('h2')).toHaveText('Password generator');
  await expect(pw.locator('label.check').first()).toContainText('Uppercase (A-Z)');
  await pw.locator('button[type=submit]').click();
  await expect(pw.locator('.password-strength')).toContainText(/^Strength: (weak|fair|strong|very strong) \(≈ \d+ bits, set of \d+ characters\)$/);
});
