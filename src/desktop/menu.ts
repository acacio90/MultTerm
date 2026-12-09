import { app, Menu, type MenuItemConstructorOptions } from 'electron';
import { LANGUAGES, type Lang, type Translate } from '../i18n/index.ts';

/*
 * Menu do topo da janela. Cada item manda um comando para a janela principal, que reaproveita
 * as mesmas funções dos botões. Quase nenhum atalho de teclado é registrado: atalhos do menu
 * valem antes do terminal e roubariam teclas do bash/tmux/vim (Ctrl+N, Ctrl+O, Ctrl+B, F5...).
 * O F1 aparece no menu mas é tratado pela página (que sabe se o foco está num terminal).
 */
export type MenuCommand =
  | 'new-session' | 'new-folder' | 'open-file' | 'reload' | 'default-key'
  | 'import-sessions' | 'import-zabbix' | 'zabbix-sync' | 'import-vpn' | 'import-backup'
  | 'export-sessions' | 'export-vpn' | 'export-backup'
  | 'connect' | 'external' | 'wol' | 'edit' | 'delete'
  | 'local-powershell' | 'local-cmd' | 'local-wsl' | 'local-shell'
  | 'ping' | 'traceroute' | 'dns' | 'snmp' | 'portscan' | 'netscan' | 'localports' | 'capture'
  | 'wol-tool' | 'passwords' | 'servers' | 'vpn' | 'agent'
  | 'toggle-sidebar' | 'help' | 'check-updates';

export interface MenuActions {
  send: (command: MenuCommand) => void;
  openProject: () => void;
  about: () => void;
  /** Idioma em uso e troca pelo menu Exibir → Idioma. */
  lang: Lang;
  t: Translate;
  setLanguage: (lang: Lang) => void;
}

export function buildAppMenu({ send, openProject, about, lang, t, setLanguage }: MenuActions): Menu {
  const cmd = (id: MenuCommand, label: string, extra: Partial<MenuItemConstructorOptions> = {}): MenuItemConstructorOptions =>
    ({ id, label, click: () => send(id), ...extra });
  const sep: MenuItemConstructorOptions = { type: 'separator' };

  const template: MenuItemConstructorOptions[] = [
    {
      label: t('menu.file'),
      submenu: [
        cmd('new-session', t('menu.file.newSession')),
        cmd('new-folder', t('menu.file.newFolder')),
        sep,
        cmd('open-file', t('menu.file.openFile')),
        cmd('reload', t('menu.file.reload')),
        cmd('default-key', t('menu.file.defaultKey')),
        sep,
        {
          label: t('menu.file.import'),
          submenu: [
            cmd('import-sessions', t('menu.file.import.sessions')),
            cmd('import-zabbix', t('menu.file.import.zabbix')),
            cmd('zabbix-sync', t('menu.file.import.zabbixSync')),
            cmd('import-vpn', t('menu.file.import.vpn')),
            sep,
            cmd('import-backup', t('menu.file.import.backup')),
          ],
        },
        {
          label: t('menu.file.export'),
          submenu: [
            cmd('export-sessions', t('menu.file.export.sessions')),
            cmd('export-vpn', t('menu.file.export.vpn')),
            sep,
            cmd('export-backup', t('menu.file.export.backup')),
          ],
        },
        sep,
        // No Linux o papel "quit" traz Ctrl+Q, que o terminal usa (nano, emacs, XON): só no menu.
        { role: 'quit', label: t('menu.file.quit'), registerAccelerator: false },
      ],
    },
    {
      label: t('menu.session'),
      submenu: [
        cmd('connect', t('menu.session.connect')),
        cmd('external', t('menu.session.external')),
        cmd('wol', t('menu.session.wol')),
        sep,
        cmd('edit', t('menu.session.edit')),
        cmd('delete', t('menu.session.delete')),
      ],
    },
    {
      label: t('menu.tools'),
      submenu: [
        {
          label: t('menu.tools.localTerminal'),
          submenu: process.platform === 'win32'
            ? [cmd('local-powershell', t('menu.tools.local.powershell')), cmd('local-cmd', t('menu.tools.local.cmd')), cmd('local-wsl', t('menu.tools.local.wsl'))]
            : [cmd('local-shell', t('menu.tools.local.shell'))],
        },
        sep,
        cmd('ping', t('menu.tools.ping')),
        cmd('traceroute', t('menu.tools.traceroute')),
        cmd('dns', t('menu.tools.dns')),
        cmd('snmp', t('menu.tools.snmp')),
        sep,
        cmd('portscan', t('menu.tools.portscan')),
        cmd('netscan', t('menu.tools.netscan')),
        cmd('localports', t('menu.tools.localports')),
        cmd('capture', t('menu.tools.capture')),
        cmd('wol-tool', t('menu.tools.wol')),
        sep,
        cmd('passwords', t('menu.tools.passwords')),
        sep,
        cmd('servers', t('menu.tools.servers')),
        cmd('vpn', t('menu.tools.vpn')),
        cmd('agent', t('menu.tools.agent')),
      ],
    },
    {
      label: t('menu.view'),
      submenu: [
        cmd('toggle-sidebar', t('menu.view.sidebar')),
        sep,
        { role: 'zoomIn', label: t('menu.view.zoomIn') },
        { role: 'zoomOut', label: t('menu.view.zoomOut') },
        { role: 'resetZoom', label: t('menu.view.resetZoom') },
        sep,
        { role: 'togglefullscreen', label: t('menu.view.fullscreen') },
        sep,
        {
          label: t('menu.view.language'),
          // Nome de cada idioma no próprio idioma, para achar o seu mesmo sem ler o atual.
          submenu: LANGUAGES.map((l) => ({
            id: `lang-${l.id}`, label: l.name, type: 'radio' as const, checked: l.id === lang, click: () => setLanguage(l.id),
          })),
        },
        ...(app.isPackaged ? [] : [sep, { role: 'toggleDevTools', label: t('menu.view.devTools') } as MenuItemConstructorOptions]),
      ],
    },
    {
      label: t('menu.help'),
      submenu: [
        cmd('help', t('menu.help.help'), { accelerator: 'F1', registerAccelerator: false }),
        cmd('check-updates', t('menu.help.checkUpdates')),
        sep,
        { id: 'project', label: t('menu.help.project'), click: openProject },
        { id: 'about', label: t('menu.help.about'), click: about },
      ],
    },
  ];
  return Menu.buildFromTemplate(template);
}
