import { expect, test, type Page } from '@playwright/test';
import { mkdir } from 'node:fs/promises';
import { join } from 'node:path';
import { startAgent } from '../test/snmp-agent.ts';
import { launchApp, LOCAL, WIN, type LaunchedApp } from './fixture.ts';

/*
 * Prints do README (.github/assets/screenshots), com dados fictícios. Não roda com os testes:
 * `npm run screenshots` compila e gera de novo as imagens.
 */
test.skip(process.env.npm_lifecycle_event !== 'screenshots', 'só com npm run screenshots');

const OUT = join(import.meta.dirname, '..', '.github', 'assets', 'screenshots');
const SERIAL = WIN ? 'COM3' : '/dev/ttyUSB0';

const SESSIONS = `version: 1
sessions:
  - {name: rt-borda-01, folder: Matriz/Core, type: ssh, host: 10.10.0.1, user: admin}
  - {name: sw-core-01, folder: Matriz/Core, type: ssh, host: 10.10.0.2, user: admin}
  - {name: sw-acesso-01, folder: Matriz/Acesso, type: ssh, host: 10.10.1.11, user: admin}
  - {name: sw-acesso-02, folder: Matriz/Acesso, type: ssh, host: 10.10.1.12, user: admin}
  - {name: zabbix, folder: Matriz/Servidores, type: ssh, host: 10.10.5.20, user: suporte}
  - {name: ad-01, folder: Matriz/Servidores, type: rdp, host: 10.10.5.10, user: suporte}
  - {name: fw-filial, folder: Filial Norte, type: ssh, host: 172.20.0.1, user: admin, vpn: Filial Norte}
  - {name: sw-filial-01, folder: Filial Norte, type: ssh, host: 172.20.0.2, user: admin, vpn: Filial Norte}
  - {name: console-bancada, folder: Bancada, type: serial, host: ${SERIAL}, baudRate: 9600}
`;

let ctx: LaunchedApp;
let page: Page;

test.beforeEach(async () => {
  await mkdir(OUT, { recursive: true });
  ctx = await launchApp(SESSIONS);
  page = ctx.page;
  await ctx.app.evaluate(({ BrowserWindow }) => {
    const win = BrowserWindow.getAllWindows()[0];
    win.unmaximize();
    win.setContentSize(1280, 760);
  });
  await expect(page.locator('#status-count')).toContainText('9 sessões');
});

test.afterEach(async () => {
  await ctx?.close();
});

/** Tira o caminho real (pasta temporária do teste, pasta do usuário) das imagens. */
async function shot(name: string) {
  await page.evaluate(() => {
    document.getElementById('status-path')!.textContent = '~/MultTerm/sessions.yaml';
    for (const input of document.querySelectorAll<HTMLInputElement>('.dir-pick input')) {
      input.value = input.value.replace(/^.*?([\\/]Documentos|[\\/]Documents)/, '~$1');
    }
  });
  await page.screenshot({ path: join(OUT, `${name}.png`) });
}

async function openTool(name: string) {
  await page.click('#btn-tools');
  await page.click(`#tools-menu [data-tool="${name}"]`);
}

test('sessões e terminal em abas', async () => {
  await openTool(LOCAL.tool);
  const term = page.locator('.term-panel:not([hidden]) .xterm-rows, .panel:not([hidden]) .xterm-rows').first();
  await expect(term).toContainText(LOCAL.prompt);
  await page.keyboard.type(WIN ? 'ping -n 4 127.0.0.1\r' : 'ping -c 4 127.0.0.1\r');
  await expect(term).toContainText(/statistics|Estat/i, { timeout: 20_000 });
  await page.locator('#tree li.session', { hasText: 'sw-core-01' }).click();
  await page.locator('#tabs .tab').nth(1).click();
  await page.waitForTimeout(300);
  await shot('sessoes-terminal');
});

test('formulário da sessão', async () => {
  await page.locator('#tree li.session', { hasText: 'sw-core-01' }).click();
  await expect(page.locator('#form [name=name]')).toHaveValue('sw-core-01');
  await shot('sessao');
});

test('consulta SNMP', async () => {
  const agent = await startAgent();
  try {
    await openTool('snmp');
    const panel = page.locator('.tool-panel:not([hidden])');
    await panel.locator('[name=host]').fill('127.0.0.1');
    await panel.locator('[name=port]').fill(String(agent.port));
    await panel.locator('[name=operation]').selectOption('walk');
    await panel.locator('[name=oids]').fill('system');
    await panel.locator('button[type=submit]').click();
    await expect(panel.locator('.tool-status')).toContainText('Concluído');
    await shot('snmp');
  } finally {
    await agent.close();
  }
});

test('servidores locais', async () => {
  await openTool('servers');
  await expect(page.locator('.tool-panel:not([hidden]) .server-row').first()).toBeVisible();
  await shot('servidores');
});
