import type { Messages } from './index.ts';

// Português (Brasil): o idioma principal e a base das chaves. As outras traduções seguem estas chaves.
const messages: Messages = {
  // Menu do topo
  'menu.file': '&Arquivo',
  'menu.file.newSession': 'Nova sessão',
  'menu.file.newFolder': 'Nova pasta…',
  'menu.file.openFile': 'Abrir arquivo de sessões…',
  'menu.file.reload': 'Recarregar sessões do arquivo',
  'menu.file.defaultKey': 'Chave SSH padrão…',
  'menu.file.import': 'Importar',
  'menu.file.import.sessions': 'Sessões (YAML ou inventário INI)…',
  'menu.file.import.zabbix': 'Hosts do Zabbix…',
  'menu.file.import.zabbixSync': 'Sincronizar com o Zabbix',
  'menu.file.import.vpn': 'Site de VPN (.vpn)…',
  'menu.file.import.backup': 'Backup completo…',
  'menu.file.export': 'Exportar',
  'menu.file.export.sessions': 'Sessões…',
  'menu.file.export.vpn': 'Sites de VPN…',
  'menu.file.export.backup': 'Backup completo…',
  'menu.file.quit': 'Sair',

  'menu.session': '&Sessão',
  'menu.session.connect': 'Conectar',
  'menu.session.external': 'Abrir em janela externa',
  'menu.session.wol': 'Ligar (Wake-on-LAN)',
  'menu.session.edit': 'Editar',
  'menu.session.delete': 'Excluir…',

  'menu.tools': '&Ferramentas',
  'menu.tools.localTerminal': 'Terminal local',
  'menu.tools.local.powershell': 'PowerShell',
  'menu.tools.local.cmd': 'Prompt de comando',
  'menu.tools.local.wsl': 'WSL',
  'menu.tools.local.shell': 'Terminal',
  'menu.tools.ping': 'Ping…',
  'menu.tools.traceroute': 'Traceroute…',
  'menu.tools.dns': 'Consulta DNS',
  'menu.tools.snmp': 'Consulta SNMP',
  'menu.tools.portscan': 'Scanner de portas',
  'menu.tools.netscan': 'Scanner de rede',
  'menu.tools.localports': 'Portas abertas locais',
  'menu.tools.capture': 'Captura de pacotes',
  'menu.tools.wol': 'Wake-on-LAN',
  'menu.tools.passwords': 'Gerador de senhas',
  'menu.tools.servers': 'Servidores (TFTP, HTTP…)',
  'menu.tools.vpn': 'VPN',
  'menu.tools.agent': 'Agente MCP',

  'menu.view': '&Exibir',
  'menu.view.sidebar': 'Mostrar/ocultar a barra lateral',
  'menu.view.zoomIn': 'Aumentar o zoom',
  'menu.view.zoomOut': 'Diminuir o zoom',
  'menu.view.resetZoom': 'Zoom normal',
  'menu.view.fullscreen': 'Tela cheia',
  'menu.view.language': 'Idioma',
  'menu.view.devTools': 'Ferramentas do desenvolvedor',

  'menu.help': 'Aj&uda',
  'menu.help.help': 'Ajuda',
  'menu.help.checkUpdates': 'Verificar atualizações',
  'menu.help.project': 'Página do projeto',
  'menu.help.about': 'Sobre o MultTerm',

  // Diálogo "Sobre"
  'about.detail': 'Gerenciador de sessões SSH, RDP e serial com terminal em abas, ferramentas de rede, VPN, servidores locais e agente MCP.',
  'about.license': 'Licença GPL-3.0. Inclui o FreeRDP (Apache 2.0) e o Wintun.',
  'about.ok': 'OK',
  'about.project': 'Página do projeto',

  // Barra superior
  'toolbar.newSession': '+ Nova sessão',
  'toolbar.tools': 'Ferramentas ▾',
  'toolbar.local.powershell': 'Terminal local: PowerShell',
  'toolbar.local.cmd': 'Terminal local: Prompt de comando',
  'toolbar.local.wsl': 'Terminal local: WSL',
  'toolbar.local.shell': 'Terminal local',
};

export default messages;
