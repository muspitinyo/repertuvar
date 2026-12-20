'use strict';
const APP_VERSION = '0.9.8';
const STORE_KEY = 'repertuvar.data.v1';
const T = Theory;

/* ---------- Veri ---------- */
const defaults = () => ({
  songs: [],
  nights: [],            // {id, date: 'YYYY-MM-DD', songIds: [], archived: bool}
  prefs: { theme: 'light', fontSize: 21, delay: 5, keepAwake: true },
});
let data = load();

function load() {
  try {
    const raw = localStorage.getItem(STORE_KEY);
    if (!raw) return defaults();
    const d = JSON.parse(raw);
    const base = defaults();
    const prefs = { ...base.prefs, ...(d.prefs || {}) };
    if ('dark' in prefs) { if (!d.prefs.theme) prefs.theme = prefs.dark ? 'dark' : 'light'; delete prefs.dark; }
    return { ...base, ...d, prefs };
  } catch (e) { return defaults(); }
}
function save() {
  try { localStorage.setItem(STORE_KEY, JSON.stringify(data)); }
  catch (e) { alert('Kaydedilemedi: depolama dolu olabilir.'); }
}
if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});

const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const songById = (id) => data.songs.find((s) => s.id === id);
const currentNight = () => data.nights.find((n) => n.id === ui.nightId && !n.archived) || null; // açık olan gece
const todayNight = () => data.nights.find((n) => !n.archived && n.date === todayISO()) || null;
const nightTitle = (n) => (n.name && n.name.trim()) || (n.date === todayISO() && !n.archived ? 'Bu gece' : fmtDate(n.date, { day: 'numeric', month: 'long', weekday: 'long' }));
const todayISO = () => { const d = new Date(); d.setMinutes(d.getMinutes() - d.getTimezoneOffset()); return d.toISOString().slice(0, 10); };

function usageCounts() {
  const m = new Map();
  for (const n of data.nights) if (n.archived) for (const id of new Set(playedIds(n))) m.set(id, (m.get(id) || 0) + 1);
  return m;
}
function songSettings(s) {
  const st = s.settings || (s.settings = {});
  if (!T.parseKey(st.key)) st.key = s.key;
  if (typeof st.capo !== 'number') st.capo = T.defaultCapo(st.key);
  if (!T.capoOptions(st.key).some((o) => o.capo === st.capo)) st.capo = T.defaultCapo(st.key);
  if (typeof st.speed !== 'number') st.speed = 1;
  return st;
}

/* ---------- Yeliz ---------- */
const userName = () => 'Yeliz';
const withName = (txt, sep = ' ') => (userName() ? txt + sep + userName() : txt);
function greeting() {
  const h = new Date().getHours();
  const g = h < 5 ? 'İyi geceler' : h < 12 ? 'Günaydın' : h < 18 ? 'İyi günler' : 'İyi akşamlar';
  return withName(g);
}
const CHEERS = [
  ['Harikaydın', 'Kulaklarımızın pası silindi.'],
  ['Yine döktürdün', 'Salonda kuru göz kalmadı.'],
  ['Bravo', 'Teller de sesin de bu gece bambaşkaydı.'],
  ['Ellerine sağlık', 'Akorlar yerine oturdu, gece harikaydı.'],
  ['Muhteşemdin', 'Bu geceyi herkes uzun süre anlatacak.'],
  ['Sahne senindi', 'Her şarkıda daha da iyiydin.'],
  ['Sesine sağlık', 'Dinleyenlerin içi ısındı, gecemiz güzelleşti.'],
  ['Ne geceydi ama', 'Gitarın da sen de bu gece çok güzel konuştunuz.'],
];
function pickCheer() {
  const recent = data.cheerRecent || [];
  const pool = CHEERS.map((_, i) => i).filter((i) => !recent.includes(i));
  const i = pool[Math.floor(Math.random() * pool.length)];
  data.cheerRecent = [...recent, i].slice(-2); // son 2 gecenin mesajı tekrar çıkmaz
  return CHEERS[i];
}
// Bir gecede çalınan şarkılar: işaret varsa işaretliler, yoksa listenin tamamı
const playedIds = (n) => (n.played && n.played.length ? n.played : n.songIds).filter((id) => songById(id));

/* ---------- Yardımcılar ---------- */
const $ = (sel, root = document) => root.querySelector(sel);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fmtDur = (sec) => { if (!sec) return '—'; const m = Math.floor(sec / 60), s = Math.round(sec % 60); return m + ':' + String(s).padStart(2, '0'); };
function parseDur(str) {
  str = String(str || '').trim();
  if (!str) return 0;
  const m = /^(\d{1,2})[:.,](\d{1,2})$/.exec(str);
  if (m) return +m[1] * 60 + +m[2];
  if (/^\d+$/.test(str)) { const n = +str; return n < 15 ? n * 60 : n; }
  return NaN;
}
const fmtDate = (iso, opts = { day: 'numeric', month: 'long', year: 'numeric', weekday: 'long' }) =>
  new Intl.DateTimeFormat('tr-TR', opts).format(new Date(iso + 'T12:00:00'));
const collator = new Intl.Collator('tr', { sensitivity: 'base' });
const sortSongs = (arr) => arr.slice().sort((a, b) => collator.compare(a.title, b.title) || collator.compare(a.artist, b.artist));
const norm = (s) => (s || '').toLocaleLowerCase('tr').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/ı/g, 'i');
const fmtKeyHTML = (k) => esc(k).replace(/#/g, '<span class="acc">♯</span>').replace(/(?<=[A-G])b/g, '<span class="acc">♭</span>');

const ICON = {
  play: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5.5v13l10.5-6.5z" fill="currentColor"/></svg>',
  pause: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 5h3.5v14H7zM13.5 5H17v14h-3.5z" fill="currentColor"/></svg>',
  back: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  next: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5l7 7-7 7" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  grip: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 8h14M5 12h14M5 16h14" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>',
  x: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 7l10 10M17 7L7 17" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>',
  check: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  plus: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 6v12M6 12h12" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>',
};

/* ---------- Ekran açık tutma ---------- */
const Wake = {
  lock: null, video: null, mode: '',
  async enable() {
    if (!data.prefs.keepAwake || document.visibilityState !== 'visible') return;
    if (this.lock) return;
    if ('wakeLock' in navigator) {
      try {
        this.lock = await navigator.wakeLock.request('screen');
        this.mode = 'wakelock';
        this.lock.addEventListener('release', () => { this.lock = null; });
        return;
      } catch (e) { /* video yöntemine geç */ }
    }
    if (!this.video) {
      const v = document.createElement('video');
      v.setAttribute('playsinline', ''); v.setAttribute('muted', ''); v.muted = true; v.loop = true;
      v.src = 'nosleep.mp4'; v.className = 'nosleep';
      document.body.appendChild(v); this.video = v;
    }
    this.video.play().then(() => { this.mode = 'video'; }).catch(() => {});
  },
  disable() {
    if (this.lock) { this.lock.release().catch(() => {}); this.lock = null; }
    if (this.video) this.video.pause();
    this.mode = '';
  },
};
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') Wake.enable(); });
document.addEventListener('pointerdown', () => { if (data.prefs.keepAwake && !Wake.lock && !(Wake.video && !Wake.video.paused)) Wake.enable(); }, true);

/* ---------- Durum / yönlendirme ---------- */
const ui = {
  view: 'library', songId: null, from: 'library', query: '', pickerOpen: false, pickerQuery: '',
  keyPanel: false, openNight: null, editId: null, nightId: null,
};

const darkMQ = window.matchMedia('(prefers-color-scheme: dark)');
const isDark = () => data.prefs.theme === 'dark' || (data.prefs.theme === 'system' && darkMQ.matches);
darkMQ.addEventListener && darkMQ.addEventListener('change', () => applyTheme());
function applyTheme() {
  const dark = isDark();
  document.documentElement.classList.toggle('dark', dark);
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.content = dark ? '#1c1819' : '#f6f2ee';
}

function go(view, extra = {}) {
  Scroller.stop(); closeChord();
  Object.assign(ui, { view }, extra);
  render();
  const v = $('#view'); if (v) v.scrollTop = 0;
}

function render() {
  applyTheme();
  const fromTab = ui.from === 'night' ? 'nights' : ui.from;
  const tabFor = { library: 'library', song: fromTab, edit: ui.from === 'library' ? 'library' : fromTab, night: 'nights', nights: 'nights', history: 'history', settings: 'settings' }[ui.view];
  document.querySelectorAll('#tabs button').forEach((b) => b.classList.toggle('on', b.dataset.tab === tabFor));
  document.body.dataset.view = ui.view;
  const v = $('#view');
  v.innerHTML = ({ library: viewLibrary, song: viewSong, edit: viewEdit, night: viewNight, nights: viewNights, history: viewHistory, settings: viewSettings }[ui.view])();
  if (ui.view === 'night') bindDrag();
  if (ui.view === 'song') bindSong();
  /* sayfa değişince kısa giriş animasyonu (aynı sayfada yeniden çizimde yok) */
  if (lastView !== ui.view) {
    const page = v.firstElementChild;
    if (page && lastView !== null) {
      page.classList.add('enter');
      page.addEventListener('animationend', () => page.classList.remove('enter'), { once: true });
    }
    lastView = ui.view;
  }
}
let lastView = null;

/* ---------- Şarkılar ---------- */
function viewLibrary() {
  const counts = usageCounts();
  const q = norm(ui.query);
  const list = sortSongs(data.songs).filter((s) => !q || norm(s.title + ' ' + s.artist).includes(q));
  const night = todayNight();
  const inNight = new Set(night ? night.songIds : []);
  const suggested = q ? [] : data.songs.filter((s) => counts.get(s.id))
    .sort((a, b) => counts.get(b.id) - counts.get(a.id) || collator.compare(a.title, b.title)).slice(0, 6);
  const rowHTML = (s) => `
    <li class="row song-row" data-act="open" data-id="${s.id}">
      <div class="cell-main"><div class="title">${esc(s.title)}</div><div class="sub">${esc(s.artist || '—')}</div></div>
      <div class="cell key">${fmtKeyHTML(s.key)}</div>
      <div class="cell dur">${fmtDur(s.duration)}</div>
      <div class="cell use">${counts.get(s.id) ? counts.get(s.id) + ' gece' : ''}</div>
      <div class="cell mark">${inNight.has(s.id) ? '<span class="tag">Bu gece</span>' : ''}</div>
    </li>`;
  const showSug = !!data.prefs.showSuggested;
  const byArtist = data.prefs.libView === 'artist';
  let main;
  if (byArtist) {
    const groups = new Map();
    for (const s of list) { const a = (s.artist || '').trim() || 'Sanatçısı yok'; if (!groups.has(a)) groups.set(a, []); groups.get(a).push(s); }
    main = [...groups.keys()].sort((a, b) => (a === 'Sanatçısı yok') - (b === 'Sanatçısı yok') || collator.compare(a, b))
      .map((a) => `<li class="sec-row artist-row"><h2 class="sec">${esc(a)} <span class="muted">${groups.get(a).length} şarkı</span></h2></li>${groups.get(a).map(rowHTML).join('')}`).join('');
  } else {
    main = (suggested.length ? '<li class="sec-row"><h2 class="sec sec-split">Bütün şarkılar <span class="muted">A’dan Z’ye</span></h2></li>' : '') + list.map(rowHTML).join('');
  }
  const rows = (suggested.length ? `<li class="sug-group${showSug ? ' open' : ''}"><div class="sec-row"><button class="sec sec-toggle${showSug ? ' open' : ''}" data-act="toggle-suggested" aria-expanded="${showSug}"><span class="chev">${ICON.next}</span>Önerilen <span class="muted">en sık çalınanlar · ${suggested.length}</span></button></div>${showSug ? `<ul class="list sug-list">${suggested.map(rowHTML).join('')}</ul>` : ''}</li>` : '')
    + main;
  return `
  <section class="page">
    <div class="page-head">
      <div><div class="hello">${esc(greeting())}</div><h1>Şarkılar</h1><div class="meta">${data.songs.length} şarkı${data.songs.length ? ' · bu gece ne çalıyoruz?' : ''}</div></div>
      <button class="btn primary" data-act="new">${ICON.plus}<span>Şarkı ekle</span></button>
    </div>
    <div class="toolbar">
      <input class="search" type="search" placeholder="Şarkı veya sanatçı ara" value="${esc(ui.query)}" data-input="query" autocomplete="off" autocorrect="off">
      <div class="seg choice">${[['az', 'A–Z'], ['artist', 'Sanatçıya göre']].map(([k, l]) => `<button class="${(data.prefs.libView || 'az') === k ? 'on' : ''}" data-act="lib-view" data-k="${k}">${l}</button>`).join('')}</div>
    </div>
    ${data.songs.length ? `
    <div class="list-head song-cols"><div>Şarkı</div><div>Ton</div><div>Süre</div><div>Kullanım</div><div></div></div>
    <ul class="list" id="results">${rows || '<li class="empty-note">Aramaya uyan şarkı yok.</li>'}</ul>` : `
    <div class="empty">
      <p>Repertuvarın henüz boş, Yeliz. İlk şarkıyı birlikte ekleyelim.</p>
      <p class="muted">Bir akor sitesinden şarkıyı kopyalayıp “Şarkı ekle” ile yapıştırabilirsin. Akorlar sözün üstündeki satırda kalır.</p>
    </div>`}
  </section>`;
}

/* ---------- Şarkı düzenleme ---------- */
function viewEdit() {
  const s = ui.editId ? songById(ui.editId) : null;
  const keys = T.allKeys();
  const opt = (k) => `<option value="${k}" ${s && s.key === k ? 'selected' : ''}>${k.replace('#', '♯').replace(/(?<=[A-G])b/, '♭')}</option>`;
  return `
  <section class="page">
    <div class="page-head">
      <div><button class="link" data-act="edit-cancel">${ICON.back}<span>Vazgeç</span></button><h1>${s ? 'Şarkıyı düzenle' : 'Yeni şarkı'}</h1></div>
      <div class="actions">
        ${s ? '<button class="btn quiet danger" data-act="delete">Sil</button>' : ''}
        <button class="btn primary" data-act="save">Kaydet</button>
      </div>
    </div>
    <form class="form" id="songform" autocomplete="off" onsubmit="return false">
      <div class="fields">
        <label class="f f-title"><span>Şarkı adı</span><input name="title" value="${esc(s?.title)}" required></label>
        <label class="f f-artist"><span>Sanatçı</span><input name="artist" value="${esc(s?.artist)}"></label>
        <label class="f f-key"><span>Orijinal ton</span>
          <select name="key"><option value="">Akorlardan bul</option>
            <optgroup label="Majör">${keys.slice(0, 12).map(opt).join('')}</optgroup>
            <optgroup label="Minör">${keys.slice(12).map(opt).join('')}</optgroup>
          </select></label>
        <label class="f f-dur"><span>Süre (dk:sn)</span><input name="duration" inputmode="numeric" placeholder="3:45" value="${s?.duration ? fmtDur(s.duration) : ''}"></label>
        <label class="f f-bpm"><span>Tempo (BPM)</span><input name="bpm" inputmode="numeric" placeholder="90" value="${s?.bpm || ''}"></label>
      </div>
      <label class="f f-note"><span>Not</span><input name="note" maxlength="140" placeholder="Örneğin: girişte 2 tur, son nakaratı tekrarla" value="${esc(s?.note)}"></label>
      <label class="f f-lyrics"><span>Sözler ve akorlar</span>
        <textarea name="lyrics" spellcheck="false" autocapitalize="off" autocorrect="off" placeholder="Am          G&#10;Sözün üstündeki satıra akorları yaz&#10;F             E&#10;ya da akor sitesinden olduğu gibi yapıştır">${esc(s?.lyrics)}</textarea></label>
      <p class="hint">Akorları sözün üstündeki satırda, sitede göründüğü hizada bırak. [Nakarat] veya “Giriş:” gibi satırlar bölüm başlığı olarak görünür.</p>
    </form>
  </section>`;
}

function saveSong() {
  const f = $('#songform');
  const fd = Object.fromEntries(new FormData(f).entries());
  const title = fd.title.trim();
  if (!title) { alert('Şarkı adı gerekli.'); return; }
  const duration = parseDur(fd.duration);
  if (Number.isNaN(duration)) { alert('Süreyi 3:45 biçiminde yaz.'); return; }
  const bpmRaw = String(fd.bpm || '').trim();
  const bpm = bpmRaw ? parseInt(bpmRaw, 10) : 0;
  if (bpmRaw && !(bpm >= 30 && bpm <= 300)) { alert('Tempoyu 30 ile 300 arasında bir sayı olarak yaz.'); return; }
  let key = fd.key || T.guessKey(fd.lyrics);
  if (!key) { alert('Orijinal tonu seç (akorlardan bulunamadı).'); return; }
  let s = ui.editId ? songById(ui.editId) : null;
  if (!s) { s = { id: uid(), created: Date.now() }; data.songs.push(s); }
  if (s.key && s.key !== key) s.settings = null; // ton değişti: ayarları sıfırla
  Object.assign(s, { title, artist: fd.artist.trim(), key, duration, bpm, note: (fd.note || '').trim(), lyrics: fd.lyrics, updated: Date.now() });
  songSettings(s);
  save();
  go('song', { songId: s.id, from: ui.from === 'song' ? 'library' : ui.from });
}

/* ---------- Şarkı görünümü ---------- */
function chordMapper(s) {
  const st = songSettings(s);
  const orig = T.parseKey(s.key), target = T.parseKey(st.key);
  const shapeRoot = T.mod(target.root - st.capo);
  const shift = T.mod(target.root - orig.root - st.capo);
  const flats = T.usesFlats(shapeRoot, target.minor);
  if (shift === 0) return (c) => c;
  return (c) => T.transposeChord(c, shift, flats);
}
function prettyChord(c) {
  return esc(c).replace(/(?<=^|\/|\()([A-G])#/g, '$1<span class="acc">♯</span>').replace(/(?<=^|\/|\()([A-G])b/g, '$1<span class="acc">♭</span>');
}

function renderSheet(s) {
  const map = chordMapper(s);
  const chordHTML = (t) => {
    if (!t.chord) return `<i class="d">${esc(t.text)}</i>`;
    const c = map(t.text);
    return `<b class="c" data-act="chord" data-chord="${esc(c)}">${prettyChord(c)}</b>`;
  };
  const blocks = T.parseSheet(s.lyrics);
  if (!blocks.length) return '<p class="muted">Bu şarkıya henüz söz eklenmemiş.</p>';
  return blocks.map((b) => {
    if (b.type === 'empty') return '<div class="gap"></div>';
    if (b.type === 'label') return `<div class="label">${esc(b.text)}</div>`;
    if (b.type === 'lyric') return `<div class="ly">${esc(b.text)}</div>`;
    if (b.type === 'chords') {
      let col = 0, html = '';
      for (const t of b.tokens) {
        const gap = Math.max(col ? 1 : 0, t.pos - col);
        html += ' '.repeat(gap) + chordHTML(t);
        col += gap + (t.chord ? map(t.text).length : t.text.length);
      }
      return `<div class="crow">${html}</div>`;
    }
    // akor + söz çifti: sözü akor konumlarından böl
    const L = b.lyric, toks = b.tokens;
    const segs = [];
    if (toks[0].pos > 0) segs.push({ tok: null, text: L.slice(0, toks[0].pos) });
    toks.forEach((t, i) => segs.push({ tok: t, text: L.slice(t.pos, i + 1 < toks.length ? toks[i + 1].pos : undefined) }));
    let html = '';
    for (const sg of segs) {
      const pieces = sg.text.match(/\S+\s*|\s+/g) || [''];
      pieces.forEach((p, i) => {
        const c = i === 0 && sg.tok ? chordHTML(sg.tok) : '';
        html += `<span class="w${c ? ' has' : ''}"><span class="cc">${c || '&nbsp;'}</span><span class="t">${p ? esc(p) : '&nbsp;'}</span></span>`;
      });
    }
    return `<div class="pair">${html}</div>`;
  }).join('');
}

function nightContext() {
  if (ui.from !== 'night' && ui.from !== 'history') return null;
  const n = ui.from === 'night' ? currentNight() : data.nights.find((x) => x.id === ui.openNight);
  if (!n) return null;
  const ids = n.songIds.filter((id) => songById(id));
  const i = ids.indexOf(ui.songId);
  if (i < 0) return null;
  return { ids, i, prev: ids[i - 1] && songById(ids[i - 1]), next: ids[i + 1] && songById(ids[i + 1]) };
}

function viewSong() {
  const s = songById(ui.songId);
  if (!s) { ui.view = 'library'; return viewLibrary(); }
  const st = songSettings(s);
  const target = T.parseKey(st.key);
  const orig = T.parseKey(s.key);
  const allOpts = T.capoOptions(st.key);
  const opts = [...allOpts.filter((o) => o.easy), ...allOpts.filter((o) => !o.easy)]; // kolaylar başta
  const cur = opts.find((o) => o.capo === st.capo) || opts[0];
  const ctx = nightContext();
  const backLabel = { library: 'Şarkılar', night: 'Bu gece', history: 'Geçmiş' }[ui.from] || 'Şarkılar';
  const keyBtns = Array.from({ length: 12 }, (_, r) => {
    const k = T.keyName(r, target.minor);
    const easy = T.isEasy(r, target.minor);
    const notes = [r === orig.root ? 'orijinal' : '', easy ? 'kolay' : ''].filter(Boolean).join(' · ');
    return `<button class="keyb${k === st.key ? ' on' : ''}${easy ? ' easy' : ''}" data-act="set-key" data-key="${k}">
      <span class="kn">${fmtKeyHTML(k)}</span><span class="kt">${notes || '&nbsp;'}</span></button>`;
  }).join('');
  const shiftSemis = T.mod(target.root - orig.root);
  const shiftLabel = shiftSemis === 0 ? 'orijinal ton' : (shiftSemis <= 6 ? `+${shiftSemis}` : `−${12 - shiftSemis}`) + ' yarım ses';
  return `
  <section class="songview">
    <div class="song-head">
      <button class="link" data-act="back">${ICON.back}<span>${backLabel}</span></button>
      <div class="song-title">
        <h1>${esc(s.title)}</h1>
        <div class="meta">${esc(s.artist || '')}${s.artist ? ' · ' : ''}Orijinal ${fmtKeyHTML(s.key)} · ${fmtDur(s.duration)}${s.bpm ? ' · ' + s.bpm + ' BPM' : ''}</div>
      </div>
      <div class="head-actions">
        ${ctx ? `<div class="nextnav">
          <button class="btn icon" data-act="goto" data-id="${ctx.prev ? ctx.prev.id : ''}" ${ctx.prev ? '' : 'disabled'} aria-label="Önceki şarkı">${ICON.back}</button>
          <span class="pos">${ctx.i + 1} / ${ctx.ids.length}</span>
          ${ctx.next ? `<button class="btn next" data-act="goto" data-id="${ctx.next.id}"><span class="nl">Sıradaki</span><span class="nt">${esc(ctx.next.title)}</span>${ICON.next}</button>` : '<span class="btn next disabled"><span class="nl">Son şarkı</span></span>'}
        </div>` : ''}
        <button class="btn quiet" data-act="edit">Düzenle</button>
      </div>
    </div>
    <div class="controls">
      <div class="ctl ctl-key">
        <span class="ctl-label">Ton</span>
        <button class="btn sel${ui.keyPanel ? ' open' : ''}" data-act="key-panel"><b>${fmtKeyHTML(st.key)}</b><span class="small">${shiftLabel}</span></button>
      </div>
      <div class="ctl ctl-capo">
        <span class="ctl-label">Kapo</span>
        <div class="chips">${opts.map((o) => `<button class="chip${o.capo === cur.capo ? ' on' : ''}${o.easy ? ' easy' : ''}" data-act="set-capo" data-capo="${o.capo}">${o.capo ? 'Kapo ' + o.capo : 'Kapo yok'}<span class="small">${fmtKeyHTML(o.shape)} şekli${o.easy ? ' · kolay' : ''}</span></button>`).join('')}</div>
      </div>
      <div class="ctl ctl-size">
        <span class="ctl-label">Yazı</span>
        <div class="seg"><button data-act="font" data-d="-1" aria-label="Küçült">A−</button><span class="val">${data.prefs.fontSize}</span><button data-act="font" data-d="1" aria-label="Büyüt">A+</button></div>
      </div>
      <div class="ctl ctl-scroll">
        <span class="ctl-label">Kaydırma</span>
        <div class="seg">
          <button class="playbtn" data-act="scroll" id="playbtn">${ICON.play}<span>Başlat</span></button>
          <button data-act="speed" data-d="-1" aria-label="Yavaşlat">−</button><span class="val" id="speedval">%${Math.round(st.speed * 100)}</span><button data-act="speed" data-d="1" aria-label="Hızlandır">+</button>
        </div>
      </div>
    </div>
    ${ui.keyPanel ? `<div class="keypanel"><div class="keygrid">${keyBtns}</div><p class="hint">“kolay”: kaposuz, açık akorlarla çalınır. Ton seçince en uygun kapo kendiliğinden gelir; altından başka kapoyu seçebilirsin.</p></div>` : ''}
    <div class="capo-line">${cur.capo ? `Kapo <b>${cur.capo}</b>. perdeye, <b>${fmtKeyHTML(cur.shape)}</b> tonundaki şekillerle çal. Duyulan ton ${fmtKeyHTML(st.key)}.` : `Kaposuz, ${fmtKeyHTML(st.key)} tonundaki akorlarla çal.`}</div>
    <div class="sheet-scroll" id="sheet">
      ${s.note ? `<div class="song-note"><span>Not</span>${esc(s.note)}</div>` : ''}
      <div class="sheet" style="--fs:${data.prefs.fontSize}px">${renderSheet(s)}</div>
      ${ctx ? `<div class="sheet-end">
        ${ctx.prev ? `<button class="link" data-act="goto" data-id="${ctx.prev.id}">${ICON.back}<span>${esc(ctx.prev.title)}</span></button>` : '<span></span>'}
        <span class="muted">${ctx.i + 1} / ${ctx.ids.length}</span>
        ${ctx.next ? `<button class="link right" data-act="goto" data-id="${ctx.next.id}"><span>Sıradaki: ${esc(ctx.next.title)}</span>${ICON.next}</button>` : '<span></span>'}
      </div>` : '<div class="sheet-end"></div>'}
    </div>
    <div class="countdown" id="countdown" hidden></div>
  </section>`;
}

function bindSong() {
  const chips = $('.chips');
  if (chips) {
    // bilgisayarda: fare tekerleği ve sürükleyerek yana kaydırma (iPad'de parmakla kaydırılır)
    chips.addEventListener('wheel', (e) => {
      if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) { chips.scrollLeft += e.deltaY; e.preventDefault(); }
    }, { passive: false });
    let drag = null;
    chips.addEventListener('pointerdown', (e) => { if (e.pointerType === 'mouse') drag = { x: e.clientX, left: chips.scrollLeft, moved: false }; });
    chips.addEventListener('pointermove', (e) => {
      if (!drag) return;
      const dx = e.clientX - drag.x;
      if (Math.abs(dx) > 5) drag.moved = true;
      if (drag.moved) chips.scrollLeft = drag.left - dx;
    });
    const end = () => { if (drag && drag.moved) chips.dataset.dragged = '1'; drag = null; };
    chips.addEventListener('pointerup', end); chips.addEventListener('pointerleave', end);
    chips.addEventListener('click', (e) => { if (chips.dataset.dragged) { e.stopPropagation(); e.preventDefault(); delete chips.dataset.dragged; } }, true);
  }
  // seçili kapoyu görünür yap
  const on = chips && chips.querySelector('.chip.on');
  if (on && (on.offsetLeft + on.offsetWidth > chips.scrollLeft + chips.clientWidth - 24 || on.offsetLeft < chips.scrollLeft)) {
    chips.scrollLeft = Math.max(0, on.offsetLeft - 40);
  }
}

/* ---------- Metronom: başlarken tık ---------- */
const Metro = {
  ctx: null, nodes: [],
  countIn(bpm, seconds) {
    try {
      const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
      if (!this.ctx) this.ctx = new AC();
      if (this.ctx.state === 'suspended') this.ctx.resume();
      this.stop();
      const beat = 60 / bpm;
      const n = Math.max(4, Math.floor(seconds / beat));
      const t0 = this.ctx.currentTime + 0.08;
      for (let i = 0; i < n; i++) {
        const t = t0 + i * beat;
        const o = this.ctx.createOscillator(), g = this.ctx.createGain();
        o.frequency.value = i % 4 === 0 ? 1600 : 1000;
        g.gain.setValueAtTime(0.0001, t);
        g.gain.exponentialRampToValueAtTime(i % 4 === 0 ? 0.6 : 0.35, t + 0.003);
        g.gain.exponentialRampToValueAtTime(0.0001, t + 0.07);
        o.connect(g).connect(this.ctx.destination);
        o.start(t); o.stop(t + 0.08);
        this.nodes.push(o);
      }
      return n * beat;
    } catch (e) { return 0; }
  },
  stop() { this.nodes.forEach((o) => { try { o.stop(); } catch (e) {} }); this.nodes = []; },
};

/* ---------- Otomatik kaydırma ---------- */
const Scroller = {
  running: false, waiting: false, raf: 0, timer: 0, acc: 0, last: 0,
  toggle() { (this.running || this.waiting) ? this.stop() : this.start(); },
  start() {
    const el = $('#sheet'); if (!el) return;
    let left = data.prefs.delay;
    const song = songById(ui.songId);
    if (song && song.bpm) {
      const dur = Metro.countIn(song.bpm, left) || 0;
      left = Math.max(left, Math.ceil(dur)); // tıklar bitmeden kaydırma başlamasın
    }
    if (el.scrollHeight - el.clientHeight < 4) return; // kaydıracak yer yok: yalnız tık çalar
    this.waiting = true; this.updateBtn();
    const tick = () => {
      if (!this.waiting) return;
      const cd = $('#countdown'); if (!cd) { this.stop(); return; }
      if (left <= 0) {
        cd.hidden = true; this.waiting = false; this.running = true;
        this.acc = el.scrollTop; this.last = 0; this.updateBtn();
        this.raf = requestAnimationFrame((t) => this.loop(t));
        return;
      }
      cd.hidden = false; cd.textContent = left; left--;
      this.timer = setTimeout(tick, 1000);
    };
    tick();
  },
  loop(ts) {
    const el = $('#sheet'); if (!el || !this.running) return;
    if (!this.last) this.last = ts;
    const dt = Math.min(0.1, (ts - this.last) / 1000); this.last = ts;
    const max = el.scrollHeight - el.clientHeight;
    if (Math.abs(el.scrollTop - this.acc) > 3) this.acc = el.scrollTop; // elle kaydırıldıysa oradan sürdür
    const s = songById(ui.songId);
    const dur = Math.max(10, ((s && s.duration) || 180) - data.prefs.delay);
    const speed = s ? songSettings(s).speed : 1;
    this.acc = Math.min(max, this.acc + (max / dur) * speed * dt);
    el.scrollTop = this.acc;
    if (this.acc >= max - 0.5) { this.stop(); return; }
    this.raf = requestAnimationFrame((t) => this.loop(t));
  },
  stop() {
    if (this.waiting) Metro.stop();
    this.running = false; this.waiting = false;
    cancelAnimationFrame(this.raf); clearTimeout(this.timer);
    const cd = $('#countdown'); if (cd) cd.hidden = true;
    this.updateBtn();
  },
  updateBtn() {
    const b = $('#playbtn'); if (!b) return;
    const on = this.running || this.waiting;
    b.classList.toggle('on', on);
    b.innerHTML = on ? `${ICON.pause}<span>Durdur</span>` : `${ICON.play}<span>Başlat</span>`;
  },
};

/* ---------- Bu gece ---------- */
function viewNights() {
  const today = todayISO();
  const open = data.nights.filter((n) => !n.archived).sort((a, b) => a.date.localeCompare(b.date));
  const tonight = open.filter((n) => n.date === today);
  const upcoming = open.filter((n) => n.date > today);
  const stale = open.filter((n) => n.date < today);
  const row = (n) => {
    const songs = n.songIds.map(songById).filter(Boolean);
    const total = songs.reduce((a, x) => a + (x.duration || 0), 0);
    return `
    <li class="row nights-row" data-act="open-night" data-id="${n.id}">
      <div class="date-badge"><b>${new Date(n.date + 'T12:00:00').getDate()}</b><span>${fmtDate(n.date, { month: 'short' })}</span></div>
      <div class="cell-main"><div class="title">${esc(nightTitle(n))}</div><div class="sub">${fmtDate(n.date, { weekday: 'long', day: 'numeric', month: 'long' })} · ${songs.length} şarkı${total ? ' · ' + fmtDur(total) : ''}</div></div>
      <div class="cell first">${songs.length ? esc(songs.slice(0, 3).map((x) => x.title).join(', ')) + (songs.length > 3 ? '…' : '') : '<i>henüz şarkı yok</i>'}</div>
      <div class="chev">${ICON.next}</div>
    </li>`;
  };
  return `
  <section class="page">
    <div class="page-head">
      <div><h1>Geceler</h1><div class="meta">Bu geceyi aç ya da sonraki geceleri önceden hazırla</div></div>
      <button class="btn primary" data-act="night-new">${ICON.plus}<span>Yeni gece hazırla</span></button>
    </div>
    <h2 class="sec">Bu gece <span class="muted">${fmtDate(today)}</span></h2>
    ${tonight.length ? `<ul class="list">${tonight.map(row).join('')}</ul>` : `<div class="inline-empty"><span class="muted">Bu gece için liste yok.</span><button class="btn" data-act="night-new" data-date="${today}">Bu geceyi başlat</button></div>`}
    <h2 class="sec sec-split">Hazırlıktaki geceler</h2>
    ${upcoming.length ? `<ul class="list">${upcoming.map(row).join('')}</ul>` : '<p class="muted empty-line">Sonraki bir gece için liste hazırlamak istersen “Yeni gece hazırla”ya dokun, tarihini sonra seçersin.</p>'}
    ${stale.length ? `<h2 class="sec sec-split">Bitirilmemiş geceler <span class="muted">tarihi geçti</span></h2><ul class="list">${stale.map(row).join('')}</ul><p class="hint">Bu gecelerde “Geceyi bitir” dersen Geçmiş’e kaydedilir; gerek yoksa silebilirsin.</p>` : ''}
  </section>`;
}

function viewNight() {
  const n = currentNight();
  if (!n) { ui.view = 'nights'; return viewNights(); }
  const songs = n.songIds.map(songById).filter(Boolean);
  const total = songs.reduce((a, s) => a + (s.duration || 0), 0);
  const old = n.date !== todayISO();
  const played = new Set(n.played || []);
  const rows = songs.map((s, i) => `
    <li class="row night-row${played.has(s.id) ? ' played' : ''}" data-id="${s.id}">
      <button class="played-box" data-act="night-played" data-id="${s.id}" aria-pressed="${played.has(s.id)}" aria-label="Çalındı">${ICON.check}</button>
      <div class="grip" aria-label="Sürükle">${ICON.grip}</div>
      <div class="num">${i + 1}</div>
      <div class="cell-main" data-act="open" data-id="${s.id}"><div class="title">${esc(s.title)}</div><div class="sub">${esc(s.artist || '—')}</div></div>
      <div class="cell key"><span>${fmtKeyHTML(songSettings(s).key)}</span>${songSettings(s).capo ? `<span class="small">kapo ${songSettings(s).capo}</span>` : ''}</div>
      <div class="cell dur">${fmtDur(s.duration)}</div>
      <button class="icon-btn" data-act="night-remove" data-id="${s.id}" aria-label="Listeden çıkar">${ICON.x}</button>
    </li>`).join('');
  return `
  <section class="page">
    <div class="page-head">
      <div><button class="link" data-act="tab" data-tab="nights">${ICON.back}<span>Geceler</span></button><h1>${esc(nightTitle(n))}</h1><div class="meta">${fmtDate(n.date)} · ${songs.length} şarkı · toplam ${fmtDur(total)}${played.size ? ` · ${songs.filter((x) => played.has(x.id)).length} çalındı · kalan ${fmtDur(songs.filter((x) => !played.has(x.id)).reduce((a, x) => a + (x.duration || 0), 0)).replace('—', '0:00')}` : ''}</div></div>
      <div class="actions">
        <button class="btn quiet danger" data-act="night-delete" data-id="${n.id}">Sil</button>
        <button class="btn quiet" data-act="night-end">Geceyi bitir</button>
        <button class="btn primary${ui.pickerOpen ? ' on' : ''}" data-act="picker">${ui.pickerOpen ? ICON.check + '<span>Bitti</span>' : ICON.plus + '<span>Şarkı ekle</span>'}</button>
      </div>
    </div>
    <div class="night-fields field">
      <label class="f"><span>Tarih</span><input type="date" value="${n.date}" data-nightfield="date"></label>
      <label class="f f-grow"><span>Gecenin adı</span><input value="${esc(n.name || '')}" placeholder="Örneğin: Cuma, Kafe Mavi, doğum günü" maxlength="60" data-nightfield="name"></label>
    </div>
    ${old && n.date < todayISO() ? `<div class="notice">Bu gecenin tarihi geçti. Çaldıysan “Geceyi bitir” ile Geçmiş’e kaydet, gerek yoksa sil.</div>` : ''}
    <div class="night-layout${ui.pickerOpen ? ' with-picker' : ''}">
      <div class="night-list">
        ${songs.length ? `<ul class="list" id="nightlist">${rows}</ul><p class="hint">Soldaki kutuya dokununca şarkı çalındı olarak işaretlenir. Sırayı değiştirmek için çizgilerden tutup sürükle.</p>` :
          `<div class="empty"><p>Liste boş.</p><p class="muted">“Şarkı ekle” ile repertuvardan seç.</p></div>`}
      </div>
      ${ui.pickerOpen ? viewPicker(n) : ''}
    </div>
  </section>`;
}

function viewPicker(n) {
  const counts = usageCounts();
  const inList = new Set(n.songIds);
  const q = norm(ui.pickerQuery);
  const match = (s) => !q || norm(s.title + ' ' + s.artist).includes(q);
  const suggested = data.songs.filter((s) => counts.get(s.id) && match(s))
    .sort((a, b) => counts.get(b.id) - counts.get(a.id) || collator.compare(a.title, b.title)).slice(0, 8);
  const item = (s) => `
    <li class="row pick-row${inList.has(s.id) ? ' in' : ''}" data-act="night-toggle" data-id="${s.id}">
      <div class="cell-main"><div class="title">${esc(s.title)}</div><div class="sub">${esc(s.artist || '—')}</div></div>
      <div class="cell use">${counts.get(s.id) ? counts.get(s.id) + ' gece' : ''}</div>
      <div class="pick-mark">${inList.has(s.id) ? ICON.check : ICON.plus}</div>
    </li>`;
  const all = sortSongs(data.songs).filter(match);
  return `
  <aside class="picker">
    <input class="search" type="search" placeholder="Ara" value="${esc(ui.pickerQuery)}" data-input="pickerQuery" autocomplete="off" autocorrect="off">
    <div id="pickbody">${suggested.length ? `<h2 class="sec">Önerilen <span class="muted">en sık çalınanlar</span></h2><ul class="list compact">${suggested.map(item).join('')}</ul>` : ''}
    <h2 class="sec${suggested.length ? ' sec-split' : ''}">Bütün şarkılar</h2>
    <ul class="list compact">${all.map(item).join('') || '<li class="empty-note">Şarkı yok.</li>'}</ul></div>
  </aside>`;
}

function endNight() {
  const n = currentNight(); if (!n) return;
  if (!n.songIds.length) { data.nights = data.nights.filter((x) => x !== n); save(); go('nights'); return; }
  if (!confirm('Gece bitsin mi? Liste Geçmiş’e kaydedilir ve şarkıların kullanım sayısı artar.')) return;
  n.archived = true; ui.pickerOpen = false;
  const [title, line] = pickCheer();
  save(); go('nights');
  showCheer(title, line, n);
}
function showCheer(title, line, n) {
  const ids = playedIds(n);
  const mins = Math.round(ids.reduce((a, id) => a + (songById(id).duration || 0), 0) / 60);
  const el = document.createElement('div');
  el.className = 'cheer'; el.id = 'cheer';
  el.innerHTML = `<div class="cheer-card" role="dialog" aria-modal="true">
    <div class="cheer-burst" aria-hidden="true">${confetti()}<span class="cheer-ring"></span>
    <svg class="cheer-mark" viewBox="0 0 32 32"><path d="M16 4c5.3 0 9.4 1.8 9.4 5.3 0 5-5.6 13.3-9.4 16.5-3.8-3.2-9.4-11.5-9.4-16.5C6.6 5.8 10.7 4 16 4z" fill="currentColor"/></svg></div>
    <h2>${esc(withName(title))}!</h2>
    <p class="cheer-line">${esc(line)}</p>
    <p class="cheer-stats">${ids.length} şarkı${mins ? ' · ' + mins + ' dakika' : ''} · ${esc(nightTitle({ ...n, archived: true }))}</p>
    <button class="btn primary" data-act="cheer-close">Teşekkürler</button>
  </div>`;
  document.body.appendChild(el);
}
/* Gece sonu: işaretin etrafından dağılan küçük parçalar */
function confetti() {
  const cols = ['var(--accent)', '#c9a24a', '#d9a5ad', 'var(--muted)'];
  let out = '';
  for (let i = 0; i < 18; i++) {
    const ang = Math.PI * (1.08 + (i / 17) * .84) + (Math.random() - .5) * .12; /* yalnız yukarı ve yanlara */
    const dist = 60 + Math.random() * 50;
    const x = Math.round(Math.cos(ang) * dist * 1.5), y = Math.round(Math.sin(ang) * dist * .7);
    const r = Math.round(Math.random() * 360 - 180);
    const w = i % 3 ? 6 : 8, h = i % 3 ? 10 : 8;
    out += `<i style="--x:${x}px;--y:${y}px;--r:${r}deg;--d:${(Math.random() * .12).toFixed(2)}s;width:${w}px;height:${h}px;background:${cols[i % cols.length]};${i % 3 ? '' : 'border-radius:50%;'}"></i>`;
  }
  return out;
}
function closeCheer() {
  const c = $('#cheer'); if (!c || c.classList.contains('out')) return;
  c.classList.add('out');
  const done = () => c.remove();
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) done(); else setTimeout(done, 260);
}
function nextFreeDate() {
  const taken = new Set(data.nights.filter((n) => !n.archived).map((n) => n.date));
  const d = new Date(todayISO() + 'T12:00:00');
  for (let i = 0; i < 366; i++) {
    const iso = new Date(d.getTime() + i * 864e5 - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 10);
    if (!taken.has(iso)) return iso;
  }
  return todayISO();
}
function newNight(date, songIds = []) {
  const n = { id: uid(), date: date || nextFreeDate(), name: '', songIds, archived: false };
  data.nights.push(n);
  save(); go('night', { nightId: n.id, pickerOpen: !songIds.length });
}
function deleteNight(id) {
  const n = data.nights.find((x) => x.id === id); if (!n) return;
  if (!confirm(`“${nightTitle(n)}” silinsin mi? Bu geri alınamaz${n.archived ? ' ve şarkıların kullanım sayısı düşer' : ''}.`)) return;
  data.nights = data.nights.filter((x) => x !== n);
  save();
  if (ui.view === 'night') go('nights'); else render();
}

/* Sürükleyerek sıralama (dokunmatik + fare) */
function bindDrag() {
  const list = $('#nightlist'); if (!list) return;
  list.querySelectorAll('.grip').forEach((g) => {
    g.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      const row = g.closest('.row');
      g.setPointerCapture(e.pointerId);
      let startY = e.clientY;
      row.classList.add('dragging');
      const move = (ev) => {
        let dy = ev.clientY - startY;
        const prev = row.previousElementSibling, next = row.nextElementSibling;
        if (prev && dy < -prev.offsetHeight / 2) { list.insertBefore(row, prev); startY -= prev.offsetHeight; dy = ev.clientY - startY; }
        else if (next && dy > next.offsetHeight / 2) { list.insertBefore(next, row); startY += next.offsetHeight; dy = ev.clientY - startY; }
        row.style.transform = `translateY(${dy}px)`;
      };
      const up = () => {
        g.removeEventListener('pointermove', move); g.removeEventListener('pointerup', up); g.removeEventListener('pointercancel', up);
        row.classList.remove('dragging'); row.style.transform = '';
        const n = currentNight();
        n.songIds = [...list.querySelectorAll('.row')].map((r) => r.dataset.id);
        save(); render();
      };
      g.addEventListener('pointermove', move); g.addEventListener('pointerup', up); g.addEventListener('pointercancel', up);
    });
  });
}

/* ---------- Geçmiş ---------- */
function viewHistory() {
  const past = data.nights.filter((n) => n.archived).reverse().sort((a, b) => b.date.localeCompare(a.date));
  const counts = usageCounts();
  // 1. özet
  const allPlayed = past.flatMap(playedIds);
  const totalSec = allPlayed.reduce((a, id) => a + (songById(id).duration || 0), 0);
  const artistCount = new Map();
  allPlayed.forEach((id) => { const a = (songById(id).artist || '').trim(); if (a) artistCount.set(a, (artistCount.get(a) || 0) + 1); });
  const topArtist = [...artistCount.entries()].sort((a, b) => b[1] - a[1] || collator.compare(a[0], b[0]))[0];
  const hrs = Math.floor(totalSec / 3600), mins = Math.round((totalSec % 3600) / 60);
  const stats = [
    [past.length, 'gece'],
    [allPlayed.length, 'şarkı çalındı'],
    [hrs ? `${hrs} sa ${mins} dk` : `${mins} dk`, 'toplam süre'],
    [topArtist ? esc(topArtist[0]) : '—', 'en çok çalınan sanatçı'],
  ];
  // 4. en sık çalınanlar
  const top = data.songs.filter((s) => counts.get(s.id)).sort((a, b) => counts.get(b.id) - counts.get(a.id) || collator.compare(a.title, b.title)).slice(0, 10);
  const maxC = top.length ? counts.get(top[0].id) : 1;
  // 5. bir süredir çalınmayanlar
  const last = new Map();
  past.forEach((n) => playedIds(n).forEach((id) => { if (!last.has(id) || last.get(id) < n.date) last.set(id, n.date); }));
  const cutoff = new Date(Date.now() - 30 * 864e5); cutoff.setMinutes(cutoff.getMinutes() - cutoff.getTimezoneOffset());
  const cut = cutoff.toISOString().slice(0, 10);
  const stale = data.songs.filter((s) => !last.has(s.id) || last.get(s.id) < cut)
    .sort((a, b) => (last.get(a.id) || '').localeCompare(last.get(b.id) || '') || collator.compare(a.title, b.title)).slice(0, 8);
  // 2. aylara göre
  const months = new Map();
  past.forEach((n) => { const k = n.date.slice(0, 7); if (!months.has(k)) months.set(k, []); months.get(k).push(n); });
  const nightItem = (n) => {
    const songs = n.songIds.map(songById).filter(Boolean);
    const marked = n.played && n.played.length;
    const pl = new Set(playedIds(n));
    const sec = [...pl].reduce((a, id) => a + (songById(id).duration || 0), 0);
    const open = ui.openNight === n.id;
    return `
    <li class="night-item${open ? ' open' : ''}">
      <button class="row night-sum" data-act="toggle-night" data-id="${n.id}">
        <div class="date-badge"><b>${new Date(n.date + 'T12:00:00').getDate()}</b><span>${fmtDate(n.date, { weekday: 'short' })}</span></div>
        <div class="cell-main"><div class="title">${esc(n.name || fmtDate(n.date, { day: 'numeric', month: 'long', weekday: 'long' }))}</div>
          <div class="sub">${marked ? `${songs.length} şarkıdan ${pl.size}’i çalındı` : `${songs.length} şarkı`}${sec ? ' · ' + Math.round(sec / 60) + ' dk' : ''}</div></div>
        <div class="cell first">${esc(songs.slice(0, 3).map((x) => x.title).join(', '))}${songs.length > 3 ? '…' : ''}</div>
        <div class="chev">${ICON.next}</div>
      </button>
      ${open ? `<ol class="sublist">${songs.map((s) => `<li class="${marked ? (pl.has(s.id) ? 'pl' : 'np') : ''}" data-act="open-hist" data-night="${n.id}" data-id="${s.id}">${marked && pl.has(s.id) ? `<span class="tick">${ICON.check}</span>` : ''}<span>${esc(s.title)}</span><span class="muted">${esc(s.artist || '')}</span></li>`).join('')}</ol>
      <div class="sub-actions"><button class="btn" data-act="reuse-night" data-id="${n.id}">Bu listeyle yeni gece hazırla</button><button class="btn quiet danger" data-act="night-delete" data-id="${n.id}">Geceyi sil</button></div>` : ''}
    </li>`;
  };
  const monthName = (k) => new Intl.DateTimeFormat('tr-TR', { month: 'long', year: 'numeric' }).format(new Date(k + '-15T12:00:00'));
  const list = [...months.entries()].map(([k, ns]) => `<h2 class="sec month">${monthName(k)} <span class="muted">${ns.length} gece</span></h2><ul class="list">${ns.map(nightItem).join('')}</ul>`).join('');
  return `
  <section class="page">
    <div class="page-head"><div><h1>Geçmiş geceler</h1><div class="meta">${past.length ? 'Yeliz, şimdiye kadar çaldığın her şey burada' : 'Biten geceler burada birikir'}</div></div></div>
    ${past.length ? `<div class="stats">${stats.map(([v, l]) => `<div class="stat"><b>${v}</b><span>${l}</span></div>`).join('')}</div>` : ''}
    <div class="two-col">
      <div>
        ${past.length ? list : '<div class="empty"><p>Henüz geçmiş gece yok.</p><p class="muted">Geceler ekranında bir gecede “Geceyi bitir” dediğinde liste buraya kaydedilir.</p></div>'}
      </div>
      <aside class="field">
        <h2 class="sec">En sık çalınanlar</h2>
        ${top.length ? `<ol class="toplist bars">${top.map((s) => `<li data-act="open" data-id="${s.id}"><div class="tl-row"><span class="tl-t">${esc(s.title)}</span><span class="muted">${counts.get(s.id)} gece</span></div><div class="bar"><i style="width:${Math.max(6, Math.round(counts.get(s.id) / maxC * 100))}%"></i></div></li>`).join('')}</ol>` : '<p class="muted">Gece listeleri oluştukça burada görünür.</p>'}
        ${data.songs.length ? `<h2 class="sec sec-split">Bir süredir çalmadıkların <span class="muted">son 30 gün</span></h2>
        ${stale.length ? `<ul class="stalelist">${stale.map((s) => `<li data-act="open" data-id="${s.id}"><span>${esc(s.title)}</span><span class="muted">${last.has(s.id) ? fmtDate(last.get(s.id), { day: 'numeric', month: 'short' }) : 'hiç çalınmadı'}</span></li>`).join('')}</ul>` : `<p class="muted">Hepsini yakın zamanda çaldın.</p>`}` : ''}
      </aside>
    </div>
  </section>`;
}

function reuseNight(id) {
  const src = data.nights.find((n) => n.id === id); if (!src) return;
  newNight(null, src.songIds.filter((x) => songById(x)));
}

/* ---------- Yedek ---------- */
async function backup() {
  const stamp = todayISO();
  const json = JSON.stringify({ app: 'repertuvar', version: APP_VERSION, saved: new Date().toISOString(), data }, null, 1);
  const name = `repertuvar-yedek-${stamp}.json`;
  const file = new File([json], name, { type: 'application/json' });
  const done = () => { data.lastBackup = Date.now(); save(); render(); };
  try {
    if (navigator.canShare && navigator.canShare({ files: [file] })) {
      await navigator.share({ files: [file], title: name });
      done(); return;
    }
  } catch (e) { if (e && e.name === 'AbortError') return; }
  const url = URL.createObjectURL(file);
  const a = document.createElement('a'); a.href = url; a.download = name;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
  done();
}
document.addEventListener('change', (e) => {
  if (e.target.id !== 'restore') return;
  const f = e.target.files && e.target.files[0]; if (!f) return;
  const r = new FileReader();
  r.onload = () => {
    try {
      const obj = JSON.parse(r.result);
      const d = obj && obj.app === 'repertuvar' ? obj.data : null;
      if (!d || !Array.isArray(d.songs) || !Array.isArray(d.nights)) throw new Error('biçim');
      const when = obj.saved ? new Date(obj.saved).toLocaleString('tr-TR', { day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : '';
      if (!confirm(`Yedek: ${d.songs.length} şarkı, ${d.nights.length} gece${when ? ' (' + when + ')' : ''}.\nBu iPad’deki verinin yerine geçsin mi?`)) return;
      localStorage.setItem(STORE_KEY, JSON.stringify(d));
      data = load(); save(); go('library');
    } catch (err) { alert('Bu dosya bir Repertuvar yedeği değil.'); }
  };
  r.readAsText(f);
  e.target.value = '';
});

/* ---------- Ayarlar ---------- */
function viewSettings() {
  const p = data.prefs;
  const wake = !p.keepAwake ? 'Kapalı' : Wake.mode === 'wakelock' ? 'Açık (sistem kilidi)' : Wake.mode === 'video' ? 'Açık (yedek yöntem)' : 'Açık, ilk dokunuşta devreye girer';
  return `
  <section class="page">
    <div class="page-head"><div><h1>Ayarlar</h1><div class="meta">Sürüm ${APP_VERSION}</div></div></div>
    <ul class="list settings">
      <li class="row"><div class="cell-main"><div class="title">Tema</div><div class="sub">Karanlık: sahnede göz almayan koyu görünüm. Sistem: iPad’in ayarına uyar.</div></div>
        <div class="seg choice">${[['light', 'Açık'], ['dark', 'Karanlık'], ['system', 'Sistem']].map(([k, l]) => `<button class="${p.theme === k ? 'on' : ''}" data-act="theme" data-k="${k}">${l}</button>`).join('')}</div></li>
      <li class="row"><div class="cell-main"><div class="title">Ekran kararmasın</div><div class="sub">${wake}</div></div>
        <button class="switch${p.keepAwake ? ' on' : ''}" data-act="pref-toggle" data-k="keepAwake" aria-pressed="${p.keepAwake}"><span></span></button></li>
      <li class="row"><div class="cell-main"><div class="title">Yazı boyu</div><div class="sub">Şarkı ekranındaki A− / A+ ile de değişir</div></div>
        <div class="seg"><button data-act="font" data-d="-1">A−</button><span class="val">${p.fontSize}</span><button data-act="font" data-d="1">A+</button></div></li>
      <li class="row"><div class="cell-main"><div class="title">Kaydırma öncesi bekleme</div><div class="sub">Başlat’a dokunduktan sonra geri sayım</div></div>
        <div class="seg"><button data-act="delay" data-d="-1">−</button><span class="val">${p.delay} sn</span><button data-act="delay" data-d="1">+</button></div></li>
    </ul>
    <h2 class="sec">Yedek</h2>
    <ul class="list settings">
      <li class="row"><div class="cell-main"><div class="title">Yedek al</div><div class="sub">Bütün şarkılar, ayarlar ve geceler tek dosyaya yazılır. Dosyalar’a ya da iCloud Drive’a kaydet.</div></div>
        <button class="btn" data-act="backup">Yedek al</button></li>
      <li class="row"><div class="cell-main"><div class="title">Yedekten yükle</div><div class="sub">Seçilen yedek, bu iPad’deki verinin yerine geçer.</div></div>
        <label class="btn">Dosya seç<input type="file" accept=".json,application/json" id="restore" hidden></label></li>
    </ul>
    <p class="hint">Bütün veriler yalnızca bu iPad’de saklanır. ${data.songs.length} şarkı, ${data.nights.length} gece kayıtlı.${data.lastBackup ? ' Son yedek: ' + new Date(data.lastBackup).toLocaleString('tr-TR', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' }) + '.' : ''}</p>
  </section>`;
}

/* ---------- Olaylar ---------- */
/* ---------- Akor şeması ---------- */
function closeChord() { const p = $('#chordpop'); if (p) p.remove(); }
function showChord(el) {
  closeChord();
  const name = el.dataset.chord;
  const sh = Chords.shapeFor(name);
  const pop = document.createElement('div');
  pop.id = 'chordpop'; pop.className = 'chordpop';
  pop.innerHTML = sh ? `
    <div class="cp-head"><b>${prettyChord(name)}</b><button class="icon-btn" data-act="chord-close" aria-label="Kapat">${ICON.x}</button></div>
    <div class="cp-body">${Chords.svg(sh)}<ul>${Chords.describe(sh).map((l) => `<li>${esc(l)}</li>`).join('')}</ul></div>
    <div class="cp-foot">Rakamlar parmakları gösterir: 1 işaret, 2 orta, 3 yüzük, 4 serçe. ○ açık tel, × çalınmaz.</div>`
    : `<div class="cp-head"><b>${prettyChord(name)}</b><button class="icon-btn" data-act="chord-close" aria-label="Kapat">${ICON.x}</button></div><p class="muted">Bu akor için şema yok.</p>`;
  document.body.appendChild(pop);
  const r = el.getBoundingClientRect(), pw = pop.offsetWidth, ph = pop.offsetHeight;
  const vw = window.innerWidth, vh = window.innerHeight;
  let x = Math.min(Math.max(12, r.left), vw - pw - 12);
  let y = r.bottom + 8;
  if (y + ph > vh - 12) y = Math.max(12, r.top - ph - 8);
  pop.style.left = x + 'px'; pop.style.top = y + 'px';
}

document.addEventListener('click', (e) => {
  if ($('#chordpop') && !e.target.closest('#chordpop') && !e.target.closest('[data-act="chord"]')) closeChord();
  const t = e.target.closest('[data-act]');
  if (!t) return;
  const a = t.dataset.act, id = t.dataset.id;
  const s = ui.songId ? songById(ui.songId) : null;
  switch (a) {
    case 'chord': showChord(t); break;
    case 'chord-close': closeChord(); break;
    case 'tab': go(t.dataset.tab, { keyPanel: false }); break;
    case 'new': go('edit', { editId: null, from: 'library' }); setTimeout(() => $('#songform [name=title]')?.focus(), 50); break;
    case 'open': go('song', { songId: id, from: ui.view === 'night' ? 'night' : 'library', keyPanel: false }); break;
    case 'open-hist': go('song', { songId: id, from: 'history', openNight: t.dataset.night, keyPanel: false }); break;
    case 'goto': go('song', { songId: id, keyPanel: false }); break;
    case 'back': go(ui.from || 'library', { keyPanel: false }); break;
    case 'edit': go('edit', { editId: ui.songId }); break;
    case 'edit-cancel': ui.editId && songById(ui.editId) ? go('song', { songId: ui.editId }) : go('library'); break;
    case 'save': saveSong(); break;
    case 'delete':
      if (confirm('Bu şarkı silinsin mi? Gece listelerinden de çıkar.')) {
        data.songs = data.songs.filter((x) => x.id !== ui.editId);
        data.nights.forEach((n) => { n.songIds = n.songIds.filter((x) => x !== ui.editId); });
        save(); go('library');
      }
      break;
    case 'key-panel': ui.keyPanel = !ui.keyPanel; rerenderSong(); break;
    case 'set-key': { const st = songSettings(s); st.key = t.dataset.key; st.capo = T.defaultCapo(st.key); save(); rerenderSong(); break; }
    case 'set-capo': { songSettings(s).capo = +t.dataset.capo; save(); rerenderSong(); break; }
    case 'font': data.prefs.fontSize = Math.max(14, Math.min(40, data.prefs.fontSize + +t.dataset.d)); save(); ui.view === 'song' ? rerenderSong() : render(); break;
    case 'speed': { const st = songSettings(s); st.speed = Math.max(0.3, Math.min(3, Math.round((st.speed + 0.05 * +t.dataset.d) * 100) / 100)); save(); $('#speedval').textContent = '%' + Math.round(st.speed * 100); break; }
    case 'scroll': Scroller.toggle(); break;
    case 'delay': data.prefs.delay = Math.max(0, Math.min(15, data.prefs.delay + +t.dataset.d)); save(); render(); break;
    case 'pref-toggle': data.prefs[t.dataset.k] = !data.prefs[t.dataset.k]; save(); if (t.dataset.k === 'keepAwake') { data.prefs.keepAwake ? Wake.enable().then(render) : Wake.disable(); } render(); break;
    case 'night-new': newNight(t.dataset.date); break;
    case 'open-night': go('night', { nightId: id, pickerOpen: false }); break;
    case 'night-delete': deleteNight(id); break;
    case 'cheer-close': closeCheer(); break;
    case 'night-end': endNight(); break;
    case 'toggle-suggested': data.prefs.showSuggested = !data.prefs.showSuggested; save(); render(); break;
    case 'lib-view': data.prefs.libView = t.dataset.k; save(); render(); break;
    case 'theme': data.prefs.theme = t.dataset.k; save(); render(); break;
    case 'backup': backup(); break;
    case 'reuse-night': reuseNight(id); break;
    case 'picker': ui.pickerOpen = !ui.pickerOpen; render(); break;
    case 'night-toggle': {
      const n = currentNight(); if (!n) break;
      n.songIds = n.songIds.includes(id) ? n.songIds.filter((x) => x !== id) : [...n.songIds, id];
      save(); render(); break;
    }
    case 'night-played': {
      const n = currentNight(); if (!n) break;
      const set = new Set(n.played || []);
      set.has(id) ? set.delete(id) : set.add(id);
      n.played = [...set]; save(); render(); break;
    }
    case 'night-remove': { const n = currentNight(); n.songIds = n.songIds.filter((x) => x !== id); save(); render(); break; }
    case 'toggle-night': ui.openNight = ui.openNight === id ? null : id; render(); break;
  }
});

// Şarkı ekranını kaydırma konumunu koruyarak yeniden çiz
function rerenderSong() {
  closeChord();
  const el = $('#sheet');
  const ratio = el && el.scrollHeight > el.clientHeight ? el.scrollTop / (el.scrollHeight - el.clientHeight) : 0;
  const wasRunning = Scroller.running;
  render();
  const el2 = $('#sheet');
  if (el2) { el2.scrollTop = ratio * (el2.scrollHeight - el2.clientHeight); Scroller.acc = el2.scrollTop; }
  if (wasRunning || Scroller.waiting) Scroller.updateBtn();
}

document.addEventListener('input', (e) => {
  const k = e.target.dataset.input;
  if (!k) return;
  ui[k] = e.target.value;
  // yalnız sonuçları yenile; arama kutusu yerinde kalsın (klavye kapanmasın)
  const tmp = document.createElement('div');
  if (k === 'query') {
    tmp.innerHTML = viewLibrary();
    const r = tmp.querySelector('#results'), cur = $('#results');
    if (r && cur) cur.innerHTML = r.innerHTML;
  } else if (k === 'pickerQuery') {
    const n = currentNight(); if (!n) return;
    tmp.innerHTML = viewPicker(n);
    $('#pickbody').innerHTML = tmp.querySelector('#pickbody').innerHTML;
  }
});

// Gece tarihi / adı
document.addEventListener('change', (e) => {
  const f = e.target.dataset && e.target.dataset.nightfield; if (!f) return;
  const n = currentNight(); if (!n) return;
  if (f === 'date') { if (!/^\d{4}-\d{2}-\d{2}$/.test(e.target.value)) return; n.date = e.target.value; }
  else n.name = e.target.value.trim();
  save(); render();
});

/* ---------- Başlat ---------- */
render();
if ('serviceWorker' in navigator && location.protocol !== 'file:') {
  navigator.serviceWorker.register('sw.js').catch(() => {});
}
