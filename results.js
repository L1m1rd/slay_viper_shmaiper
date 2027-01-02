(() => {
  'use strict';
  const root = document.getElementById('results');
  const content = document.getElementById('result-content');
  const picker = document.getElementById('result-category');
  const viewer = document.getElementById('result-viewer');
  const media = document.getElementById('viewer-content');
  const categories = window.NOMINATIONS;
  const points = [0, 6, 3, 1];
  const rounds = ['1/8 финала', '1/4 финала', 'Полуфинал', 'Финал'];
  const ru = (a,b) => a.localeCompare(b, 'ru');
  let report, pairs;

  function node(tag, cls, text) {
    const el = document.createElement(tag);
    if (cls) el.className = cls;
    if (text != null) el.textContent = text;
    return el;
  }
  function button(label, fn) {
    const el = node('button', 'result-link', label);
    el.type = 'button';
    el.onclick = fn;
    return el;
  }
  function units(n, forms) {
    const k = n % 10;
    return n + ' ' + forms[n % 100 >= 11 && n % 100 <= 14 ? 2 : k === 1 ? 0 : k >= 2 && k <= 4 ? 1 : 2];
  }
  const votes = n => units(n, ['голос','голоса','голосов']);
  function rank(rows) {
    const scores = new Map();
    for (const {choice, place} of rows) {
      if (!points[place]) continue;
      const score = scores.get(choice) || {name:choice, total:0, medals:[0,0,0,0]};
      score.medals[place]++;
      score.total += points[place];
      scores.set(choice, score);
    }
    return [...scores.values()].sort((a,b) => b.total - a.total ||
      b.medals[1] - a.medals[1] || b.medals[2] - a.medals[2] ||
      b.medals[3] - a.medals[3] || ru(a.name, b.name)).slice(0,3);
  }
  function asset(person) {
    const frame = node('div', 'result-asset');
    if (person.text) {
      frame.append(node('p', '', person.text));
    } else if (getParticipantVideo(person)) {
      const player = node('video');
      player.controls = player.playsInline = true;
      player.preload = 'metadata';
      player.setAttribute('aria-label', getParticipantName(person));
      if (person.photo) player.poster = person.photo;
      player.src = person.video + '#t=0.1';
      player.onerror = () => {
        const link = node('a', 'result-link', 'Открыть ролик ↗');
        link.href = person.video;
        frame.replaceChildren(link);
      };
      frame.append(player);
    } else if (person.photos?.length > 1) {
      // Only the site's own gallery template and local catalogue go into this markup.
      frame.innerHTML = SlayNomineeGallery.render(person);
    } else if (person.photo) {
      const img = node('img');
      img.src = person.photo;
      img.alt = getParticipantName(person);
      img.loading = 'lazy';
      if (/^images\/[^/]+\.png$/.test(person.photo)) frame.classList.add('result-portrait');
      frame.append(img);
    }
    return frame;
  }
  function showMedia(person) {
    document.getElementById('viewer-title').textContent = getParticipantName(person);
    media.replaceChildren(asset(person));
    viewer.showModal();
    media.querySelector('video')?.play().catch(() => {});
  }
  viewer.onclose = () => media.replaceChildren();
  viewer.onclick = e => { if (e.target === viewer) viewer.close(); };
  document.addEventListener('play', e => {
    if (e.target.tagName !== 'VIDEO') return;
    document.querySelectorAll('#results video, #result-viewer video').forEach(v => {
      if (v !== e.target) v.pause();
    });
  }, true);
  new MutationObserver(() => {
    if (root.closest('.hidden')) root.querySelectorAll('video').forEach(v => v.pause());
  }).observe(document.getElementById('page-home'), {attributeFilter:['class']});

  function card(person, place, score, detail) {
    const tile = node('div', 'result-tile place-' + place);
    const label = node('div', 'result-label');
    label.append(node('strong', '', place + ' место'), node('span', '', score));
    tile.append(label);
    if (person.text) {
      tile.append(button('Читать анекдот ↗', () => showMedia(person)));
    } else if (person.photo || person.video) tile.append(asset(person));
    tile.append(node('h4', '', getParticipantName(person)), node('small','',detail));
    return tile;
  }
  function table(title, columns, rows) {
    const list = node('table', 'result-table');
    list.append(node('caption', '', title));
    const head = list.createTHead().insertRow();
    for (const label of ['Кто голосовал', ...columns]) {
      const th = node('th','',label);
      th.scope = 'col';
      head.append(th);
    }
    const body = list.createTBody();
    for (const [voter, cells] of [...rows].sort(([a],[b]) => ru(a,b))) {
      const tr = body.insertRow();
      const th = node('th','',voter);
      th.scope = 'row';
      tr.append(th);
      columns.forEach((column, i) => {
        const td = tr.insertCell();
        td.dataset.label = column;
        const person = cells[i];
        if (!person) { td.textContent = '—'; return; }
        const name = getParticipantName(person);
        if (person.video || person.text || person.photo) {
          td.append(button((person.video ? '▶ ' : '') + name, () => showMedia(person)));
        } else td.textContent = name;
      });
    }
    return list;
  }
  function standard(section, nom) {
    const rows = report.votes.filter(v => v.category === nom.id);
    const people = new Map(nom.participants.map(p => [getParticipantName(p), p]));
    const find = name => people.get(name) || {name};
    const top = node('div', 'result-podium');
    const ballots = new Map();
    for (const {voter,choice,place} of rows) {
      if (!ballots.has(voter)) ballots.set(voter, []);
      ballots.get(voter)[place-1] = find(choice);
    }
    rank(rows).forEach(({name,total,medals},i) => {
      top.append(card(find(name), i+1, units(total,['балл','балла','баллов']),
        'Золото ' + medals[1] + '  ·  Серебро ' + medals[2] + '  ·  Бронза ' + medals[3]));
    });
    section.append(top);
    if (nom.participants.length < 3) section.append(node('p','result-note','В этой номинации два участника.'));
    section.append(table('Кто за кого голосовал', ['1 место','2 место','3 место'].slice(0,nom.participants.length), ballots));
  }
  function playoff(section) {
    const matches = report.matches;
    const final = matches.find(m => m.round === 3);
    const loser = m => m.entrants.find(id => id !== m.winner);
    const top = node('div','result-podium result-pairs');
    function add(match, id, place) {
      top.append(card(pairs.get(id), place, votes(match.counts[id]), rounds[match.round]));
    }
    add(final, final.winner, 1);
    add(final, loser(final), 2);
    for (const semi of matches.filter(m => m.round === 2)) add(semi, loser(semi), 3);
    section.append(top, node('p','result-note','Матча за третье место не было. Бронзу делят обе пары, уступившие в полуфинале.'));
    for (let round=3; round>=0; round--) {
      const group = node('details', 'result-round');
      group.open = round === 3;
      group.append(node('summary','', rounds[round] + ' · Кто за кого голосовал'));
      for (const m of matches.filter(match => match.round === round)) {
        const title = m.entrants.map(id => pairs.get(id).name + ' — ' + votes(m.counts[id])).join(' / ');
        group.append(table(title,['Выбор пары'],Object.entries(m.ballots).map(([v,id]) => [v,[pairs.get(id)]])));
      }
      section.append(group);
    }
  }
  function render() {
    if (!report) return;
    const fragment = document.createDocumentFragment();
    categories.forEach((nom, i) => {
      if (picker.value !== 'all' && nom.id !== picker.value) return;
      const section = node('article','result-block');
      const title = node('div','result-title');
      const icon = node('img');
      icon.src = 'images/nominations/' + nom.id + '.svg?v=20261016-rays';
      icon.alt = '';
      title.append(icon,node('h3','',nominationTitle(nom)),node('span','',String(i+1).padStart(2,'0') + ' / ' + categories.length));
      section.append(title);
      if (nom.id === 'couple') playoff(section);
      else {
        section.append(node('p','result-note','Золото — 6 баллов, серебро — 3, бронза — 1. При равенстве баллов сравниваем медали в том же порядке.'));
        standard(section,nom);
      }
      fragment.append(section);
    });
    content.replaceChildren(fragment);
  }
  async function load() {
    content.replaceChildren(node('p','','Загружаем итоги…'));
    try {
      await window.SLAY_BACKEND_READY;
      const json = async path => {
        const response = await fetch(path);
        if (!response.ok) throw Error(path);
        return response.json();
      };
      const [res, info, photos] = await Promise.all([
        window.supabaseClient.from('slay_results_2026').select('report').eq('season',2026).single(),
        json('qualification-results.json?v=20261210-quarter'), json('playoff-photos.json?v=20261108')
      ]);
      if (res.error) throw res.error;
      pairs = new Map(info.ranked.map(p => [p.id, {name:p.name, photo:photos[p.id]}]));
      report = res.data.report;
      render();
    } catch (error) {
      console.error('Ошибка загрузки итогов', error);
      content.replaceChildren(node('p','','Не удалось загрузить итоги.'),button('Повторить', () => {
        if (!window.supabaseClient) window.retrySlayBackend();
        load();
      }));
    }
  }
  for (const nom of categories) picker.add(new Option(nominationTitle(nom), nom.id));
  picker.add(new Option('Все номинации', 'all'));
  async function open(id) {
    if (document.getElementById('page-home').classList.contains('hidden')) await window.showPage('home');
    if (id && (id === 'all' || categories.some(n => n.id === id))) {
      picker.value = id;
      render();
    }
    history.replaceState(null,'','#results-' + picker.value);
    root.scrollIntoView({block:'start'});
  }
  picker.onchange = () => open(picker.value);
  const step = d => open(categories[(picker.selectedIndex + d + categories.length) % categories.length].id);
  document.getElementById('result-prev').onclick = () => step(-1);
  document.getElementById('result-next').onclick = () => step(1);
  window.SlayResults = {open};
  if (/^#results(-|$)/.test(location.hash)) open(location.hash.slice(9));
  load();
})();
