'use strict';
/* Ton, akor ve sözsatırı işlemleri. Arayüzden bağımsız. */
const Theory = (() => {
  const SHARP = ['C','C#','D','D#','E','F','F#','G','G#','A','A#','B'];
  const FLAT  = ['C','Db','D','Eb','E','F','Gb','G','Ab','A','Bb','B'];
  const MAJOR_NAMES = ['C','Db','D','Eb','E','F','F#','G','Ab','A','Bb','B'];
  const MINOR_NAMES = ['Cm','C#m','Dm','Ebm','Em','Fm','F#m','Gm','G#m','Am','Bbm','Bm'];
  // Açık (barresiz) akorlarla rahat çalınan tonlar
  const EASY_MAJOR = new Set([0, 2, 4, 7, 9]);   // C D E G A
  const EASY_MINOR = new Set([2, 4, 9]);         // Dm Em Am
  const FLAT_MAJOR = new Set([1, 3, 5, 8, 10]);  // Db Eb F Ab Bb
  const FLAT_MINOR = new Set([0, 2, 3, 5, 7, 10]); // Cm Dm Ebm Fm Gm Bbm

  const mod = (n) => ((n % 12) + 12) % 12;

  function noteIdx(n) {
    const base = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }[n[0]];
    if (base === undefined) return -1;
    let i = base;
    for (const ch of n.slice(1)) { if (ch === '#') i++; else if (ch === 'b') i--; }
    return mod(i);
  }
  function parseKey(k) {
    const m = /^([A-G][#b]?)(m?)$/.exec(k || '');
    if (!m) return null;
    return { root: noteIdx(m[1]), minor: m[2] === 'm' };
  }
  const keyName = (root, minor) => (minor ? MINOR_NAMES : MAJOR_NAMES)[mod(root)];
  const usesFlats = (root, minor) => (minor ? FLAT_MINOR : FLAT_MAJOR).has(mod(root));
  const isEasy = (root, minor) => (minor ? EASY_MINOR : EASY_MAJOR).has(mod(root));
  const allKeys = () => [...MAJOR_NAMES, ...MINOR_NAMES];

  // Kapo seçenekleri: her zaman "kapo yok" + kolay şekle düşen kapolar (1–7)
  function capoOptions(targetKey) {
    const k = parseKey(targetKey);
    if (!k) return [{ capo: 0, shape: targetKey, easy: false }];
    const out = [{ capo: 0, shape: keyName(k.root, k.minor), easy: isEasy(k.root, k.minor) }];
    for (let c = 1; c <= 7; c++) {
      const r = mod(k.root - c);
      if (isEasy(r, k.minor)) out.push({ capo: c, shape: keyName(r, k.minor), easy: true });
    }
    return out;
  }
  // Ton değişince önerilen kapo: kolay şekle düşen en küçük kapo
  function defaultCapo(targetKey) {
    const opts = capoOptions(targetKey);
    const easy = opts.find((o) => o.easy);
    return easy ? easy.capo : 0;
  }

  const CHORD_RE = /^\(?([A-G][#b]?)((?:maj|min|dim|aug|sus|add|no|m|M|°|ø|\+|-|b|#|\d|\(|\)|\*)*)(?:\/([A-G][#b]?))?\)?$/;
  const DECOR_RE = /^(\|+:?|:?\|+|-+|x\d+|\d+x|\(x?\d+x?\)|\.{2,}|\/|N\.?C\.?|%|\[[^\]]*\]|[^\s]+:)$/i;

  function isChord(t) { return CHORD_RE.test(t); }

  function transposeChord(chord, shift, flats) {
    const m = CHORD_RE.exec(chord);
    if (!m) return chord;
    const names = flats ? FLAT : SHARP;
    const tr = (n) => names[mod(noteIdx(n) + shift)];
    const open = chord.startsWith('(') ? '(' : '';
    const close = chord.endsWith(')') && open ? ')' : '';
    let suffix = m[2];
    if (open && close && suffix.endsWith(')')) suffix = suffix.slice(0, -1);
    return open + tr(m[1]) + suffix + (m[3] ? '/' + tr(m[3]) : '') + close;
  }

  function tokenize(line) {
    const out = [];
    const re = /\S+/g; let m;
    while ((m = re.exec(line))) out.push({ pos: m.index, text: m[0], chord: isChord(m[0]) });
    return out;
  }
  function isChordLine(line) {
    const toks = tokenize(line);
    if (!toks.length) return false;
    let chords = 0;
    for (const t of toks) {
      if (t.chord) chords++;
      else if (!DECOR_RE.test(t.text)) return false;
    }
    return chords > 0;
  }
  function isLabel(line) {
    const t = line.trim();
    if (!t) return false;
    if (/^\[[^\]]{1,30}\]$/.test(t)) return true;
    if (/^[^\s].{0,28}:$/.test(t)) return true;
    return /^(nakarat|giriş|giris|ara|bağlantı|kıta|köprü|son|intro|outro|verse|chorus|bridge|pre-chorus|solo|interlude)(\s*\d+)?$/i.test(t);
  }

  function parseSheet(text) {
    const lines = (text || '').replace(/\r/g, '').replace(/\t/g, '    ').split('\n');
    const blocks = [];
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i].replace(/\s+$/, '');
      if (!line.trim()) { blocks.push({ type: 'empty' }); continue; }
      if (isChordLine(line)) {
        const next = lines[i + 1];
        if (next !== undefined && next.trim() && !isChordLine(next) && !isLabel(next)) {
          blocks.push({ type: 'pair', tokens: tokenize(line), lyric: next.replace(/\s+$/, '') });
          i++;
        } else {
          blocks.push({ type: 'chords', tokens: tokenize(line) });
        }
        continue;
      }
      if (isLabel(line)) { blocks.push({ type: 'label', text: line.trim().replace(/^\[|\]$/g, '').replace(/:$/, '') }); continue; }
      blocks.push({ type: 'lyric', text: line });
    }
    // baştaki/sondaki ve art arda boşlukları sadeleştir
    const out = [];
    for (const b of blocks) {
      if (b.type === 'empty' && (!out.length || out[out.length - 1].type === 'empty')) continue;
      out.push(b);
    }
    while (out.length && out[out.length - 1].type === 'empty') out.pop();
    return out;
  }

  function guessKey(text) {
    for (const line of (text || '').split('\n')) {
      if (!isChordLine(line)) continue;
      const t = tokenize(line).find((x) => x.chord);
      if (!t) continue;
      const m = CHORD_RE.exec(t.text);
      const minor = /^m(?!aj)/.test(m[2]);
      return keyName(noteIdx(m[1]), minor);
    }
    return '';
  }

  return { parseKey, keyName, usesFlats, isEasy, allKeys, capoOptions, defaultCapo,
    transposeChord, tokenize, isChordLine, isChord, isLabel, parseSheet, guessKey, mod, noteIdx };
})();
if (typeof module !== 'undefined') module.exports = Theory;
