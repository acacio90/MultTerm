import type { Messages } from './index.ts';

// English. Same keys as pt-BR.ts; a missing key falls back to Portuguese.
const messages: Messages = {
  // Top menu
  'menu.file': '&File',
  'menu.file.newSession': 'New session',
  'menu.file.newFolder': 'New folder…',
  'menu.file.openFile': 'Open sessions file…',
  'menu.file.reload': 'Reload sessions from file',
  'menu.file.defaultKey': 'Default SSH key…',
  'menu.file.import': 'Import',
  'menu.file.import.sessions': 'Sessions (YAML or INI inventory)…',
  'menu.file.import.zabbix': 'Zabbix hosts…',
  'menu.file.import.zabbixSync': 'Sync with Zabbix',
  'menu.file.import.vpn': 'VPN site (.vpn)…',
  'menu.file.import.backup': 'Full backup…',
  'menu.file.export': 'Export',
  'menu.file.export.sessions': 'Sessions…',
  'menu.file.export.vpn': 'VPN sites…',
  'menu.file.export.backup': 'Full backup…',
  'menu.file.quit': 'Quit',

  'menu.session': '&Session',
  'menu.session.connect': 'Connect',
  'menu.session.external': 'Open in external window',
  'menu.session.wol': 'Wake up (Wake-on-LAN)',
  'menu.session.edit': 'Edit',
  'menu.session.delete': 'Delete…',

  'menu.tools': '&Tools',
  'menu.tools.localTerminal': 'Local terminal',
  'menu.tools.local.powershell': 'PowerShell',
  'menu.tools.local.cmd': 'Command Prompt',
  'menu.tools.local.wsl': 'WSL',
  'menu.tools.local.shell': 'Terminal',
  'menu.tools.ping': 'Ping…',
  'menu.tools.traceroute': 'Traceroute…',
  'menu.tools.dns': 'DNS lookup',
  'menu.tools.snmp': 'SNMP query',
  'menu.tools.portscan': 'Port scanner',
  'menu.tools.netscan': 'Network scanner',
  'menu.tools.localports': 'Local open ports',
  'menu.tools.capture': 'Packet capture',
  'menu.tools.wol': 'Wake-on-LAN',
  'menu.tools.passwords': 'Password generator',
  'menu.tools.servers': 'Servers (TFTP, HTTP…)',
  'menu.tools.vpn': 'VPN',
  'menu.tools.agent': 'MCP agent',

  'menu.view': '&View',
  'menu.view.sidebar': 'Show/hide sidebar',
  'menu.view.zoomIn': 'Zoom in',
  'menu.view.zoomOut': 'Zoom out',
  'menu.view.resetZoom': 'Actual size',
  'menu.view.fullscreen': 'Full screen',
  'menu.view.language': 'Language',
  'menu.view.devTools': 'Developer tools',

  'menu.help': '&Help',
  'menu.help.help': 'Help',
  'menu.help.checkUpdates': 'Check for updates',
  'menu.help.project': 'Project page',
  'menu.help.about': 'About MultTerm',

  // About dialog
  'about.detail': 'SSH, RDP and serial session manager with a tabbed terminal, network tools, VPN, local servers and an MCP agent.',
  'about.license': 'GPL-3.0 license. Includes FreeRDP (Apache 2.0) and Wintun.',
  'about.ok': 'OK',
  'about.project': 'Project page',

  // Toolbar
  'toolbar.newSession': '+ New session',
  'toolbar.tools': 'Tools ▾',
  'toolbar.local.powershell': 'Local terminal: PowerShell',
  'toolbar.local.cmd': 'Local terminal: Command Prompt',
  'toolbar.local.wsl': 'Local terminal: WSL',
  'toolbar.local.shell': 'Local terminal',
};

export default messages;
