'use strict';

function plainActivation(event) {
  return event.button === 0 && !event.altKey && !event.ctrlKey && !event.metaKey && !event.shiftKey;
}

function arrowDirection(event) {
  if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return 0;
  if (event.key === 'ArrowLeft') return -1;
  if (event.key === 'ArrowRight') return 1;
  return 0;
}

function connectCarousel(root) {
  const picks = Array.from(root.querySelectorAll('[data-picks] a'));
  const picture = root.querySelector('[data-feature]');
  const name = root.querySelector('[data-name]');
  const description = root.querySelector('[data-description]');
  const controls = root.querySelector('[data-controls]');
  const count = root.querySelector('[data-count]');
  const full = root.querySelector('[data-full]');
  const dialog = full ? document.getElementById('lightbox') : null;
  const dialogPicture = dialog?.querySelector('#light-picture');
  const dialogCaption = dialog?.querySelector('#light-caption');
  let active = 0;
  const film = root.querySelector('[data-take]');
  const play = root.querySelector('[data-play]');
  let attempt = 0;
  function showStill() {
    if (!film) return;
    attempt++;
    film.pause();
    film.hidden = true;
    picture.hidden = false;
    play.textContent = '▶ В движении';
    play.setAttribute('aria-pressed', 'false');
  }
  if (film && play) {
    play.hidden = false;
    film.muted = true;
    film.addEventListener('ended', showStill);
    document.addEventListener('visibilitychange', () => { if (document.hidden) showStill(); });
    play.addEventListener('click', async () => {
      if (!film.paused || !film.hidden) { showStill(); return; }
      const request = ++attempt;
      const shot = 'img/crossing-turn-' + String(active).padStart(2, '0') + '.mp4';
      film.setAttribute('aria-label', name.textContent + ' в движении');
      film.poster = picture.src;
      if (film.getAttribute('src') !== shot) film.src = shot;
      else film.currentTime = 0;
      play.textContent = 'Загрузка…';
      play.setAttribute('aria-pressed', 'true');
      try {
        await film.play();
        if (request !== attempt) return;
        picture.hidden = true;
        film.hidden = false;
        play.textContent = '■ К портрету';
      } catch {
        if (request === attempt) { showStill(); play.textContent = '↻ Повторить'; }
      }
    });
    showStill();
  }

  function syncDialog() {
    dialogPicture.src = picture.src;
    dialogPicture.alt = picture.alt;
    dialogCaption.textContent = name.textContent;
  }

  function select(index) {
    showStill();
    active = (index + picks.length) % picks.length;
    const pick = picks[active];
    const title = pick.querySelector('span').textContent;
    for (const link of picks) {
      if (link === pick) link.setAttribute('aria-current', 'true');
      else link.removeAttribute('aria-current');
    }
    picture.src = pick.href;
    picture.alt = title;
    name.textContent = title;
    if (description) description.textContent = pick.dataset.caption;
    if (full) full.href = pick.href;
    count.textContent = String(active + 1).padStart(2, '0') + ' / ' + String(picks.length).padStart(2, '0');
    if (dialog?.open) syncDialog();
  }

  picks.forEach((pick, index) => {
    pick.addEventListener('click', event => {
      if (!plainActivation(event)) return;
      event.preventDefault();
      select(index);
    });
  });
  controls.hidden = false;
  controls.querySelector('[data-prev]').addEventListener('click', () => select(active - 1));
  controls.querySelector('[data-next]').addEventListener('click', () => select(active + 1));
  root.addEventListener('keydown', event => {
    const direction = arrowDirection(event);
    if (!direction) return;
    event.preventDefault();
    const focused = picks.indexOf(event.target);
    select((focused === -1 ? active : focused) + direction);
    if (focused !== -1) picks[active].focus();
  });

  if (typeof dialog?.showModal === 'function') {
    full.addEventListener('click', event => {
      if (!plainActivation(event)) return;
      event.preventDefault();
      syncDialog();
      dialog.showModal();
    });
    dialog.addEventListener('click', event => {
      if (event.target === dialog) dialog.close();
    });
    dialog.querySelector('#light-prev').addEventListener('click', () => select(active - 1));
    dialog.querySelector('#light-next').addEventListener('click', () => select(active + 1));
    dialog.addEventListener('keydown', event => {
      const direction = arrowDirection(event);
      if (!direction) return;
      event.preventDefault();
      select(active + direction);
    });
  }
}

function formatBytes(bytes) {
  const units = [[1e9, 'ГБ', 2], [1e6, 'МБ', 1], [1e3, 'кБ', 1]];
  for (const [scale, label, decimals] of units) {
    if (bytes >= scale) return (bytes / scale).toFixed(decimals).replace('.', ',') + ' ' + label;
  }
  return bytes + ' Б';
}

function initialQuality(gib) {
  // Optics10.inl uses dedicated VRAM truncated to whole MiB.
  const mib = Math.floor(gib * 1024);
  if (!(mib > 0) || mib >= 1024 * 1024) return 'Высокая';
  if (mib <= 6656) return 'Скорость';
  if (mib < 11264) return 'Высокая';
  return 'Ультра';
}

function storageTotals(zip, expanded, packs) {
  const download = zip + packs.reduce((sum, pack) => sum + pack.zip, 0);
  const installed = expanded + packs.reduce((sum, pack) => sum + pack.expanded, 0);
  return {download, installed, disk: download + installed};
}

function connectCalculator(root) {
  const zip = Number(root.dataset.zip);
  const expanded = Number(root.dataset.expanded);
  const packs = Array.from(root.querySelectorAll('[name="pack"]'));
  const download = root.querySelector('[data-download-size]');
  const disk = root.querySelector('[data-disk-size]');
  const installed = root.querySelector('[data-installed-size]');
  const vram = root.querySelector('#vram');
  const quality = root.querySelector('#quality-result');
  const chooser = root.querySelector('#kit-profile');
  const reason = root.querySelector('#kit-result');
  const links = Array.from(document.querySelectorAll('[data-pack-file]'));
  function update() {
    const selected = packs.filter(pack => pack.checked).map(pack => ({
      role: pack.dataset.role, zip: Number(pack.value), expanded: Number(pack.dataset.installed)
    }));
    const sizes = storageTotals(zip, expanded, selected);
    download.textContent = formatBytes(sizes.download);
    installed.textContent = formatBytes(sizes.installed);
    disk.textContent = formatBytes(sizes.disk);
    for (const link of links) {
      const chosen = selected.some(s => s.role === link.dataset.packFile);
      link.querySelector('[data-chosen]').hidden = !chosen;
      link.classList.toggle('chosen', chosen);
    }
    if (!vram.validity.valid) {
      quality.value = 'Укажите объём от 0 до 1023 ГиБ.';
    } else {
      quality.value = vram.value === '' ? '' : 'Начальный профиль «' + initialQuality(vram.valueAsNumber) + '»';
    }
    const option = chooser.selectedOptions[0];
    reason.hidden = !option?.dataset.maps;
    if (!reason.hidden) {
      reason.textContent = 'Карт с повышенным разрешением — ' + option.dataset.maps +
        ', из них в 8K — ' + option.dataset.high + '. Дополнительно к игре потребуется скачать ' +
        formatBytes(sizes.download - zip) + '.';
    }
  }
  function applyChoice() {
    const roles = chooser.selectedOptions[0]?.dataset.roles;
    if (roles !== undefined) {
      const pick = new Set(roles.split(' '));
      for (const pack of packs) pack.checked = pick.has(pack.dataset.role);
    }
    update();
  }
  if (Array.from(chooser.options).filter(option => option.dataset.maps).length === 12) {
    root.querySelector('[data-kit-picker]').hidden = false;
    const link = document.querySelector('[data-kit]');
    if (link) {
      link.hidden = false;
      link.addEventListener('click', event => {
        if (!plainActivation(event)) return;
        const links = Array.from(document.querySelectorAll('.cast-picks a'));
        const i = links.findIndex(a => a.getAttribute('aria-current') === 'true');
        if (i < 0) return;
        chooser.value = String(i).padStart(2, '0');
        applyChoice();
      });
    }
  }
  root.querySelectorAll('[data-calculator-controls]').forEach(control => { control.hidden = false; });
  chooser.addEventListener('change', applyChoice);
  root.addEventListener('input', event => {
    if (event.target === chooser) return;
    if (packs.includes(event.target)) chooser.value = 'custom';
    update();
  });
  // Browsers can restore form values on Back. Manual choices must win.
  window.addEventListener('pageshow', applyChoice);
  applyChoice();
}

function freightQuote(quote, market, {home, port, ward, convoy, legal, privilege}) {
  const part = rate => Math.floor(quote * rate / 100);
  const distance = home && legal ? 0 : part([35, 60, 90][market]);
  const perks = (home ? part(privilege ? 25 : 20) : 0) + (port ? part(15) : 0);
  const gross = quote + distance + perks;
  const fees = (ward ? Math.floor(gross / 20) : 0) +
    (convoy ? Math.floor(gross * [8, 12, 16][market] / 100) : 0);
  return {distance, perks, fees, net: gross - fees};
}

function connectFreight(root) {
  const market = root.querySelector('[name="market"]');
  const quote = root.querySelector('[name="quote"]');
  const toggles = Array.from(root.querySelectorAll('input[type="checkbox"]'));
  const outputs = ['distance', 'perks', 'fees', 'net'].map(key =>
    [key, root.querySelector('[data-freight-' + key + ']')]);
  const money = new Intl.NumberFormat('ru-RU');

  function update() {
    const home = root.querySelector('[name="home"]').checked;
    for (const toggle of toggles) {
      if (toggle.name !== 'legal' && toggle.name !== 'privilege') continue;
      toggle.disabled = !home;
      if (!home) toggle.checked = false;
    }
    const flags = Object.fromEntries(toggles.map(toggle => [toggle.name, toggle.checked]));
    const valid = quote.validity.valid && Number.isFinite(quote.valueAsNumber);
    const bill = valid ? freightQuote(quote.valueAsNumber, Number(market.value), flags) : null;
    for (const [key, field] of outputs) {
      field.textContent = bill ? (key === 'fees' && bill.fees ? '−' : '') + '$ ' + money.format(bill[key]) : '—';
    }
  }

  root.hidden = false;
  root.addEventListener('input', update);
  update();
}

function checkWorld(port, seasonal) {
  return new Promise(resolve => {
    let socket;
    let finished = false;
    const timeout = setTimeout(() => finish(null), 6500);

    function finish(data) {
      if (finished) return;
      finished = true;
      clearTimeout(timeout);
      socket?.close();
      resolve(data);
    }

    try {
      socket = new WebSocket('wss://5.222.122.96:' + port + '/atrium');
    } catch {
      finish(null);
      return;
    }
    socket.onopen = () => {
      try {
        socket.send(JSON.stringify({protocol: 3, pass: '', health: true}));
      } catch {
        finish(null);
      }
    };
    socket.onerror = socket.onclose = () => finish(null);
    socket.onmessage = event => {
      try {
        const data = JSON.parse(event.data);
        const valid = data?.mode === 'public' && data.protocol === 3 && data.version === 17 &&
          data.hz === 30 && data.capacity === 100 && data.seasonal === seasonal &&
          [data.players, data.patrol, data.solo].every(n => Number.isInteger(n) && n >= 0 && n <= 100);
        finish(valid ? data : null);
      } catch {
        finish(null);
      }
    };
  });
}

function connectWorlds() {
  const refresh = document.getElementById('refresh');
  const announcement = document.getElementById('world-result');
  const worlds = Array.from(document.querySelectorAll('.world[data-port]'));
  refresh.hidden = false;
  refresh.addEventListener('click', async () => {
    refresh.disabled = true;
    announcement.textContent = 'Проверяем связь с мирами.';
    const responses = await Promise.all(worlds.map(async world => {
      const status = world.querySelector('[data-status]');
      status.textContent = 'Проверяем связь…';
      status.classList.remove('online');
      const data = await checkWorld(world.dataset.port, world.dataset.seasonal === 'true');
      if (data) {
        status.textContent = 'На связи · Игроки ' + data.players + ' / ' + data.capacity +
          ' · Патруль ' + data.patrol + ' · Соло ' + data.solo;
        status.classList.add('online');
      } else {
        status.textContent = 'Нет ответа из браузера';
      }
      return data;
    }));
    announcement.textContent = 'Проверка завершена. Ответили ' + responses.filter(Boolean).length + ' из ' + worlds.length + ' миров.';
    refresh.disabled = false;
  });
}

function openLinkedDetails() {
  const id = location.hash.slice(1);
  // Keep the 17.6 release notes pointing at the matching interactive panels.
  if (['compare', 'atelier', 'district', 'transport'].includes(id)) {
    location.replace('velvet-17.6.html#' + id);
    return;
  }
  const target = document.getElementById(id);
  if (target instanceof HTMLDetailsElement) target.open = true;
}

if (typeof document !== 'undefined') {
  document.querySelectorAll('[data-carousel]').forEach(connectCarousel);
  document.querySelectorAll('[data-calculator]').forEach(connectCalculator);
  document.querySelectorAll('[data-freight]').forEach(connectFreight);
  connectWorlds();
  openLinkedDetails();
  window.addEventListener('hashchange', openLinkedDetails);
  const video = document.querySelector('#film video');
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) video.pause();
  });
}
