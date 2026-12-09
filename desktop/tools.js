import { currentLang, t as tr } from './i18n.js';

// Painéis das ferramentas de rede (scanner de portas, scanner de rede, DNS, portas locais).
// Cada painel recebe um contexto do app.js e devolve ganchos para a aba.

// Textos fixos levam a chave (i18n, i18nPlaceholder, i18nTitle): mudam na hora com o idioma,
// sem refazer a aba (resultados e capturas em andamento ficam). Mensagens usam tr() ao aparecer.
const el = (tag, props = {}, ...children) => {
  const { i18n, i18nPlaceholder, i18nTitle, ...rest } = props;
  const node = Object.assign(document.createElement(tag), rest);
  if (i18n) {
    node.dataset.i18n = i18n;
    node.textContent = tr(i18n);
  }
  if (i18nPlaceholder) {
    node.dataset.i18nPlaceholder = i18nPlaceholder;
    node.placeholder = tr(i18nPlaceholder);
  }
  if (i18nTitle) {
    node.dataset.i18nTitle = i18nTitle;
    node.title = tr(i18nTitle);
  }
  node.append(...children);
  return node;
};

/** Rótulo com campo. `label` é uma chave do dicionário; texto sem chave (vindo do processo principal) aparece como está. */
function field(label, input) {
  return el('label', {}, el('span', isKey(label) ? { i18n: label } : { textContent: label }), input);
}
const isKey = (text) => /^[a-z][\w-]*(\.[\w-]+)+$/.test(text);

/** Tabela simples: colunas = [{ key, label, cls? }]; linhas adicionadas incrementalmente. */
function table(columns) {
  const body = el('tbody');
  const head = el('thead', {}, el('tr', {}, ...columns.map((c) => el('th', c.i18n ? { i18n: c.i18n } : { textContent: c.label }))));
  const node = el('table', { className: 'results' }, head, body);
  const rows = [];
  return {
    node,
    rows,
    clear() {
      rows.length = 0;
      body.replaceChildren();
    },
    add(row, extra) {
      rows.push(row);
      const tr = el('tr', {}, ...columns.map((c) => {
        const td = el('td', { textContent: String(row[c.key] ?? '') });
        if (c.cls) td.className = c.cls(row);
        return td;
      }));
      if (extra) tr.append(el('td', {}, extra));
      body.append(tr);
      return tr;
    },
    csv() {
      const esc = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
      return [columns.map((c) => esc(c.i18n ? tr(c.i18n) : c.label)).join(','), ...rows.map((r) => columns.map((c) => esc(r[c.key])).join(','))].join('\r\n');
    },
  };
}

function statusLine() {
  return el('p', { className: 'tool-status' });
}

async function exportCsv(ctx, tbl, name, status) {
  if (!tbl.rows.length) return;
  try {
    const path = await ctx.api.saveCsv(name, tbl.csv());
    if (path) status.textContent = tr('tools.exportedTo', { path });
  } catch (err) {
    status.textContent = ctx.cleanError(err);
  }
}

/** Ferramenta com varredura em andamento: botões iniciar/cancelar e progresso. */
function scanControls(ctx, tab, runLabel) {
  const run = el('button', { type: 'submit', className: 'primary', i18n: runLabel });
  const cancel = el('button', { type: 'button', i18n: 'common.cancel', disabled: true });
  const csv = el('button', { type: 'button', i18n: 'tools.exportCsv', disabled: true });
  const progress = el('progress', { max: 1, value: 0, hidden: true });
  const status = statusLine();
  cancel.addEventListener('click', () => ctx.api.cancelTool(tab.id));
  return {
    run, cancel, csv, progress, status,
    start(total) {
      run.disabled = true;
      cancel.disabled = false;
      csv.disabled = true;
      progress.hidden = false;
      progress.max = Math.max(total, 1);
      progress.value = 0;
    },
    progressTo(done, total) {
      progress.max = Math.max(total, 1);
      progress.value = done;
    },
    finish(hasRows) {
      run.disabled = false;
      cancel.disabled = true;
      csv.disabled = !hasRows;
      progress.hidden = true;
    },
  };
}

// ---------- scanner de portas ----------

function portScanPanel(ctx, tab) {
  const host = el('input', { name: 'host', required: true, value: ctx.host ?? '', autocomplete: 'off' });
  const ports = el('input', { name: 'ports', value: 'comuns', autocomplete: 'off' });
  const timeout = el('input', { name: 'timeout', type: 'number', min: 100, max: 30000, value: 1500 });
  const onlyOpen = el('input', { type: 'checkbox', checked: true });
  const c = scanControls(ctx, tab, 'tools.scan');
  const tbl = table([
    { key: 'port', i18n: 'form.port' },
    { key: 'service', i18n: 'tools.col.service' },
    { key: 'label', i18n: 'tools.col.state', cls: (r) => `state-${r.state}` },
  ]);
  const LABELS = { open: 'tools.port.open', closed: 'tools.port.closed', filtered: 'tools.port.filtered' };
  let counts = { open: 0, closed: 0, filtered: 0 };
  let live = false;

  function addRow(r) {
    counts[r.state]++;
    if (onlyOpen.checked && r.state !== 'open') return;
    tbl.add({ ...r, label: tr(LABELS[r.state]) });
    // Mantém a tabela em ordem de porta mesmo com resultados chegando fora de ordem.
    const body = tbl.node.tBodies[0];
    body.append(...[...body.rows].sort((a, b) => Number(a.cells[0].textContent) - Number(b.cells[0].textContent)));
    tbl.rows.sort((a, b) => a.port - b.port);
  }

  const form = el('form', { className: 'tool-form' },
    field('diag.host', host),
    field('tools.ports', ports),
    field('tools.timeout', timeout),
    el('label', { className: 'check' }, onlyOpen, ' ', el('span', { i18n: 'tools.onlyOpen' })),
    el('div', { className: 'actions' }, c.run, c.cancel, c.csv),
  );
  const hint = el('p', { className: 'muted', i18n: 'tools.portscan.hint' });

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    tbl.clear();
    counts = { open: 0, closed: 0, filtered: 0 };
    c.status.textContent = tr('tools.scanning');
    c.start(1);
    live = true;
    try {
      const { cancelled, results } = await ctx.api.portScan(tab.id, host.value, ports.value, Number(timeout.value));
      // A resposta é a fonte da verdade: eventos atrasados são ignorados e a tabela é refeita.
      live = false;
      tbl.clear();
      counts = { open: 0, closed: 0, filtered: 0 };
      for (const r of results) addRow(r);
      c.status.textContent = tr(cancelled ? 'tools.portscan.cancelled' : 'tools.portscan.done', { open: counts.open, closed: counts.closed, filtered: counts.filtered });
    } catch (err) {
      c.status.textContent = ctx.cleanError(err);
    }
    live = false;
    c.finish(tbl.rows.length > 0);
  });
  c.csv.addEventListener('click', () => exportCsv(ctx, tbl, `portas-${host.value}.csv`, c.status));

  return {
    content: [form, hint, c.progress, c.status, tbl.node],
    focus: () => host.focus(),
    onProgress: (done, total) => {
      if (live) c.progressTo(done, total);
    },
    onResult: (r) => {
      if (live) addRow(r);
    },
    onClose: () => ctx.api.cancelTool(tab.id),
  };
}

// ---------- scanner de rede ----------

function netScanPanel(ctx, tab) {
  const range = el('input', { name: 'range', required: true, value: ctx.network ?? '', i18nPlaceholder: 'tools.netscan.range.placeholder', autocomplete: 'off' });
  const timeout = el('input', { name: 'timeout', type: 'number', min: 100, max: 30000, value: 800 });
  // Nome via SNMP (sysName) quando o DNS reverso não tem registro.
  const cred = snmpCredentials({ allowOff: true, onChange: () => { snmpPortField.hidden = !cred.enabled(); } });
  const snmpPort = el('input', { name: 'snmpPort', type: 'number', min: 1, max: 65535, value: 161 });
  const snmpPortField = field('tools.netscan.snmpPort', snmpPort);
  snmpPortField.hidden = true;
  const c = scanControls(ctx, tab, 'tools.scan');
  const tbl = table([
    { key: 'target', i18n: 'zabbix.url' },
    { key: 'name', i18n: 'form.name' },
    { key: 'source', i18n: 'tools.col.source' },
    { key: 'latency', i18n: 'tools.col.response' },
    { key: 'ports', i18n: 'tools.col.openPorts' },
  ]);

  const form = el('form', { className: 'tool-form' },
    field('tools.netscan.range', range),
    field('tools.timeout', timeout),
    el('div', { className: 'break' }),
    ...cred.fields, snmpPortField,
    el('div', { className: 'actions' }, c.run, c.cancel, c.csv),
  );
  let live = false;
  const hint = el('p', {
    className: 'muted',
    i18n: 'tools.netscan.hint',
  });

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    tbl.clear();
    c.status.textContent = tr('tools.scanning');
    c.start(1);
    live = true;
    try {
      const { cancelled, results } = await ctx.api.netScan(tab.id, range.value, Number(timeout.value),
        cred.enabled() ? { ...cred.read(), port: snmpPort.value } : null);
      // A resposta é a fonte da verdade: eventos atrasados são ignorados e a tabela é refeita.
      live = false;
      tbl.clear();
      for (const r of results) addHost(r);
      c.status.textContent = tr(cancelled ? 'tools.netscan.cancelled' : 'tools.netscan.done', { count: results.length });
    } catch (err) {
      c.status.textContent = ctx.cleanError(err);
    }
    live = false;
    c.finish(tbl.rows.length > 0);
  });
  c.csv.addEventListener('click', () => exportCsv(ctx, tbl, 'hosts.csv', c.status));

  const NAMES = { 22: 'ssh', 80: 'http', 443: 'https', 445: 'smb', 3389: 'rdp' };
  return {
    content: [form, hint, c.progress, c.status, tbl.node],
    focus: () => range.focus(),
    onProgress: (done, total) => {
      if (!live) return;
      c.progressTo(done, total);
      c.status.textContent = `${tr('tools.scanning')} ${done}/${total}`;
    },
    onResult: (r) => {
      if (live) addHost(r);
    },
    onClose: () => {
      ctx.api.cancelTool(tab.id);
      cred.clear();
    },
  };

  function addHost(r) {
    const row = {
      target: r.target,
      name: r.name ?? '',
      source: { dns: 'DNS', snmp: 'SNMP' }[r.nameSource] ?? '',
      latency: r.latencyMs === undefined ? '' : `${r.latencyMs} ms`,
      ports: r.open.map((p) => `${p} (${NAMES[p] ?? p})`).join(', '),
    };
    const actions = el('span', { className: 'row-actions' });
    const create = (type) => {
      const b = el('button', { type: 'button', className: 'link', textContent: tr('tools.netscan.newSession', { type: type.toUpperCase() }) });
      b.addEventListener('click', () => ctx.newSession({ name: r.name || r.target, host: r.target, type }));
      return b;
    };
    if (r.open.includes(22) || !r.open.includes(3389)) actions.append(create('ssh'));
    if (r.open.includes(3389)) actions.append(create('rdp'));
    tbl.add(row, actions);
  }
}

// ---------- SNMP ----------

/** Campo de senha com botão para mostrar/ocultar. */
function secret(name, placeholder = '') {
  const input = el('input', { name, type: 'password', autocomplete: 'off', ...(isKey(placeholder) ? { i18nPlaceholder: placeholder } : { placeholder }) });
  const toggle = el('button', { type: 'button', className: 'link', i18n: 'tools.secret.show' });
  toggle.addEventListener('click', () => {
    const show = input.type === 'password';
    input.type = show ? 'text' : 'password';
    toggle.dataset.i18n = show ? 'tools.secret.hide' : 'tools.secret.show';
    toggle.textContent = tr(toggle.dataset.i18n);
  });
  return { input, node: el('span', { className: 'secret' }, input, toggle) };
}

const select = (name, options, value) =>
  el('select', { name }, ...options.map(([v, label]) => el('option', { value: v, selected: v === value, ...(isKey(label) ? { i18n: label } : { textContent: label }) })));

/**
 * Campos de credencial SNMP (versão, community ou usuário/nível/protocolos/senhas do v3),
 * compartilhados pela consulta SNMP e pelo scanner de rede. `allowOff` adiciona "não usar".
 */
function snmpCredentials({ allowOff = false, onChange } = {}) {
  const versions = [['1', 'v1'], ['2c', 'v2c'], ['3', 'v3']];
  const version = select('version', allowOff ? [['', 'tools.snmp.off'], ...versions] : versions, allowOff ? '' : '2c');
  const community = secret('community', 'public');
  const user = el('input', { name: 'user', autocomplete: 'off' });
  const level = select('level', [['noAuthNoPriv', 'tools.snmp.noAuth'], ['authNoPriv', 'tools.snmp.auth'], ['authPriv', 'tools.snmp.authPriv']], 'authPriv');
  const authProtocol = select('authProtocol', [['md5', 'MD5'], ['sha', 'SHA-1'], ['sha224', 'SHA-224'], ['sha256', 'SHA-256'], ['sha384', 'SHA-384'], ['sha512', 'SHA-512']], 'sha');
  const authKey = secret('authKey', 'tools.snmp.minKey');
  const privProtocol = select('privProtocol', [['des', 'DES'], ['aes', 'AES-128'], ['aes256b', 'AES-256 (Blumenthal)'], ['aes256r', 'AES-256 (Reeder)']], 'aes');
  const privKey = secret('privKey', 'tools.snmp.minKey');

  const credCommunity = field('Community', community.node);
  const credV3 = [field('form.user', user), field('tools.snmp.level', level)];
  const credAuth = [field('zabbix.auth', authProtocol), field('tools.snmp.authKey', authKey.node)];
  const credPriv = [field('tools.snmp.priv', privProtocol), field('tools.snmp.privKey', privKey.node)];

  function update() {
    const off = version.value === '';
    const v3 = version.value === '3';
    credCommunity.hidden = off || v3;
    for (const f of credV3) f.hidden = !v3;
    for (const f of credAuth) f.hidden = !v3 || level.value === 'noAuthNoPriv';
    for (const f of credPriv) f.hidden = !v3 || level.value !== 'authPriv';
  }
  for (const s of [version, level]) {
    s.addEventListener('change', () => {
      update();
      onChange?.();
    });
  }
  update();

  return {
    version,
    fields: [field(allowOff ? 'SNMP' : 'tools.snmp.version', version), credCommunity, ...credV3, ...credAuth, ...credPriv],
    enabled: () => version.value !== '',
    read: () => ({
      version: version.value, community: community.input.value,
      user: user.value, level: level.value, authProtocol: authProtocol.value, authKey: authKey.input.value,
      privProtocol: privProtocol.value, privKey: privKey.input.value,
    }),
    // Não deixa senhas na memória da página depois de fechar a aba.
    clear: () => {
      community.input.value = authKey.input.value = privKey.input.value = '';
    },
  };
}

function snmpPanel(ctx, tab) {
  const host = el('input', { name: 'host', required: true, value: ctx.host ?? '', autocomplete: 'off' });
  const port = el('input', { name: 'port', type: 'number', min: 1, max: 65535, value: 161 });
  const cred = snmpCredentials({ onChange: () => updateFields() });
  const { version } = cred;

  const operation = select('operation', [['get', 'get'], ['getnext', 'getnext'], ['getbulk', 'getbulk'], ['walk', 'walk']], 'get');
  const oids = el('input', { name: 'oids', value: 'sysName sysDescr sysUpTime', autocomplete: 'off' });
  const nonRepeaters = el('input', { name: 'nonRepeaters', type: 'number', min: 0, value: 0 });
  const maxRepetitions = el('input', { name: 'maxRepetitions', type: 'number', min: 1, max: 1000, value: 20 });
  const maxResults = el('input', { name: 'maxResults', type: 'number', min: 1, max: 100000, value: 10000 });
  const timeout = el('input', { name: 'timeout', type: 'number', min: 200, max: 60000, value: 3000 });
  const retries = el('input', { name: 'retries', type: 'number', min: 0, max: 5, value: 1 });
  const c = scanControls(ctx, tab, 'common.run');
  const tbl = table([
    { key: 'oid', label: 'OID' },
    { key: 'name', i18n: 'form.name' },
    { key: 'type', i18n: 'form.type' },
    { key: 'value', i18n: 'tools.col.value', cls: () => 'wrap' },
  ]);
  let live = false;

  const bulkFields = [field('Non-repeaters', nonRepeaters), field('Max-repetitions', maxRepetitions)];
  const walkFields = [field('tools.snmp.maxResults', maxResults)];
  const PLACEHOLDERS = {
    get: 'tools.snmp.ph.get',
    getnext: 'tools.snmp.ph.getnext',
    getbulk: 'tools.snmp.ph.getbulk',
    walk: 'tools.snmp.ph.walk',
  };

  function updateFields() {
    for (const f of bulkFields) f.hidden = operation.value !== 'getbulk';
    for (const f of walkFields) f.hidden = operation.value !== 'walk';
    oids.dataset.i18nPlaceholder = PLACEHOLDERS[operation.value];
    oids.placeholder = tr(PLACEHOLDERS[operation.value]);
    // getbulk não existe no v1: oferece só o que funciona.
    operation.querySelector('option[value=getbulk]').disabled = version.value === '1';
    if (version.value === '1' && operation.value === 'getbulk') operation.value = 'getnext';
  }
  operation.addEventListener('change', updateFields);
  updateFields();

  const form = el('form', { className: 'tool-form' },
    field('diag.host', host), field('form.port', port), ...cred.fields,
    el('div', { className: 'break' }),
    field('tools.snmp.operation', operation), el('label', { className: 'wide' }, 'OIDs', oids), ...bulkFields, ...walkFields,
    field('tools.timeout', timeout), field('tools.snmp.retries', retries),
    el('div', { className: 'actions' }, c.run, c.cancel, c.csv),
  );
  const hint = el('p', {
    className: 'muted',
    i18n: 'tools.snmp.hint',
  });

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    tbl.clear();
    c.status.textContent = tr('tools.querying');
    c.start(1);
    live = true;
    try {
      const { cancelled, results } = await ctx.api.snmp(tab.id, {
        host: host.value, port: port.value, ...cred.read(),
        operation: operation.value, oids: oids.value, nonRepeaters: nonRepeaters.value,
        maxRepetitions: maxRepetitions.value, maxResults: maxResults.value, timeoutMs: timeout.value, retries: retries.value,
      });
      live = false;
      tbl.clear();
      for (const r of results) tbl.add(r);
      const limit = operation.value === 'walk' && results.length >= Number(maxResults.value) ? tr('tools.snmp.limitReached') : '';
      c.status.textContent = tr(cancelled ? 'tools.snmp.cancelled' : 'tools.snmp.done', { count: results.length, limit });
    } catch (err) {
      c.status.textContent = ctx.cleanError(err);
    }
    live = false;
    c.finish(tbl.rows.length > 0);
  });
  c.csv.addEventListener('click', () => exportCsv(ctx, tbl, `snmp-${host.value}.csv`, c.status));

  return {
    content: [form, hint, c.progress, c.status, tbl.node],
    focus: () => host.focus(),
    onResult: (r) => {
      if (live) tbl.add(r);
    },
    onClose: () => {
      ctx.api.cancelTool(tab.id);
      cred.clear();
    },
  };
}

// ---------- captura de pacotes ----------

function capturePanel(ctx, tab) {
  const body = el('div');
  const status = statusLine();
  let running = false;
  let started = 0;
  let progress = '';
  let timer = null;

  const elapsed = () => {
    const s = Math.floor((Date.now() - started) / 1000);
    return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
  };
  const showRunning = () => {
    status.textContent = `${tr('capture.running')} ${progress}${progress ? ' · ' : ''}${elapsed()}`;
  };
  const size = (n) => (n < 1024 ? `${n} B` : n < 1048576 ? `${(n / 1024).toFixed(1)} KB` : `${(n / 1048576).toFixed(1)} MB`);

  function renderMissing() {
    const again = el('button', { type: 'button', i18n: 'capture.checkAgain' });
    again.addEventListener('click', load);
    body.replaceChildren(
      el('p', {
        i18n: ctx.api.platform === 'win32' ? 'capture.missing.windows' : 'capture.missing.linux',
      }),
      el('div', { className: 'actions' }, again),
    );
  }

  function renderForm(info) {
    const engines = [];
    if (info.dumpcap && info.interfaces.length) engines.push(['dumpcap', 'Wireshark (dumpcap)']);
    if (info.pktmon) engines.push(['pktmon', 'capture.engine.pktmon']);
    const engine = el('select', { name: 'backend' }, ...engines.map(([value, label]) => el('option', { value, ...(isKey(label) ? { i18n: label } : { textContent: label }) })));

    // dumpcap: interface + filtro BPF.
    const iface = el('select', { name: 'iface' },
      ...info.interfaces.map((i) => el('option', { value: i.device, textContent: i.name })));
    const filter = el('input', { name: 'filter', i18nPlaceholder: 'capture.filter.placeholder', autocomplete: 'off' });
    const maxPackets = el('input', { name: 'maxPackets', type: 'number', min: 1, i18nPlaceholder: 'capture.noLimit' });
    // pktmon: filtros simples, todas as placas de rede.
    const ip = el('input', { name: 'ip', i18nPlaceholder: 'capture.ip.placeholder', autocomplete: 'off' });
    const port = el('input', { name: 'port', type: 'number', min: 1, max: 65535, i18nPlaceholder: 'capture.any' });
    const protocol = select('protocol', [['', 'capture.any'], ['TCP', 'TCP'], ['UDP', 'UDP'], ['ICMP', 'ICMP']]);
    const maxSeconds = el('input', { name: 'maxSeconds', type: 'number', min: 1, i18nPlaceholder: 'capture.noLimit' });

    const start = el('button', { type: 'submit', className: 'primary', i18n: 'common.start' });
    const stop = el('button', { type: 'button', i18n: 'common.stop', disabled: true });
    const result = el('div', { className: 'actions' });
    const note = el('p', { className: 'muted' });
    stop.addEventListener('click', () => ctx.api.cancelTool(tab.id));

    const dumpcapFields = [field('Interface', iface), el('label', { className: 'wide' }, el('span', { i18n: 'capture.filter' }), filter), field('capture.maxPackets', maxPackets)];
    const pktmonFields = [field('IP', ip), field('form.port', port), field('capture.protocol', protocol)];
    const form = el('form', { className: 'tool-form' },
      ...(engines.length > 1 ? [field('capture.engine', engine)] : []),
      ...dumpcapFields, ...pktmonFields, field('capture.maxSeconds', maxSeconds),
      el('div', { className: 'actions' }, start, stop),
    );
    const isPktmon = () => engine.value === 'pktmon';
    const switchEngine = () => {
      for (const f of dumpcapFields) f.hidden = isPktmon();
      for (const f of pktmonFields) f.hidden = !isPktmon();
      note.textContent = tr(isPktmon() ? 'capture.note.pktmon' : 'capture.note.dumpcap', { folder: info.folder });
    };
    engine.addEventListener('change', switchEngine);
    switchEngine();

    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      result.replaceChildren();
      const pktmon = isPktmon();
      running = true;
      progress = pktmon ? '' : tr('capture.packets', { count: 0 });
      started = Date.now();
      start.disabled = true;
      stop.disabled = false;
      engine.disabled = true;
      if (pktmon) status.textContent = tr('capture.waitingUac');
      else showRunning();
      timer = setInterval(() => {
        if (!pktmon || progress) showRunning();
      }, 1000);
      try {
        const req = pktmon
          ? { backend: 'pktmon', ip: ip.value, port: port.value, protocol: protocol.value, maxSeconds: maxSeconds.value }
          : { backend: 'dumpcap', iface: iface.value, filter: filter.value, maxPackets: maxPackets.value, maxSeconds: maxSeconds.value };
        const { results } = await ctx.api.captureStart(tab.id, req);
        status.textContent = tr('capture.saved', { count: results.packets, elapsed: elapsed(), file: results.file });
        const open = el('button', { type: 'button', className: 'primary', i18n: info.wireshark ? 'capture.openWireshark' : 'capture.open' });
        const show = el('button', { type: 'button', i18n: 'capture.showInFolder' });
        open.addEventListener('click', () => ctx.api.captureOpen(results.file).catch((err) => {
          status.textContent = ctx.cleanError(err);
        }));
        show.addEventListener('click', () => ctx.api.captureShow(results.file));
        result.replaceChildren(open, show);
      } catch (err) {
        status.textContent = ctx.cleanError(err);
      }
      clearInterval(timer);
      running = false;
      start.disabled = false;
      stop.disabled = true;
      engine.disabled = false;
    });

    body.replaceChildren(form, note, result);
    (isPktmon() ? ip : iface).focus();
  }

  async function load() {
    status.textContent = tr('capture.searching');
    try {
      const info = await ctx.api.captureInfo();
      status.textContent = '';
      if (info.dumpcap && info.interfaces.length) renderForm(info);
      else if (info.pktmon) {
        renderForm(info);
        status.textContent = info.dumpcap
          ? tr('capture.noIfacesPktmon')
          : tr('capture.noWireshark');
      } else {
        renderMissing();
        if (info.dumpcap) {
          status.textContent = ctx.api.platform === 'win32'
            ? tr('capture.noIfaces.windows')
            : tr('capture.noIfaces.linux');
        }
      }
    } catch (err) {
      status.textContent = ctx.cleanError(err);
    }
  }
  load();

  return {
    content: [body, status],
    // dumpcap informa pacotes; pktmon (total -1), o tamanho do arquivo de rastreamento.
    onProgress: (n, total) => {
      if (!running) return;
      progress = total === -1 ? tr('capture.bytes', { size: size(n) }) : tr('capture.packets', { count: n });
      showRunning();
    },
    onClose: () => {
      clearInterval(timer);
      ctx.api.cancelTool(tab.id); // para a captura ao fechar a aba
    },
  };
}

// ---------- agente MCP ----------

const AGENT_MODES = [
  ['off', 'agent.share.off'],
  ['read', 'agent.share.read'],
  ['approve', 'agent.share.approve'],
  ['auto', 'agent.share.auto'],
];

function agentPanel(ctx) {
  const body = el('div', { className: 'agent' });
  const status = statusLine();
  let state = null;
  let logBox = null;
  let rendered = false;
  // O que foi digitado e ainda não salvo sobrevive aos redesenhos (eventos de abas e do agente).
  const draft = { port: null };

  const copyButton = (getText) => {
    const b = el('button', { type: 'button', i18n: 'common.copy' });
    b.addEventListener('click', async () => {
      await ctx.api.clipboardWrite(getText());
      b.textContent = tr('common.copied');
      setTimeout(() => { b.textContent = tr('common.copy'); }, 1500);
    });
    return b;
  };

  function configs(s) {
    const stdio = { mcpServers: { multterm: s.stdio } };
    const httpCfg = { mcpServers: { multterm: { type: 'http', url: s.url, headers: { Authorization: `Bearer ${s.token}` } } } };
    return { stdio: JSON.stringify(stdio, null, 2), http: JSON.stringify(httpCfg, null, 2) };
  }

  function render() {
    const s = state;
    const toggle = el('button', { type: 'button', className: s.enabled ? '' : 'primary', i18n: s.enabled ? 'agent.disable' : 'agent.enable' });
    toggle.addEventListener('click', async () => {
      status.textContent = '';
      try {
        state = { ...state, ...(await ctx.api.agentEnable(!s.enabled)) };
        render();
      } catch (err) {
        status.textContent = ctx.cleanError(err);
      }
    });
    const port = el('input', { name: 'port', type: 'number', min: 1024, max: 65535, value: draft.port ?? s.port });
    port.addEventListener('input', () => { draft.port = port.value; });
    const savePort = el('button', { type: 'button', i18n: 'agent.changePort' });
    savePort.addEventListener('click', async () => {
      try {
        state = { ...state, ...(await ctx.api.agentSetPort(Number(port.value))) };
        draft.port = null;
        render();
      } catch (err) {
        status.textContent = ctx.cleanError(err);
      }
    });
    const newToken = el('button', { type: 'button', i18n: 'agent.newToken' });
    newToken.addEventListener('click', async () => {
      if (!confirm(tr('agent.newToken.confirm'))) return;
      state = { ...state, ...(await ctx.api.agentNewToken()) };
      render();
    });

    const cfg = configs(s);
    const stdioBox = el('pre', { className: 'dns-result agent-config', textContent: cfg.stdio });
    const httpBox = el('pre', { className: 'dns-result agent-config', textContent: cfg.http.replace(s.token, '••••••••') });
    const reveal = el('button', { type: 'button', className: 'link', i18n: 'agent.showToken' });
    reveal.addEventListener('click', () => {
      const hidden = httpBox.textContent.includes('••••');
      httpBox.textContent = hidden ? cfg.http : cfg.http.replace(s.token, '••••••••');
      reveal.dataset.i18n = hidden ? 'agent.hideToken' : 'agent.showToken';
      reveal.textContent = tr(reveal.dataset.i18n);
    });

    // Terminais abertos com o modo de compartilhamento de cada um.
    const terms = ctx.terminalTabs();
    const shareRows = terms.map((t) => {
      const current = s.shares.find((x) => x.tab === t.id)?.mode ?? 'off';
      const sel = select(`share-${t.id}`, AGENT_MODES, current);
      sel.addEventListener('change', async () => {
        await ctx.api.agentShare(t.id, sel.value, t.title, t.detail);
      });
      return el('tr', {}, el('td', { textContent: t.title }), el('td', { className: 'muted', textContent: t.detail ?? '' }), el('td', {}, sel));
    });
    // Mesmo modo para todas as abas de uma vez.
    const all = select('shareAll', [['', 'agent.setAll'], ...AGENT_MODES], '');
    all.addEventListener('change', async () => {
      const mode = all.value;
      all.value = '';
      if (!mode) return;
      if (mode === 'auto' && !confirm(tr('agent.confirmAuto', { count: terms.length }))) return;
      status.textContent = '';
      try {
        for (const t of terms) await ctx.api.agentShare(t.id, mode, t.title, t.detail);
      } catch (err) {
        status.textContent = ctx.cleanError(err);
      }
    });
    if (terms.length > 1) {
      shareRows.unshift(el('tr', { className: 'agent-share-all' },
        el('td', { i18n: 'agent.allTabs' }), el('td', { className: 'muted', textContent: tr('agent.tabCount', { count: terms.length }) }), el('td', {}, all)));
    }
    const unshare = el('button', { type: 'button', className: 'danger', i18n: 'agent.unshareAll', disabled: !s.shares.length });
    unshare.addEventListener('click', () => ctx.api.agentUnshareAll());

    logBox = el('pre', { className: 'dns-result server-log', textContent: (s.log ?? []).join('\n') });

    // Abrir o agente escolhido numa aba local, já apontado para este servidor.
    // Só os agentes encontrados na máquina podem ser escolhidos; os outros aparecem desabilitados.
    const agents = s.agents ?? [];
    const agentSel = el('select', { name: 'agent' }, ...agents.map((a) => el('option', {
      value: a.id,
      selected: a.id === s.agent,
      disabled: a.installed === false,
      textContent: `${a.label}${a.installed === false ? tr('agent.notInstalled') : a.version ? ` ${a.version}` : ''}`,
    })));
    const noneInstalled = agents.length > 0 && agents.every((a) => a.installed === false);
    const redetect = el('button', { type: 'button', i18n: s.detecting ? 'agent.searching' : 'agent.searchAgain', disabled: !!s.detecting });
    redetect.addEventListener('click', async () => {
      redetect.disabled = true;
      redetect.textContent = tr('agent.searching');
      try {
        state = { ...state, ...(await ctx.api.agentDetect()) };
        render();
      } catch (err) {
        status.textContent = ctx.cleanError(err);
      }
    });
    const agentNote = s.detecting && agents.some((a) => a.installed === null)
      ? tr('agent.note.searching')
      : noneInstalled
        ? tr('agent.note.none')
        : s.agentFallback ? tr('agent.note.fallback', { missing: s.agentFallback, using: agents.find((a) => a.id === s.agent)?.label ?? '' }) : '';
    agentSel.addEventListener('change', async () => {
      try {
        state = { ...state, ...(await ctx.api.agentSetAgent(agentSel.value)) };
      } catch (err) {
        status.textContent = ctx.cleanError(err);
      }
    });
    const launch = el('button', { type: 'button', className: 'primary', i18n: 'agent.launch', disabled: noneInstalled });
    launch.addEventListener('click', async () => {
      status.textContent = '';
      try {
        await ctx.openLocal('agent');
      } catch (err) {
        status.textContent = ctx.cleanError(err);
      }
    });

    // Redesenha sem perder a posição da rolagem.
    const scroller = body.closest('.panel');
    const top = scroller?.scrollTop ?? 0;
    body.replaceChildren(
      el('p', {
        i18n: 'agent.intro',
      }),
      el('div', { className: 'actions' }, toggle, el('span', { className: `agent-state ${s.enabled ? 'on' : 'off'}`, textContent: s.enabled ? tr('agent.onAt', { url: s.url }) : tr('agent.off') })),
      el('h3', { i18n: 'agent.launchTitle' }),
      el('div', { className: 'tool-form' }, field('toolbar.agent', agentSel), el('div', { className: 'actions' }, launch, redetect)),
      ...(agentNote ? [el('p', { className: noneInstalled || s.agentFallback ? 'notice' : 'muted', textContent: agentNote })] : []),
      el('p', {
        className: 'muted',
        i18n: 'agent.launchHint',
      }),
      el('h3', { i18n: 'agent.shared' }),
      terms.length
        ? el('table', { className: 'results agent-shares' }, el('tbody', {}, ...shareRows))
        : el('p', { className: 'muted', i18n: 'agent.noTabs' }),
      el('p', {
        className: 'muted',
        i18n: 'agent.modesHint',
      }),
      el('div', { className: 'actions' }, unshare),
      el('h3', { i18n: 'agent.config' }),
      el('p', { className: 'muted', i18n: 'agent.config.stdio' }),
      stdioBox, el('div', { className: 'actions' }, copyButton(() => cfg.stdio)),
      el('p', { className: 'muted', i18n: 'agent.config.http' }),
      httpBox, el('div', { className: 'actions' }, copyButton(() => cfg.http), reveal),
      el('div', { className: 'tool-form' }, field('form.port', port), el('div', { className: 'actions' }, savePort, newToken)),
      el('div', { className: 'server-log-head' }, el('strong', { i18n: 'agent.activity' })),
      logBox,
    );
    if (scroller) scroller.scrollTop = top;
    rendered = true;
  }

  async function load() {
    try {
      state = await ctx.api.agentStatus();
      render();
    } catch (err) {
      status.textContent = ctx.cleanError(err);
    }
  }
  load();

  return {
    content: [body, status],
    onAgentEvent: (ev) => {
      if (!state) return;
      const keepLog = state.log ?? [];
      state = { ...state, ...ev, log: ev.line ? [...keepLog, ev.line] : keepLog };
      if (ev.line && rendered && logBox) {
        logBox.textContent += `${logBox.textContent ? '\n' : ''}${ev.line}`;
        logBox.scrollTop = logBox.scrollHeight;
      }
      if (!ev.line) render();
    },
    onTabsChanged: () => {
      if (state) render();
    },
  };
}

// ---------- servidores locais ----------

function serversPanel(ctx) {
  const body = el('div', { className: 'servers' });
  const status = statusLine();
  const rows = new Map();
  let servers = [];
  let selected = null;
  let detail = null;
  let ticker = null;

  const remaining = (state) => {
    if (!state?.stopAt) return '';
    const s = Math.max(0, Math.round((state.stopAt - Date.now()) / 1000));
    return tr('servers.stopsIn', { seconds: s });
  };
  const stateText = (srv) => (srv.state ? `${srv.state.port ? tr('servers.runningOn', { port: String(srv.state.port) }) : tr('servers.running')}${remaining(srv.state)}` : tr('servers.stopped'));

  function renderRow(srv) {
    const row = rows.get(srv.kind);
    row.badge.textContent = stateText(srv);
    row.badge.className = `server-state ${srv.state ? 'on' : 'off'}`;
    row.start.disabled = !!srv.state;
    row.stop.disabled = !srv.state;
    row.node.classList.toggle('selected', selected === srv.kind);
  }

  async function start(srv) {
    status.textContent = '';
    try {
      const config = detail?.kind === srv.kind ? detail.read() : srv.config;
      await ctx.api.serversStart(srv.kind, config);
      // Recarrega o que ficou gravado (ex.: a senha passa a constar como "definida").
      srv.config = (await ctx.api.serversList()).find((s) => s.kind === srv.kind)?.config ?? config;
    } catch (err) {
      status.textContent = `${srv.title}: ${ctx.cleanError(err)}`;
    }
  }

  function renderDetail(srv) {
    const inputs = new Map();
    const fields = srv.fields.map((f) => {
      const value = srv.config[f.key];
      if (f.type === 'bool') {
        const input = el('input', { type: 'checkbox', name: f.key, checked: value !== false });
        inputs.set(f.key, input);
        return el('label', { className: 'check' }, input, f.label);
      }
      if (f.type === 'textarea') {
        const input = el('textarea', { name: f.key, value: value ?? '', rows: 8, spellcheck: false, className: 'server-textarea' });
        inputs.set(f.key, input);
        return el('label', { className: 'wide' }, f.label, input);
      }
      if (f.type === 'select') {
        const input = select(f.key, f.options, value);
        inputs.set(f.key, input);
        return field(f.label, input);
      }
      if (f.type === 'password') {
        // A senha guardada nunca vem para a tela: em branco mantém a atual.
        const pw = secret(f.key, srv.config[`${f.key}Set`] ? 'servers.blankKeeps' : '');
        inputs.set(f.key, pw.input);
        return field(f.label, pw.node);
      }
      if (f.type === 'dir') {
        const input = el('input', { name: f.key, value: value ?? '', autocomplete: 'off' });
        const pick = el('button', { type: 'button', i18n: 'servers.choose' });
        pick.addEventListener('click', async () => {
          const dir = await ctx.api.serversChooseDir(input.value);
          if (dir) input.value = dir;
        });
        inputs.set(f.key, input);
        return el('label', { className: 'wide' }, f.label, el('span', { className: 'dir-pick' }, input, pick));
      }
      const input = el('input', {
        name: f.key, value: value ?? '', autocomplete: 'off',
        ...(f.type === 'number' ? { type: 'number', min: f.min, max: f.max } : {}),
        ...(f.hint ? { title: f.hint } : {}),
      });
      inputs.set(f.key, input);
      return field(f.label, input);
    });
    const logBox = el('pre', { className: 'dns-result server-log', textContent: srv.log.join('\n') });
    const clear = el('button', { type: 'button', className: 'link', i18n: 'servers.clear' });
    clear.addEventListener('click', async () => {
      await ctx.api.serversClearLog(srv.kind);
      srv.log = [];
      logBox.textContent = '';
    });
    const node = el('div', { className: 'server-detail' },
      el('h3', { textContent: tr('servers.title', { name: srv.title }) }),
      el('p', { className: 'muted', textContent: srv.description }),
      el('div', { className: 'tool-form' }, ...fields),
      el('p', { className: 'muted', i18n: 'servers.applyNext' }),
      el('div', { className: 'server-log-head' }, el('strong', { i18n: 'servers.output' }), clear),
      logBox,
    );
    detail = {
      kind: srv.kind,
      read: () => Object.fromEntries([...inputs].map(([k, input]) => [k, input.type === 'checkbox' ? input.checked : input.type === 'number' ? (input.value === '' ? '' : Number(input.value)) : input.value])),
      append: (line) => {
        logBox.textContent += `${logBox.textContent ? '\n' : ''}${line}`;
        logBox.scrollTop = logBox.scrollHeight;
      },
    };
    return node;
  }

  function selectServer(kind) {
    selected = kind;
    const srv = servers.find((s) => s.kind === kind);
    for (const s of servers) renderRow(s);
    body.querySelector('.server-detail')?.replaceWith(renderDetail(srv));
  }

  async function load() {
    servers = await ctx.api.serversList();
    const list = el('div', { className: 'server-list' });
    for (const srv of servers) {
      const badge = el('span', { className: 'server-state' });
      const startBtn = el('button', { type: 'button', className: 'primary', i18n: 'common.start' });
      const stopBtn = el('button', { type: 'button', i18n: 'common.stop' });
      const name = el('button', { type: 'button', className: 'server-name', textContent: srv.title });
      const node = el('div', { className: 'server-row' }, name, badge, el('span', { className: 'row-actions' }, startBtn, stopBtn));
      node.dataset.kind = srv.kind;
      name.addEventListener('click', () => selectServer(srv.kind));
      startBtn.addEventListener('click', () => {
        if (selected !== srv.kind) selectServer(srv.kind);
        void start(srv);
      });
      stopBtn.addEventListener('click', () => ctx.api.serversStop(srv.kind));
      rows.set(srv.kind, { node, badge, start: startBtn, stop: stopBtn });
      list.append(node);
    }
    body.replaceChildren(list, el('div', { className: 'server-detail' }));
    selectServer(servers[0].kind);
    ticker = setInterval(() => {
      for (const s of servers) if (s.state?.stopAt) renderRow(s);
    }, 1000);
  }
  load().catch((err) => {
    status.textContent = ctx.cleanError(err);
  });

  return {
    content: [body, status],
    onServersEvent: (ev) => {
      const srv = servers.find((s) => s.kind === ev.kind);
      if (!srv) return;
      srv.state = ev.state;
      if (ev.line) {
        srv.log.push(ev.line);
        if (detail?.kind === ev.kind) detail.append(ev.line);
      }
      renderRow(srv);
    },
    onClose: () => clearInterval(ticker),
  };
}

// ---------- VPN (motor IPsec do MultTerm) ----------

const VPN_STATES = { connecting: 'vpn.state.connecting', connected: 'vpn.state.connected', disconnecting: 'vpn.state.disconnecting', off: 'vpn.state.off' };

/**
 * Editor de site de VPN montado a partir do esquema do processo principal (campos, grupos,
 * opções e dependências). A PSK nunca vem preenchida: em branco mantém a atual.
 */
async function siteEditor(ctx, name, { onSaved, onCancel, status }) {
  const [schema, site] = await Promise.all([ctx.api.vpnSiteSchema(), ctx.api.vpnSiteGet(name)]);
  const inputs = new Map();
  const labels = new Map();
  const nameInput = el('input', { name: 'site-name', required: true, value: site.name, autocomplete: 'off', maxLength: 100 });
  let psk = null;

  const control = (f) => {
    const value = site.values[f.key] ?? '';
    if (f.input === 'select') {
      const opts = [...f.options];
      if (value && !opts.some(([v]) => v === value)) opts.push([value, tr('vpn.currentValue', { value })]);
      return select(f.key, opts, value || opts[0][0]);
    }
    if (f.input === 'bool') return el('input', { type: 'checkbox', name: f.key, checked: value === '1' });
    if (f.input === 'secret') {
      psk = secret(f.key, site.pskSet ? 'servers.blankKeeps' : 'vpn.required');
      return psk.node;
    }
    return el('input', {
      name: f.key, value, autocomplete: 'off',
      ...(f.input === 'number' ? { type: 'number', min: f.min, max: f.max } : {}),
      ...(f.hint ? { placeholder: f.hint } : {}),
    });
  };
  const valueOf = (key) => {
    const input = inputs.get(key);
    if (!input) return site.values[key] ?? '';
    if (input.type === 'checkbox') return input.checked ? '1' : '0';
    return input.value;
  };

  const groups = new Map();
  for (const f of schema) {
    const input = control(f);
    const real = f.input === 'secret' ? psk.input : input;
    inputs.set(f.key, real);
    const label = f.input === 'bool'
      ? el('label', { className: 'check' }, input, f.label)
      : el('label', { className: f.input === 'networks' ? 'wide' : '' }, f.label, input);
    labels.set(f.key, label);
    const id = `${f.advanced ? 'a' : 'b'}:${f.group}`;
    if (!groups.has(id)) groups.set(id, { title: f.group, advanced: !!f.advanced, nodes: [] });
    groups.get(id).nodes.push(label);
  }

  // Mostra cada campo só quando a dependência dele está satisfeita (em cadeia).
  const visible = (key) => {
    const f = schema.find((x) => x.key === key);
    if (!f?.when) return true;
    return visible(f.when.key) && f.when.values.includes(valueOf(f.when.key));
  };
  const sync = () => {
    for (const f of schema) labels.get(f.key).hidden = !visible(f.key);
  };

  const section = (g) => el('fieldset', { className: 'site-group' }, el('legend', { textContent: g.title }), el('div', { className: 'tool-form' }, ...g.nodes));
  const basic = [...groups.values()].filter((g) => !g.advanced);
  const advanced = [...groups.values()].filter((g) => g.advanced);
  const save = el('button', { type: 'submit', className: 'primary', i18n: 'vpn.saveSite' });
  const cancel = el('button', { type: 'button', i18n: 'common.cancel' });
  const form = el('form', { className: 'site-editor' },
    el('h3', name ? { textContent: tr('vpn.editSite', { name }) } : { i18n: 'vpn.newSite' }),
    el('div', { className: 'tool-form' }, el('label', { className: 'wide' }, el('span', { i18n: 'vpn.siteName' }), nameInput)),
    ...basic.map(section),
    el('details', { className: 'site-advanced' }, el('summary', { i18n: 'vpn.advanced' }),
      ...advanced.map(section)),
    el('p', {
      className: 'muted',
      i18n: 'vpn.editorHint',
    }),
    el('div', { className: 'actions' }, save, cancel),
  );
  form.addEventListener('input', sync);
  form.addEventListener('change', sync);
  cancel.addEventListener('click', onCancel);
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const values = {};
    for (const f of schema) {
      // Campo oculto não vai: o valor do arquivo fica como está.
      if (f.input === 'secret' || !visible(f.key)) continue;
      values[f.key] = valueOf(f.key);
    }
    if (!name && visible('auth-mutual-psk') && !psk.input.value) {
      status.textContent = tr('vpn.pskMissing');
      psk.input.focus();
      return;
    }
    save.disabled = true;
    try {
      const saved = await ctx.api.vpnSiteSave({ original: name || undefined, name: nameInput.value, values, psk: psk.input.value });
      psk.input.value = '';
      onSaved(saved);
    } catch (err) {
      status.textContent = ctx.cleanError(err);
      save.disabled = false;
    }
  });
  sync();
  return { form, focus: () => nameInput.focus() };
}

function vpnPanel(ctx, tab) {
  const body = el('div');
  const status = statusLine();
  let onStatus = () => {};

  function renderUnsupported() {
    body.replaceChildren(el('p', { i18n: 'vpn.unsupported' }));
  }

  function renderForm(info) {
    const site = el('select', { name: 'site' },
      ...info.sites.map((s) => el('option', {
        value: s.name, textContent: `${s.name} — ${s.host}${s.port ? `:${s.port}` : ''}`,
      })));
    const importBtn = el('button', { type: 'button', i18n: 'vpn.import' });
    const newBtn = el('button', { type: 'button', i18n: 'vpn.newSite' });
    const editBtn = el('button', { type: 'button', i18n: 'menu.session.edit' });
    const exportBtn = el('button', { type: 'button', i18n: 'vpn.export' });
    const deleteBtn = el('button', { type: 'button', className: 'danger', i18n: 'common.delete' });
    const user = el('input', { name: 'user', autocomplete: 'off' });
    const pass = secret('password');
    const connectBtn = el('button', { type: 'submit', className: 'primary', i18n: 'common.connect' });
    const disconnectBtn = el('button', { type: 'button', i18n: 'vpn.disconnect', disabled: true });
    const state = el('p', { className: 'vpn-state' });
    const log = el('pre', { className: 'dns-result vpn-log' });
    const networks = el('div', { className: 'vpn-networks' });
    const userField = field('form.user', user);
    const passField = field('common.password', pass.node);
    const notice = el('p', {
      className: 'muted',
      i18n: 'vpn.notice',
    });

    const current = () => info.sites.find((s) => s.name === site.value);
    let vpnState = info.status;
    const syncSite = () => {
      const s = current();
      userField.hidden = passField.hidden = !s?.credentials;
      if (s && !user.value) user.value = s.savedUser ?? '';
      const inUse = vpnState && vpnState.state !== 'off' && vpnState.site === s?.name;
      editBtn.disabled = exportBtn.disabled = !s;
      deleteBtn.disabled = !s || !!inUse;
      deleteBtn.title = inUse ? tr('vpn.disconnectFirst') : '';
    };
    if (ctx.vpnSite && info.sites.some((s) => s.name === ctx.vpnSite)) site.value = ctx.vpnSite;
    site.addEventListener('change', () => {
      user.value = '';
      syncSite();
    });
    syncSite();

    importBtn.addEventListener('click', async () => {
      try {
        const added = await ctx.api.vpnImport();
        if (!added) return;
        ctx.vpnSite = added.name;
        await load();
        status.textContent = tr('vpn.siteImported', { name: added.name });
      } catch (err) {
        status.textContent = ctx.cleanError(err);
      }
    });
    const openEditor = async (name) => {
      status.textContent = '';
      try {
        const ed = await siteEditor(ctx, name, {
          status,
          onSaved: async (saved) => {
            ctx.vpnSite = saved.name;
            await load();
            status.textContent = tr('vpn.siteSaved', { name: saved.name });
          },
          onCancel: () => load(),
        });
        body.replaceChildren(ed.form);
        ed.focus();
      } catch (err) {
        status.textContent = ctx.cleanError(err);
      }
    };
    newBtn.addEventListener('click', () => openEditor(null));
    editBtn.addEventListener('click', () => openEditor(site.value));
    exportBtn.addEventListener('click', async () => {
      try {
        const path = await ctx.api.vpnSiteExport(site.value);
        if (path) status.textContent = tr('vpn.siteExported', { path });
      } catch (err) {
        status.textContent = ctx.cleanError(err);
      }
    });
    deleteBtn.addEventListener('click', async () => {
      const name = site.value;
      if (!confirm(tr('vpn.confirmDelete', { name }))) return;
      try {
        await ctx.api.vpnSiteDelete(name);
        ctx.vpnSite = undefined;
        await load();
        status.textContent = tr('vpn.siteDeleted', { name });
      } catch (err) {
        status.textContent = ctx.cleanError(err);
      }
    });
    disconnectBtn.addEventListener('click', () => ctx.api.vpnDisconnect().catch((err) => {
      status.textContent = ctx.cleanError(err);
    }));

    async function showNetworks() {
      networks.replaceChildren();
      const { ip, networks: nets } = await ctx.api.vpnNetworks().catch(() => ({ networks: [] }));
      if (!ip && !nets.length) return;
      const tbl = table([{ key: 'network', i18n: 'vpn.network' }]);
      for (const network of nets) {
        const scan = el('button', { type: 'button', className: 'link', i18n: 'tools.scan' });
        scan.addEventListener('click', () => ctx.openTool('netscan', { network }));
        tbl.add({ network }, scan);
      }
      networks.replaceChildren(
        ...(ip ? [el('p', { className: 'muted', textContent: tr('vpn.ip', { ip }) })] : []),
        ...(nets.length ? [tbl.node] : []),
      );
    }

    onStatus = (s) => {
      if (!s) return;
      vpnState = s;
      syncSite();
      const busy = s.state === 'connecting' || s.state === 'disconnecting';
      const up = s.state === 'connected';
      state.textContent = `${s.site}: ${VPN_STATES[s.state] ? tr(VPN_STATES[s.state]) : s.state}${up && s.since ? tr('vpn.since', { time: new Date(s.since).toLocaleTimeString(currentLang()) }) : ''}`;
      state.className = `vpn-state vpn-${s.state}`;
      if (s.error) status.textContent = s.error;
      log.textContent = s.log.trim();
      connectBtn.disabled = busy || up;
      disconnectBtn.disabled = s.state === 'off' || s.state === 'disconnecting';
      site.disabled = editBtn.disabled = busy || up;
      if (up) void showNetworks();
      else networks.replaceChildren();
    };

    const form = el('form', { className: 'tool-form' },
      el('label', { className: 'wide' }, el('span', { i18n: 'vpn.site' }), site),
      el('div', { className: 'actions site-actions' }, newBtn, editBtn, exportBtn, deleteBtn, importBtn),
      el('div', { className: 'break' }), userField, passField,
      el('div', { className: 'actions' }, connectBtn, disconnectBtn),
    );
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      status.textContent = '';
      connectBtn.disabled = true;
      try {
        await ctx.api.vpnConnect({ site: site.value, user: user.value, password: pass.input.value });
        pass.input.value = '';
        status.textContent = '';
        ctx.vpnThen?.();
        ctx.vpnThen = undefined;
      } catch (err) {
        status.textContent = ctx.cleanError(err);
        connectBtn.disabled = false;
      }
    });

    body.replaceChildren(
      ...(ctx.vpnNotice ? [el('p', { className: 'notice', textContent: ctx.vpnNotice })] : []),
      ...(info.sites.length ? [form] : [
        el('p', {
          i18n: 'vpn.noSites',
        }),
        el('div', { className: 'actions' }, newBtn, importBtn),
      ]),
      state, networks, log, notice,
    );
    onStatus(info.status);
    (info.sites.length ? (current()?.credentials && user.value ? pass.input : user) : newBtn).focus();
  }

  async function load() {
    status.textContent = tr('vpn.loading');
    try {
      const info = await ctx.api.vpnInfo();
      status.textContent = '';
      if (!info.supported) renderUnsupported();
      else renderForm(info);
    } catch (err) {
      status.textContent = ctx.cleanError(err);
    }
  }
  load();

  return {
    content: [body, status],
    onVpnStatus: (s) => onStatus(s),
  };
}

// ---------- Wake-on-LAN ----------

function wolPanel(ctx) {
  const withMac = (ctx.sessions ?? []).filter((s) => s.mac);
  const pick = el('select', { name: 'session' },
    el('option', { value: '', i18n: withMac.length ? 'wol.choose' : 'wol.noSessions' }),
    ...withMac.map((s, i) => el('option', { value: String(i), textContent: `${s.folder ? `${s.folder}/` : ''}${s.name} (${s.mac})` })));
  const mac = el('input', { name: 'mac', required: true, value: ctx.mac ?? '', placeholder: 'aa:bb:cc:dd:ee:ff', autocomplete: 'off' });
  const address = el('input', { name: 'address', value: '255.255.255.255', autocomplete: 'off' });
  const port = el('input', { name: 'port', type: 'number', min: 1, max: 65535, value: 9 });
  const run = el('button', { type: 'submit', className: 'primary', i18n: 'wol.send' });
  const status = statusLine();
  pick.addEventListener('change', () => {
    const s = withMac[Number(pick.value)];
    if (s) mac.value = s.mac;
  });

  const form = el('form', { className: 'tool-form' },
    field('tabs.editor', pick), field('MAC', mac), field('Broadcast', address), field('wol.port', port),
    el('div', { className: 'actions' }, run),
  );
  const hint = el('p', {
    className: 'muted',
    i18n: 'wol.hint',
  });
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    run.disabled = true;
    try {
      const sent = await ctx.api.wol({ mac: mac.value, address: address.value, port: port.value });
      status.textContent = tr('wol.toolSent', { mac: sent.mac, address: sent.address, port: String(sent.port) });
    } catch (err) {
      status.textContent = ctx.cleanError(err);
    }
    run.disabled = false;
  });
  return { content: [form, hint, status], focus: () => mac.focus() };
}

// ---------- DNS ----------

const DNS_TYPES = ['A', 'AAAA', 'CNAME', 'MX', 'TXT', 'NS', 'SOA', 'SRV'];

function dnsPanel(ctx) {
  const name = el('input', { name: 'name', required: true, value: ctx.host ?? '', i18nPlaceholder: 'dns.name.placeholder', autocomplete: 'off' });
  const type = el('select', { name: 'type' }, ...DNS_TYPES.map((t) => el('option', { value: t, textContent: t })));
  const server = el('input', { name: 'server', i18nPlaceholder: 'dns.server.placeholder', autocomplete: 'off' });
  const run = el('button', { type: 'submit', className: 'primary', i18n: 'dns.query' });
  const status = statusLine();
  const out = el('pre', { className: 'dns-result' });

  const form = el('form', { className: 'tool-form' },
    field('dns.name', name), field('form.type', type), field('dns.server', server),
    el('div', { className: 'actions' }, run),
  );
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    run.disabled = true;
    status.textContent = tr('tools.querying');
    out.textContent = '';
    try {
      const r = await ctx.api.dnsQuery(name.value, type.value, server.value);
      status.textContent = tr('dns.done', { query: r.query, type: r.type, server: r.server, count: r.records.length });
      out.textContent = r.records.join('\n') || tr('dns.none');
    } catch (err) {
      status.textContent = ctx.cleanError(err);
    }
    run.disabled = false;
  });

  return { content: [form, status, out], focus: () => name.focus() };
}

// ---------- portas abertas locais ----------

function localPortsPanel(ctx, tab) {
  const filter = el('input', { type: 'search', i18nPlaceholder: 'localports.filter.placeholder', autocomplete: 'off' });
  const view = el('select', {},
    el('option', { value: 'listen', i18n: 'localports.view.listen' }),
    el('option', { value: 'established', i18n: 'localports.view.established' }),
    el('option', { value: 'all', i18n: 'localports.view.all' }),
  );
  const refresh = el('button', { type: 'button', className: 'primary', i18n: 'localports.refresh' });
  const auto = el('input', { type: 'checkbox' });
  const csv = el('button', { type: 'button', i18n: 'tools.exportCsv', disabled: true });
  const status = statusLine();
  const tbl = table([
    { key: 'proto', i18n: 'capture.protocol' },
    { key: 'local', label: 'Local' },
    { key: 'remote', i18n: 'localports.col.remote' },
    { key: 'state', i18n: 'tools.col.state' },
    { key: 'process', i18n: 'localports.col.process' },
    { key: 'pid', label: 'PID' },
  ]);
  let all = [];
  let timer = null;

  const endpoint = (a, p) => (p === null ? a || '*' : a.includes(':') ? `[${a}]:${p}` : `${a}:${p}`);
  const STATE = { Listen: 'localports.state.listen', Established: 'localports.state.established', TimeWait: 'localports.state.timeWait', CloseWait: 'localports.state.closeWait', Bound: 'localports.state.bound' };

  function render() {
    const q = filter.value.trim().toLowerCase();
    tbl.clear();
    const shown = all.filter((r) => {
      if (view.value === 'listen' && !(r.state === 'Listen' || r.proto === 'UDP')) return false;
      if (view.value === 'established' && r.state !== 'Established') return false;
      if (!q) return true;
      return [r.localPort, r.remotePort, r.localAddress, r.remoteAddress, r.process, r.pid].some((v) => String(v ?? '').toLowerCase().includes(q));
    });
    for (const r of shown) {
      tbl.add({
        proto: r.proto,
        local: endpoint(r.localAddress, r.localPort),
        // Em escuta (e UDP) não há par remoto: o sistema mostra 0.0.0.0:0, que só confunde.
        remote: r.proto === 'UDP' || r.state === 'Listen' ? '' : endpoint(r.remoteAddress, r.remotePort),
        state: STATE[r.state] ? tr(STATE[r.state]) : r.state,
        process: r.process || tr('localports.noAccess'),
        pid: r.pid,
      });
    }
    csv.disabled = shown.length === 0;
    status.textContent = tr('localports.status', { shown: shown.length, total: all.length, time: new Date().toLocaleTimeString(currentLang()) });
  }

  async function load() {
    refresh.disabled = true;
    try {
      all = await ctx.api.localPorts();
      render();
    } catch (err) {
      status.textContent = ctx.cleanError(err);
    }
    refresh.disabled = false;
  }

  filter.addEventListener('input', render);
  view.addEventListener('change', render);
  refresh.addEventListener('click', load);
  auto.addEventListener('change', () => {
    clearInterval(timer);
    timer = auto.checked ? setInterval(load, 5000) : null;
  });
  csv.addEventListener('click', () => exportCsv(ctx, tbl, 'conexoes.csv', status));

  const bar = el('div', { className: 'tool-form' },
    field('localports.show', view), field('capture.filter', filter),
    el('label', { className: 'check' }, auto, ' ', el('span', { i18n: 'localports.auto' })),
    el('div', { className: 'actions' }, refresh, csv),
  );
  load();
  return {
    content: [bar, status, tbl.node],
    focus: () => filter.focus(),
    onClose: () => clearInterval(timer),
  };
}

// ---------- gerador de senhas ----------

const PASSWORD_DEFAULTS = {
  length: 16, upper: true, lower: true, digits: true, symbols: true, symbolSet: '!@#$%&*()-_=+[]{};:,.<>/?~^',
  excludeAmbiguous: false, exclude: '', cliSafe: false, requireEach: true, count: 1,
};
const PASSWORD_PREFS = 'passwordOptions';

function loadPasswordPrefs() {
  try {
    return { ...PASSWORD_DEFAULTS, ...JSON.parse(localStorage.getItem(PASSWORD_PREFS) ?? '{}') };
  } catch {
    return { ...PASSWORD_DEFAULTS };
  }
}

function passwordPanel(ctx) {
  const prefs = loadPasswordPrefs();
  const number = (name, min, max) => el('input', { name, type: 'number', min, max, value: prefs[name], required: true });
  const text = (name, placeholder) => el('input', { name, value: prefs[name], i18nPlaceholder: placeholder, autocomplete: 'off', spellcheck: false });
  const check = (name, label) => {
    const input = el('input', { name, type: 'checkbox', checked: prefs[name] });
    return { input, node: el('label', { className: 'check' }, input, el('span', { i18n: label })) };
  };

  const length = number('length', 4, 128);
  const count = number('count', 1, 100);
  const symbolSet = text('symbolSet', 'passwords.symbolSet.placeholder');
  const exclude = text('exclude', 'passwords.exclude.placeholder');
  const boxes = {
    upper: check('upper', 'passwords.upper'),
    lower: check('lower', 'passwords.lower'),
    digits: check('digits', 'passwords.digits'),
    symbols: check('symbols', 'passwords.symbols'),
    excludeAmbiguous: check('excludeAmbiguous', 'passwords.excludeAmbiguous'),
    cliSafe: check('cliSafe', 'passwords.cliSafe'),
    requireEach: check('requireEach', 'passwords.requireEach'),
  };
  const run = el('button', { type: 'submit', className: 'primary', i18n: 'passwords.generate' });
  const copyAll = el('button', { type: 'button', i18n: 'passwords.copyAll', disabled: true });
  const reset = el('button', { type: 'button', i18n: 'passwords.reset' });
  const status = statusLine();
  const meter = el('p', { className: 'password-strength' });
  const list = el('ol', { className: 'password-list' });
  let current = [];

  const form = el('form', { className: 'tool-form password-form' },
    field('passwords.length', length), field('passwords.count', count),
    el('div', { className: 'password-checks' }, boxes.upper.node, boxes.lower.node, boxes.digits.node, boxes.symbols.node),
    field('passwords.symbolSet', symbolSet), field('passwords.exclude', exclude),
    el('div', { className: 'password-checks' }, boxes.excludeAmbiguous.node, boxes.cliSafe.node, boxes.requireEach.node),
    el('div', { className: 'actions' }, run, copyAll, reset),
  );

  const options = () => ({
    length: length.value, count: count.value, symbolSet: symbolSet.value, exclude: exclude.value,
    ...Object.fromEntries(Object.entries(boxes).map(([k, b]) => [k, b.input.checked])),
  });

  async function copy(textToCopy, what) {
    try {
      await ctx.api.clipboardWrite(textToCopy);
      status.textContent = tr('passwords.copied', { what });
    } catch (err) {
      status.textContent = ctx.cleanError(err);
    }
  }

  async function generate() {
    symbolSet.disabled = !boxes.symbols.input.checked;
    const opts = options();
    try {
      const r = await ctx.api.generatePasswords(opts);
      // Só as opções ficam lembradas; as senhas, nunca.
      localStorage.setItem(PASSWORD_PREFS, JSON.stringify({ ...opts, length: Number(opts.length), count: Number(opts.count) }));
      current = r.passwords;
      list.replaceChildren(...r.passwords.map((pw) => {
        const btn = el('button', { type: 'button', i18n: 'common.copy' });
        btn.addEventListener('click', () => copy(pw, tr('common.password')));
        return el('li', {}, el('code', { className: 'password', textContent: pw }), btn);
      }));
      meter.className = `password-strength strength-${r.strength.replace(' ', '-').normalize('NFD').replace(/[̀-ͯ]/g, '')}`;
      meter.textContent = tr('passwords.strength', { strength: tr(`passwords.strength.${r.strength.replace(' ', '-').normalize('NFD').replace(/[\u0300-\u036f]/g, '')}`), bits: Math.round(r.entropy), pool: r.poolSize });
      status.textContent = '';
    } catch (err) {
      current = [];
      list.replaceChildren();
      meter.textContent = '';
      status.textContent = ctx.cleanError(err);
    }
    copyAll.disabled = current.length < 2;
  }

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    void generate();
  });
  // Mudou uma opção: gera de novo (só quando os números são válidos, para não brigar com a digitação).
  form.addEventListener('change', () => {
    if (form.checkValidity()) void generate();
  });
  copyAll.addEventListener('click', () => copy(current.join('\n'), tr('passwords.n', { count: current.length })));
  reset.addEventListener('click', () => {
    length.value = PASSWORD_DEFAULTS.length;
    count.value = PASSWORD_DEFAULTS.count;
    symbolSet.value = PASSWORD_DEFAULTS.symbolSet;
    exclude.value = PASSWORD_DEFAULTS.exclude;
    for (const [k, b] of Object.entries(boxes)) b.input.checked = PASSWORD_DEFAULTS[k];
    void generate();
  });
  void generate();

  const hint = el('p', {
    className: 'muted',
    i18n: 'passwords.hint',
  });
  return { content: [form, meter, list, status, hint], focus: () => length.focus() };
}

const PANELS = { portscan: portScanPanel, netscan: netScanPanel, dns: dnsPanel, snmp: snmpPanel, localports: localPortsPanel, wol: wolPanel, passwords: passwordPanel, capture: capturePanel, vpn: vpnPanel, servers: serversPanel, agent: agentPanel };

/** Cria o painel da ferramenta `kind` dentro de `tab.panel`; devolve os ganchos da aba. */
export function buildToolPanel(kind, ctx, tab) {
  const make = PANELS[kind];
  if (!make) throw new Error(`unknown tool: ${kind}`);
  const p = make(ctx, tab);
  tab.panel.append(el('div', { className: 'tool-body' }, el('h2', { i18n: toolTitleKey(kind) }), ...p.content));
  return p;
}

/** Chave do título da ferramenta (aba e cabeçalho do painel). */
export const toolTitleKey = (kind) => `tools.title.${kind}`;
