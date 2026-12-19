'use strict';
/* Akor şemaları: hangi parmak, hangi tel, hangi perde.
   Diziler kalın Mi (6. tel) → ince Mi (1. tel) sırasıyla. 'x' = çalınmaz, 0 = açık tel. */
const Chords = (() => {
  const T = Theory;
  const P = (frets, fingers) => ({
    frets: frets.split('').map((c) => (c === 'x' ? 'x' : parseInt(c, 16))),
    fingers: fingers.split('').map((c) => (c === 'x' ? 0 : +c)),
  });
  // Açık (barresiz) şekiller; anahtar: kök + tür
  const OPEN = {
    'C': P('x32010', '032010'), 'D': P('xx0232', '000132'), 'E': P('022100', '023100'),
    'G': P('320003', '210003'), 'A': P('x02220', '001230'),
    'Am': P('x02210', '002310'), 'Em': P('022000', '023000'), 'Dm': P('xx0231', '000231'),
    'C7': P('x32310', '032410'), 'D7': P('xx0212', '000213'), 'E7': P('020100', '020100'),
    'G7': P('320001', '320001'), 'A7': P('x02020', '002030'), 'B7': P('x21202', '021304'),
    'Am7': P('x02010', '002010'), 'Em7': P('020000', '020000'), 'Dm7': P('xx0211', '000211'),
    'Cmaj7': P('x32000', '032000'), 'Fmaj7': P('xx3210', '003210'), 'Amaj7': P('x02120', '002130'),
    'Dmaj7': P('xx0222', '000111'), 'Emaj7': P('021100', '031200'), 'Gmaj7': P('320002', '320001'),
    'Asus2': P('x02200', '001200'), 'Asus4': P('x02230', '001230'), 'Dsus2': P('xx0230', '000130'),
    'Dsus4': P('xx0233', '000134'), 'Esus4': P('022200', '023400'), 'Csus4': P('x33010', '034010'),
    'Gsus4': P('330013', '230014'), 'Esus2': P('024400', '013400'),
    'Cadd9': P('x32030', '032040'), 'Gadd9': P('300203', '200103'),
    'Bdim': P('x2343x', '012430'), 'Edim': P('012320', '012430'),
  };
  // Kaydırılabilir barre şekilleri: [perde farkları, parmaklar]
  const E_SHAPE = {
    '': [[0, 2, 2, 1, 0, 0], [1, 3, 4, 2, 1, 1]],
    'm': [[0, 2, 2, 0, 0, 0], [1, 3, 4, 1, 1, 1]],
    '7': [[0, 2, 0, 1, 0, 0], [1, 3, 1, 2, 1, 1]],
    'm7': [[0, 2, 0, 0, 0, 0], [1, 3, 1, 1, 1, 1]],
    'sus4': [[0, 2, 2, 2, 0, 0], [1, 2, 3, 4, 1, 1]],
    'aug': [[0, 3, 2, 1, 1, 'x'], [1, 4, 3, 2, 2, 0]],
  };
  const A_SHAPE = {
    '': [['x', 0, 2, 2, 2, 0], [0, 1, 3, 3, 3, 1]],
    'm': [['x', 0, 2, 2, 1, 0], [0, 1, 3, 4, 2, 1]],
    '7': [['x', 0, 2, 0, 2, 0], [0, 1, 3, 1, 4, 1]],
    'm7': [['x', 0, 2, 0, 1, 0], [0, 1, 3, 1, 2, 1]],
    'maj7': [['x', 0, 2, 1, 2, 0], [0, 1, 3, 2, 4, 1]],
    'sus4': [['x', 0, 2, 2, 3, 0], [0, 1, 2, 3, 4, 1]],
    'sus2': [['x', 0, 2, 2, 0, 0], [0, 1, 3, 4, 1, 1]],
    'dim': [['x', 0, 1, 2, 1, 'x'], [0, 1, 2, 4, 3, 0]],
    'm7b5': [['x', 0, 1, 0, 1, 'x'], [0, 1, 2, 1, 3, 0]],
    'aug': [['x', 0, 3, 2, 2, 'x'], [0, 1, 4, 2, 3, 0]],
  };
  const NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];

  // Akor türünü şemadaki temel türlerden birine indir
  function quality(suf) {
    const s = suf.replace(/[()]/g, '');
    if (/^(m7b5|ø)/.test(s)) return 'm7b5';
    if (/^(dim|°)/.test(s)) return 'dim';
    if (/^(aug|\+)/.test(s)) return 'aug';
    if (/^(maj7|maj9|M7|maj)/.test(s)) return 'maj7';
    if (/^(m|min|-)(?!aj)/.test(s)) return /^(m|min|-)(7|9|11|13)/.test(s) ? 'm7' : 'm';
    if (/sus2/.test(s)) return 'sus2';
    if (/sus/.test(s)) return 'sus4';
    if (/^(7|9|11|13)/.test(s)) return '7';
    if (/^add9/.test(s)) return 'add9';
    return '';
  }

  function shapeFor(chord) {
    const m = /^\(?([A-G][#b]?)(.*?)(?:\/([A-G][#b]?))?\)?$/.exec(chord);
    if (!m) return null;
    const root = T.noteIdx(m[1]);
    let q = quality(m[2]);
    const rootName = NAMES[root];
    const flatAlias = { 'C#': 'Db', 'D#': 'Eb', 'F#': 'Gb', 'G#': 'Ab', 'A#': 'Bb' }[rootName];
    const key = (r) => r + (q === 'add9' ? 'add9' : q);
    let shape = OPEN[key(rootName)] || (flatAlias && OPEN[key(flatAlias)]);
    if (!shape && q === 'add9') { q = ''; shape = OPEN[rootName]; }
    if (!shape && q === 'maj7' && OPEN[rootName + 'maj7']) shape = OPEN[rootName + 'maj7'];
    if (!shape) {
      const eFret = T.mod(root - 4), aFret = T.mod(root - 9);
      const cands = [];
      if (E_SHAPE[q] && eFret > 0) cands.push({ base: eFret, def: E_SHAPE[q] });
      if (A_SHAPE[q] && aFret > 0) cands.push({ base: aFret, def: A_SHAPE[q] });
      if (!cands.length && A_SHAPE[q]) cands.push({ base: aFret || 12, def: A_SHAPE[q] });
      cands.sort((a, b) => a.base - b.base);
      const c = cands[0];
      if (!c) return null;
      shape = {
        frets: c.def[0].map((f) => (f === 'x' ? 'x' : f + c.base)),
        fingers: c.def[1].slice(),
        barre: c.base,
      };
    }
    return { name: chord, bass: m[3] || '', ...shape };
  }

  const FINGER = ['', 'işaret', 'orta', 'yüzük', 'serçe'];
  const STRING = ['6. tel (kalın Mi)', '5. tel (La)', '4. tel (Re)', '3. tel (Sol)', '2. tel (Si)', '1. tel (ince Mi)'];

  // Kısa Türkçe tarif
  function describe(sh) {
    const lines = [];
    const byFinger = {};
    sh.frets.forEach((f, i) => {
      const fg = sh.fingers[i];
      if (f === 'x' || f === 0 || !fg) return;
      (byFinger[fg] = byFinger[fg] || []).push({ s: i, f });
    });
    Object.keys(byFinger).sort().forEach((fg) => {
      const list = byFinger[fg];
      if (list.length > 1 && list.every((x) => x.f === list[0].f)) {
        const hi = 6 - list[0].s, lo = 6 - list[list.length - 1].s;
        lines.push(`${fg}. parmak (${FINGER[fg]}) ${list[0].f}. perdede ${hi === 6 && lo === 1 ? 'bütün telleri' : `${hi}. telden ${lo}. tele kadar`} yatay bastırır (barre)`);
      } else {
        list.forEach((x) => lines.push(`${fg}. parmak (${FINGER[fg]}): ${STRING[x.s]}, ${x.f}. perde`));
      }
    });
    const open = sh.frets.map((f, i) => (f === 0 ? 6 - i : null)).filter((x) => x);
    const mute = sh.frets.map((f, i) => (f === 'x' ? 6 - i : null)).filter((x) => x);
    if (open.length) lines.push(`Açık çalınan teller: ${open.join(', ')}`);
    if (mute.length) lines.push(`Çalınmayan teller: ${mute.join(', ')}`);
    if (sh.bass) lines.push(`Bas notası ${sh.bass}: istersen en kalın çalınan telde ${sh.bass} sesini öne çıkar`);
    return lines;
  }

  // Küçük perde şeması (SVG)
  function svg(sh) {
    const W = 150, H = 184, left = 24, top = 30, sw = 20, fh = 26, frets = 5;
    const used = sh.frets.filter((f) => f !== 'x' && f > 0);
    const maxF = used.length ? Math.max(...used) : 1;
    const minF = used.length ? Math.min(...used) : 1;
    const start = maxF <= 5 ? 1 : minF;
    let o = `<svg class="chord-svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" aria-hidden="true">`;
    // üst eşik ya da başlangıç perdesi
    if (start === 1) o += `<rect x="${left - 1}" y="${top - 4}" width="${sw * 5 + 2}" height="5" class="nut"/>`;
    else o += `<text x="${left - 8}" y="${top + fh / 2 + 4}" class="fretno" text-anchor="end">${start}</text>`;
    for (let i = 0; i <= frets; i++) o += `<line x1="${left}" x2="${left + sw * 5}" y1="${top + i * fh}" y2="${top + i * fh}" class="fret"/>`;
    for (let s = 0; s < 6; s++) o += `<line x1="${left + s * sw}" x2="${left + s * sw}" y1="${top}" y2="${top + frets * fh}" class="str"/>`;
    // barre çizgisi
    const barreF = sh.barre || null;
    if (barreF) {
      const idx = sh.frets.map((f, i) => (f === barreF && sh.fingers[i] === 1 ? i : -1)).filter((i) => i >= 0);
      if (idx.length > 1) {
        const y = top + (barreF - start + 0.5) * fh;
        o += `<rect x="${left + idx[0] * sw - 8}" y="${y - 8}" width="${(idx[idx.length - 1] - idx[0]) * sw + 16}" height="16" rx="8" class="dot"/>`;
      }
    }
    sh.frets.forEach((f, s) => {
      const x = left + s * sw;
      if (f === 'x') o += `<text x="${x}" y="${top - 10}" class="mark" text-anchor="middle">×</text>`;
      else if (f === 0) o += `<circle cx="${x}" cy="${top - 14}" r="5" class="open"/>`;
      else {
        const y = top + (f - start + 0.5) * fh;
        o += `<circle cx="${x}" cy="${y}" r="9" class="dot"/>`;
        if (sh.fingers[s]) o += `<text x="${x}" y="${y + 4}" class="fnum" text-anchor="middle">${sh.fingers[s]}</text>`;
      }
    });
    ['6', '5', '4', '3', '2', '1'].forEach((n, s) => { o += `<text x="${left + s * sw}" y="${top + frets * fh + 16}" class="sno" text-anchor="middle">${n}</text>`; });
    return o + '</svg>';
  }

  return { shapeFor, describe, svg };
})();
if (typeof module !== 'undefined') module.exports = Chords;
