// Desktop minute inspector. The main monitor owns ICMP; only explicit service checks run here.
(function () {
  'use strict';
  const minute = 60000;
  const call = window.API.call;
  const t = (zh, en, ru) => ({ 'zh-CN': zh, en, ru })[WTTheme.lang] || en;
  const title = t('质量回看', 'Quality history', 'История качества');
  const labels = {
    icmp: 'ICMP',
    'tcp-path': t('TCP 路径', 'TCP path', 'Маршрут TCP'),
    'udp-path': t('UDP 路径', 'UDP path', 'Маршрут UDP'),
    'udp-session': t('UDP 会话', 'UDP session', 'Сеанс UDP'),
    https: 'HTTPS'
  };
  const statuses = {
    ok: t('已响应', 'Reply', 'Ответ'),
    timeout: t('超时', 'Timeout', 'Тайм-аут'),
    unreachable: t('不可达', 'Unreachable', 'Недоступен'),
    error: t('请求失败', 'Request failed', 'Ошибка запроса'),
    dns_error: t('解析失败', 'DNS failed', 'Ошибка DNS'),
    http_error: t('HTTP 异常', 'HTTP error', 'Ошибка HTTP'),
    unknown: t('终点未知', 'Unknown endpoint state', 'Нет данных о цели'),
    gap: t('未发送', 'Not sent', 'Не отправлено')
  };
  const noData = t('该分钟无记录', 'No samples in this minute', 'За эту минуту данных нет');
  const now = () => Math.floor(Date.now() / minute) * minute;
  const clock = ts => new Date(ts).toTimeString().slice(0, 8);
  const localTime = ts => new Date(ts - new Date(ts).getTimezoneOffset() * minute).toISOString().slice(0, 16);
  const ms = n => Number.isFinite(n) ? n.toFixed(2) : '—';
  const percent = (count, total) => total ? (100 * count / total).toFixed(1) + '%' : '—';

  function summarize(rows) {
    const times = rows.map(r => r.ms).filter(Number.isFinite).sort((a, b) => a - b);
    const mid = Math.floor(times.length / 2);
    const median = times.length ? (times[Math.floor((times.length - 1) / 2)] + times[mid]) / 2 : null;
    const attempts = rows.filter(r => r.status && !['unknown', 'gap', 'dns_error'].includes(r.status));
    const timeouts = attempts.filter(r => r.status === 'timeout').length;
    const sent = rows.reduce((n, r) => n + (r.sent || 0), 0);
    const lost = rows.reduce((n, r) => n + (r.lost || 0), 0);
    return { rows, median, min: times[0], max: times[times.length - 1],
      changes: rows.filter(r => r.changed).length, timeout: percent(timeouts, attempts.length),
      loss: percent(lost, sent) };
  }

  // Missing replies provide no evidence of a change. A new endpoint TTL needs two replies.
  function buckets(samples, end) {
    const groups = Array.from({length: 15}, () => []);
    let previous;
    for (const row of samples) {
      if (row.path && row.status !== 'gap') {
        row.changed = !!previous && (
          (row.dst && row.dst !== previous.dst) ||
          (row.status === 'ok' && previous.status === 'ok' && row.path.length !== previous.path.length) ||
          row.path.some((ip, i) => ip && previous.path[i] && ip !== previous.path[i])
        );
        previous = row;
      }
      const index = 14 + Math.floor((row.ts - end) / minute);
      if (groups[index]) groups[index].push(row);
    }
    return groups.map(summarize);
  }

  const dialog = document.createElement('dialog');
  dialog.id = 'quality';
  dialog.setAttribute('aria-label', title);
  const find = selector => dialog.querySelector(selector);
  const field = id => find('#q-' + id);
  const tabs = [t('趋势', 'Trend', 'Тренд'), t('路由', 'Path', 'Маршрут'), t('业务', 'Service', 'Сервис')];
  const start = t('开始记录', 'Start recording', 'Начать запись');
  const stop = t('停止记录', 'Stop recording', 'Остановить запись');
  dialog.innerHTML = `
    <header><strong>${title}</strong><button id="q-close" aria-label="${t('关闭','Close','Закрыть')}">×</button></header>
    <section>
      <select id="q-target" aria-label="${t('目标','Target','Цель')}"></select>
      <select id="q-stream" aria-label="${t('数据来源','Source','Источник')}"></select>
      <input id="q-time" type="datetime-local" aria-label="${t('本地时间','Local time','Местное время')}">
      <button id="q-now">${t('现在','Now','Сейчас')}</button>
    </section>
    <p id="q-context"></p>
    <nav>${tabs.map((label, i) => '<button data-tab="' + i + '">' + label + '</button>').join('')}</nav>
    <div id="q-view"></div>
    <details>
      <summary>${t('记录自有服务或导入数据','Record your service or import data','Запись своего сервиса или импорт')}</summary>
      <section>
        <select id="q-protocol"><option value="https">HTTPS HEAD /</option><option value="tcp">TCP echo</option><option value="udp">UDP echo</option></select>
        <input id="q-port" type="number" min="1" max="65535" value="7007" hidden aria-label="${t('端口','Port','Порт')}">
        <button id="q-toggle" disabled>${start}</button>
        <span>${t('每轮结束后等 10 秒，离开首页停止','10 s between checks, stops on leaving home','Пауза 10 с, до ухода с главной')}</span>
      </section>
      <p id="q-unavailable" role="status" hidden></p>
      <section>
        <select id="q-source">${['udp-session','tcp-path','udp-path'].map(key => '<option value="' + key + '">' + labels[key] + '</option>').join('')}</select>
        <input id="q-file" type="file" accept=".json,application/json">
        <button id="q-import">${t('导入 JSON','Import JSON','Импорт JSON')}</button>
      </section>
    </details>
    <output role="status"></output>`;
  document.body.append(dialog);
  const target = field('target'), stream = field('stream'), time = field('time');
  const view = field('view'), output = find('output');
  let tab = 0, request = 0, recording = null, following = true;
  let availability = null;
  const needCurl = t('请安装支持 HTTPS 的系统 curl，然后重新打开质量回看。', 'Install system curl with HTTPS support and reopen Quality history.', 'Установите системный curl с поддержкой HTTPS и снова откройте историю.');
  const inactive = t('目标已移除。请先在首页重新添加该目标。', 'Add this removed target back on the home screen to record.', 'Для записи верните удалённую цель на главную страницу.');

  function updateControls() {
    const current = availability?.targets.find(row => String(row.id) === target.value);
    const https = field('protocol').value === 'https';
    field('port').hidden = https;
    let reason = '';
    if (availability?.simulated) reason = t('模拟网络下无法记录服务。', 'Service recording is unavailable in simulation.', 'Запись сервисов недоступна в симуляции.');
    else if (current && !current.active) reason = inactive;
    else if (current && https && !availability.https) reason = needCurl;
    field('unavailable').textContent = reason;
    field('unavailable').hidden = !reason;
    field('toggle').disabled = !recording && (!current || !!reason);
    field('import').disabled = !current || availability.simulated;
  }
  let end = now(), selected = 14, data = [];
  let icmp = [], web = [];
  function options(select, items, value) {
    select.replaceChildren(...items.map(([key, label]) => new Option(label, key)));
    if (items.some(([key]) => String(key) === value)) select.value = value;
  }
  function fail(error) {
    output.textContent = t('无法完成操作','Operation failed','Ошибка') + ' · ' + String(error);
  }

  function table(columns, records) {
    const box = document.createElement('div');
    box.className = 'q-scroll';
    const grid = document.createElement('table');
    const header = grid.createTHead().insertRow();
    columns.forEach(name => header.appendChild(document.createElement('th')).textContent = name);
    const body = grid.createTBody();
    for (const cells of records) {
      const row = body.insertRow();
      cells.forEach(value => row.insertCell().textContent = value);
    }
    box.append(grid);
    view.append(box);
  }

  function chart() {
    const max = Math.max(1, ...data.map(b => b.max || 0));
    const graph = document.createElement('div');
    graph.className = 'q-graph';
    data.forEach((b, i) => {
      const point = document.createElement('button');
      const label = clock(end - (14 - i) * minute).slice(0, 5);
      point.setAttribute('aria-pressed', i === selected);
      point.title = label + ' · ' + (b.rows.length ? ms(b.median) + ' ms' : noData);
      point.innerHTML = '<span>' + (b.changes ? 'Δ ' + b.changes : '') + '</span><div></div><small>' + label + '</small>';
      if (Number.isFinite(b.median)) {
        const band = document.createElement('i');
        band.style.bottom = (100 * b.min / max) + '%';
        band.style.height = (100 * (b.max - b.min) / max) + '%';
        const line = document.createElement('b');
        line.style.bottom = (100 * b.median / max) + '%';
        point.children[1].append(band, line);
      }
      point.onclick = () => {
        following = false;
        selected = i;
        time.value = localTime(end - (14 - i) * minute);
        render();
      };
      graph.append(point);
    });
    view.append(graph);
  }

  function render() {
    dialog.querySelectorAll('[data-tab]').forEach((el, i) => el.setAttribute('aria-pressed', i === tab));
    view.replaceChildren();
    const b = data[selected];
    if (!b) return;
    const session = stream.value === 'udp-session';
    const echo = stream.value.includes('-echo:');
    const https = stream.value === 'https';
    const change = t('路径变化','Path changes','Изменения маршрута');
    const route = icmp[selected];
    const delta = route.rows.some(r => r.status !== 'gap') ? route.changes : '—';
    field('context').textContent = [
      t('当分钟中位数', 'Minute medians', 'Медианы за минуту'),
      'ICMP RTT ' + ms(route.median) + ' ms',
      'ICMP ' + change + ' ' + delta,
      'HTTPS TTFB ' + ms(web[selected]?.median) + ' ms'
    ].join('  ·  ');
    const endpoint = t('终点','Endpoint','Цель');
    const timeLabel = t('时间','Time','Время');
    const latency = https ? 'TTFB' : 'RTT';
    const ratio = session ? t('会话丢包率','Session loss','Потери сеанса') :
      echo ? t('回显超时率','Echo timeouts','Тайм-ауты эха') : t('超时率','Timeouts','Тайм-ауты');
    if (tab === 0) {
      chart();
      table([timeLabel, latency + ' ' + t('中位数','median','медиана') + ' (ms)', 'Min – Max (ms)', ratio, 'Δ ' + change],
        data.map((item, i) => [clock(end - (14 - i) * minute).slice(0, 5), ms(item.median),
          ms(item.min) + ' – ' + ms(item.max), session ? item.loss : item.timeout,
          item.rows.some(r => r.path) ? item.changes : '—']).reverse());
      const row = find('tbody').rows[14 - selected];
      row.className = 'q-picked';
      find('.q-scroll').scrollTop = Math.max(0, row.offsetTop - row.offsetHeight * 2);
      return;
    }
    if (!b.rows.length) { view.textContent = noData; return; }
    if (tab === 1) {
      if (!b.rows.some(r => r.path)) {
        view.textContent = t('请选择 ICMP 或已导入的 TCP / UDP 路径。','Select ICMP or an imported TCP / UDP path.','Выберите ICMP или импортированный маршрут TCP / UDP.');
        return;
      }
      view.textContent = t('* 表示该跳未响应，终点状态单独判断。','* means a silent hop. Endpoint status is separate.','* означает отсутствие ответа узла. Состояние цели отдельно.');
      table([timeLabel, endpoint, 'RTT (ms)', 'Δ', 'TTL 1 →'],
        b.rows.map(r => [clock(r.ts), statuses[r.status], ms(r.ms), r.changed ? 'Δ' : '',
          r.status === 'gap' ? '—' : r.path.map(ip => ip || '*').join(' → ')]));
    } else if (https) {
      table([timeLabel, 'HTTP', 'DNS (ms)', 'TCP (ms)', 'TLS (ms)', t('等待首字节','Wait','Ожидание') + ' (ms)', 'TTFB (ms)'],
        b.rows.map(r => [clock(r.ts), r.code || (r.curl ? 'curl ' + r.curl : statuses[r.status]), ...[r.dns,r.tcp,r.tls,r.wait,r.ms].map(ms)]));
    } else if (session) {
      table([timeLabel, 'RTT (ms)', t('发送','Sent','Передано'), t('丢失','Lost','Потеряно'), ratio],
        b.rows.map(r => [clock(r.ts), ms(r.ms), r.sent, r.lost, percent(r.lost, r.sent)]));
    } else if (echo) {
      view.textContent = t('回显超时只表示未收到匹配的回复，实际丢包请查看 UDP 会话。','Echo timeouts count missing replies. See UDP sessions for packet loss.','Тайм-аут эха означает отсутствие ответа. Потери см. в сеансе UDP.');
      table([timeLabel, 'IP', endpoint, 'RTT (ms)'], b.rows.map(r => [clock(r.ts), r.dst, statuses[r.status], ms(r.ms)]));
    } else {
      view.textContent = t('请选择 HTTPS、UDP 会话或回显服务。','Select HTTPS, UDP session or echo.','Выберите HTTPS, сеанс UDP или эхо.');
    }
  }

  async function refresh(preferred = stream.value || 'icmp') {
    const id = ++request;
    view.replaceChildren();
    field('context').textContent = '';
    data = [];
    if (!target.value) {
      view.textContent = t('请先添加目标','Add a target first','Сначала добавьте цель');
      return;
    }
    try {
      const read = key => call('quality_read', {target: Number(target.value), stream: key, minute: end});
      const result = await read(preferred);
      if (id !== request) return;
      const keys = ['icmp', ...result.streams];
      if (!keys.includes(preferred)) return refresh('icmp');
      const route = preferred === 'icmp' ? result : await read('icmp');
      if (id !== request) return;
      const service = preferred === 'https' ? result : keys.includes('https') ? await read('https') : null;
      if (id !== request) return;
      options(stream, keys.map(key => [key, labels[key] || key.toUpperCase()]), preferred);
      icmp = buckets(route.samples, end);
      web = service ? buckets(service.samples, end) : [];
      data = preferred === 'icmp' ? icmp : preferred === 'https' ? web : buckets(result.samples, end);
      render();
    } catch (e) { if (id === request) fail(e); }
  }

  function pick(ts, live = false) {
    if (!Number.isFinite(ts)) return;
    following = live;
    end = Math.floor(ts / minute) * minute;
    selected = 14;
    time.value = localTime(end);
    refresh();
  }
  time.onchange = () => pick(Date.parse(time.value));
  field('now').onclick = () => pick(now(), true);
  target.onchange = () => { updateControls(); refresh('icmp'); };
  stream.onchange = () => refresh();
  field('close').onclick = () => dialog.close();
  dialog.querySelectorAll('[data-tab]').forEach((el, i) => el.onclick = () => { tab = i; render(); });
  field('protocol').onchange = updateControls;
  field('import').onclick = async () => {
    const file = field('file').files[0];
    const source = field('source').value;
    const host = target.value;
    if (!file || !host || file.size > 2000000) return fail('JSON ≤ 2 MB');
    try {
      const rows = JSON.parse(await file.text());
      await call('quality_import', {target:Number(host), stream:source, rows});
      if (host !== target.value) return;
      output.textContent = t('已导入','Imported','Импортировано') + ' · ' + rows.length;
      if (![...stream.options].some(option => option.value === source)) stream.add(new Option(labels[source], source));
      stream.value = source;
      pick(Math.max(...rows.map(r => r.ts)));
    } catch (e) { fail(e); }
  };

  function setRecording(job) {
    clearTimeout(recording?.timer);
    recording = job;
    field('toggle').textContent = job ? stop : start;
    for (const el of [field('protocol'),field('port'),target]) el.disabled = !!job;
    updateControls();
    document.querySelector('[data-quality]').textContent = title + (job ? ' ●' : '');
  }
  async function collect(job) {
    try {
      const key = await call('quality_collect', job.args);
      if (job !== recording) return;
      output.textContent = key.toUpperCase() + ' · ' + clock(Date.now());
      if (dialog.open && following && (job.first || stream.value === key)) {
        job.first = false;
        end = now();
        selected = 14;
        time.value = localTime(end);
        await refresh(key);
      }
      if (job === recording) job.timer = setTimeout(() => collect(job), 10000);
    } catch (e) {
      if (job !== recording) return;
      if (e === 'curl_missing' && availability) availability.https = false;
      if (e === 'inactive' && availability) {
        const row = availability.targets.find(item => item.id === job.args.target);
        if (row) row.active = false;
      }
      setRecording(null);
      output.textContent = '';
      if (field('unavailable').hidden) fail(e);
    }
  }
  field('toggle').onclick = () => {
    if (recording) return setRecording(null);
    if (!target.value) return;
    const protocol = field('protocol').value;
    const port = protocol === 'https' ? 443 : Number(field('port').value);
    if (!Number.isInteger(port) || port < 1 || port > 65535) return fail('1–65535');
    output.textContent = '';
    setRecording({args:{target:Number(target.value),protocol,port}, first:following});
    collect(recording);
  };

  window.Quality = {button: () => '<button type="button" data-quality>' + title + '</button>'};
  document.addEventListener('click', async event => {
    if (!event.target.closest('[data-quality]')) return;
    availability = null;
    updateControls();
    dialog.showModal();
    try {
      availability = await call('quality_targets');
      options(target, availability.targets.map(row => [row.id, row.host]), target.value);
      updateControls();
      pick(now(), true);
    } catch (e) { fail(e); }
  });
})();
