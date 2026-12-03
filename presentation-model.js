(function (root) {
  'use strict';
  const nameOf = p => typeof p === 'string' ? p : p.name || p.title;
  const titleOf = n => n.title.replace(/^[^\p{L}\p{N}]+/u, '').trim();
  const daniilName = 'Даниил Постоев';
  const daniilDefault = 'audio/winner-music/daniil-default.m4a';
  const daniilVictoryTracks = new Map([
    ['bodybuilder', 'daniil-bodybuilder-fatness.m4a'],
    ['fatness', 'daniil-bodybuilder-fatness.m4a'],
    ['meme', 'daniil-meme.m4a'],
    ['situation', 'daniil-situation.m4a'],
    ['slayking', 'daniil-slayking.m4a']
  ]);
  const daniilEntries = new Map([
    ['situation', new Set([
      'Проект Z на ДР шурика',
      'человек чекушка',
      'Данил уснул в клубнике',
      'Данил оставил граффити на Мариинской гимназии',
      'У Шурика спиздили лавочку',
      'Данил подстригся как Whole Lotta Swag',
      'Рождение lil gin',
      'Данил выложил яйца на стол сестры'
    ])],
    ['tiktok', new Set(['сююююююю'])],
    ['couple', new Set(['Данил и Маринка', 'Данил и Женя Данилина'])]
  ]);
  const winnerTracks = new Map([
    ['Андрей Владыко', 'audio/winner-music/andrey.m4a'],
    ['Семён Ефремов', 'audio/winner-music/semen.m4a'],
    ['Александр Пеняев', 'audio/winner-music/penyaev.m4a'],
    ['Арсений Юсупов', 'audio/winner-music/arseniy.m4a'],
    ['Александр Шамбасов', 'audio/winner-music/shambasov.m4a'],
    ['Шурик', 'audio/winner-music/shurik.m4a']
  ]);
  function winnerMusicFor(person, nominationId) {
    if (!person || person.hidden) return null;
    if (person.identity === daniilName || daniilEntries.get(nominationId)?.has(person.identity)) {
      const track = daniilVictoryTracks.get(nominationId);
      return track ? 'audio/winner-music/' + track : daniilDefault;
    }
    return winnerTracks.get(person.identity) || null;
  }
  function snapshot(nomination, rows, reveal = true) {
    const scores = new Map((rows || []).map(row => [row.name, row]));
    const medals = nomination.votingType !== 'multi-vote';
    const sameRank = (a, b) => a.total === b.total && (!medals || [1, 2, 3].every(place => a[place] === b[place]));
    const seen = new Set();
    const ranked = nomination.participants.filter(p => {
      const name = nameOf(p); if (seen.has(name)) return false;
      seen.add(name); return true;
    }).map(p => ({ name: nameOf(p), photo: p.photo || null,
      video: ['tiktok', 'situation'].includes(nomination.id) && typeof p.video === 'string' && p.video.startsWith('videos/' + nomination.id + '/') && !p.video.includes('..') && !p.video.includes('\\') && p.video.endsWith('.mp4') ? p.video : null,
      1: Number(scores.get(nameOf(p))?.[1]) || 0,
      2: Number(scores.get(nameOf(p))?.[2]) || 0,
      3: Number(scores.get(nameOf(p))?.[3]) || 0,
      total: Math.max(0, Number(scores.get(nameOf(p))?.total) || 0) }))
      .sort((a, b) => b.total - a.total || (medals ? b[1] - a[1] || b[2] - a[2] || b[3] - a[3] : 0) || a.name.localeCompare(b.name, 'ru'));
    const hasVotes = ranked.some(p => p.total > 0);
    const people = ranked.map((p, i) => ({ ...p, rank: reveal && p.total === 0 ? null : i + 1,
      tied: ranked.some((q, j) => i !== j && sameRank(q, p)),
      name: reveal ? p.name : 'Участник ' + (i + 1), photo: reveal ? p.photo : null, video: reveal ? p.video : null,
      identity: reveal ? p.name : null, hidden: !reveal }));
    const hasRanking = !reveal || hasVotes;
    return { title: titleOf(nomination), hasVotes, hasRanking, ranked: people,
      nonPrize: hasRanking ? people.filter(p => p.rank === null || p.rank > 3).reverse() : people,
      podium: hasRanking ? people.filter(p => p.rank !== null && p.rank <= 3) : [],
      hasTies: reveal && hasVotes && people.some(p => p.total > 0 && p.tied),
      unit: nomination.votingType === 'multi-vote' ? 'голосов' : 'баллов' };
  }
  function audioMap(manifest, nominations) {
    const files = new Map((manifest.files || []).filter(f => f.format === 'MP3').map(f => [f.id, f.path]));
    const url = id => {
      const path = files.get(id);
      return typeof path === 'string' && path.startsWith('MP3/') && !path.includes('..') && !path.includes('\\')
        ? 'audio/slay-2026/' + path.split('/').map(encodeURIComponent).join('/') : null;
    };
    return new Map(nominations.map(n => {
      const category = (manifest.categories || []).find(c => c.id === n.id);
      const leadId = [...files.keys()].find(id => /^\d+_/.test(id) && id.slice(id.indexOf('_') + 1) === n.id);
      return [n.id, { lead: url(leadId),
        names: new Map((category?.nominees || []).map(p => [p.text, url('n_' + p.utterance_id)])) }];
    }));
  }
  const api = { snapshot, audioMap, nameOf, titleOf, winnerMusicFor };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.SlayPresentationModel = api;
})(typeof window !== 'undefined' ? window : globalThis);
