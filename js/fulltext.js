/* ==========================================================
   البحث النصي الشامل في كتب المكتبة السحابية كلها — بلا خادم
   - فهرس مواضع الكلمات مبني مسبقاً ومقسّم إلى ملفات صغيرة على GitHub
     (فرع search-index)، والمتصفح ينزّل أجزاء الكلمات المطلوبة فقط.
   - الفهرس يحوي مواضع الكلمات لا النصوص؛ نص الصفحة يُقرأ من مستودع OpenITI
     نفسه عند العرض، مثبتاً على الإصدار الذي فُهرس حتى تتطابق المواضع.
   - أداة البناء: tools/index-builder في مستودع المنصة.
   ========================================================== */
window.FullText = (function () {
  const BASE = 'https://raw.githubusercontent.com/mustafasaleh072-spec/albahith/search-index/';
  const NEAR = 40;                 // «بالكلمات»: كل الكلمات ضمن هذا العدد من الكلمات
  const BUDGET = 24 * 1048576;     // حد ما يُنزَّل من مواضع الكلمات في البحث الواحد
  const LET = '\\u0621-\\u063A\\u0641-\\u064A\\u0671-\\u06D3';
  const MARK = '[\\u064B-\\u065F\\u0670\\u0640\\u0610-\\u061A\\u06D6-\\u06DC\\u06DF-\\u06E8\\u06EA-\\u06ED\\u200B-\\u200F\\uFEFF]*';
  const MARKS = new RegExp(MARK.replace(/\*$/, '+'), 'g');
  const cache = new Map();
  let metaP = null;

  /* ---------- الجلب ---------- */
  async function get(path, signal) {
    for (let t = 0; ; t++) {
      let r;
      try { r = await fetch(BASE + path, { signal }); }
      catch (e) { if (e.name === 'AbortError') throw e; if (t < 2) { await new Promise(z => setTimeout(z, 600 * (t + 1))); continue; } throw new Error('تعذّر الاتصال بفهرس البحث — تحقّق من الإنترنت.'); }
      if (r.ok) return r;
      if (t < 2 && (r.status === 429 || r.status >= 500)) { await new Promise(z => setTimeout(z, 1500 * (t + 1))); continue; }
      throw new Error(r.status === 429 ? 'خدمة استضافة الفهرس مزدحمة الآن — أعد المحاولة بعد دقيقة.' : `تعذّر جلب جزء من فهرس البحث (رمز ${r.status}).`);
    }
  }
  function memo(key, fn) {
    if (!cache.has(key)) {
      const p = fn(); cache.set(key, p); p.catch(() => cache.delete(key));
      if (cache.size > 400) cache.delete(cache.keys().next().value);
    }
    return cache.get(key);
  }
  const bytes = (path, signal) => get(path, signal).then(async r => new Uint8Array(await r.arrayBuffer()));
  function meta() {
    if (!metaP) { metaP = get('meta.json').then(r => r.json()); metaP.catch(() => { metaP = null; }); }
    return metaP;
  }

  /* ---------- الكلمات (يطابق أداة البناء حرفياً) ---------- */
  const fold = s => String(s || '').replace(MARKS, '').replace(/[أإآٱ]/g, 'ا').replace(/[ىی]/g, 'ي').replace(/ة/g, 'ه').replace(/ک/g, 'ك');
  const tokens = q => fold(q).match(new RegExp(`[${LET}]+`, 'g')) || [];
  function key(w) {
    let r = w;
    if (r.length >= 5 && /^[وف]/.test(r)) r = r.slice(1);
    if (r.length >= 5 && /^(ال|لل)/.test(r)) return r.slice(2);
    if (r.length >= 6 && /^[بكل]ال/.test(r)) return r.slice(3);
    if (r.length >= 5 && /^[بكل]/.test(r)) return r.slice(1);
    return r;
  }
  function shardOf(w, n) {
    let h = 0x811c9dc5;
    for (const b of new TextEncoder().encode(key(w))) { h ^= b; h = Math.imul(h, 0x01000193) >>> 0; }
    return h % n;
  }
  // السوابق المتصلة: «موافقة» تطابق أيضاً «بموافقة» و«وموافقة»…
  function variants(w) {
    const out = new Set([w]);
    if (w.length < 3) return [...out];
    if (w.startsWith('ال')) {
      ['و', 'ف', 'ب', 'ك', 'وب', 'فب', 'وك'].forEach(p => out.add(p + w));
      ['لل', 'ولل', 'فلل'].forEach(p => out.add(p + w.slice(2)));
    } else ['و', 'ف', 'ب', 'ل', 'ك', 'وب', 'ول', 'فب', 'فل', 'وك', 'ال', 'وال', 'فال', 'بال', 'وبال', 'كال', 'لل', 'ولل'].forEach(p => out.add(p + w));
    return [...out];
  }

  /* ---------- قراءة ملفات الفهرس ---------- */
  function reader(u, p = 0) {
    return { get p() { return p; }, v() { let x = 0, m = 1, b; do { b = u[p++]; x += (b & 127) * m; m *= 128; } while (b & 128); return x; }, s(n) { const t = u.subarray(p, p + n); p += n; return t; } };
  }
  const shard = (n, signal) => memo('s' + n, async () => {
    const u = await bytes(`s/${(n % 16).toString(16)}/${n}.bin`, signal);
    const r = reader(u), dictLen = r.v(); let off = r.p + dictLen;
    const td = new TextDecoder(), map = new Map(), cnt = r.v();
    for (let i = 0; i < cnt; i++) {
      const t = td.decode(r.s(r.v())), e = { count: r.v() }, k = r.v();
      if (!k) { const len = r.v(); e.data = u.subarray(off, off + len); e.bytes = len; off += len; }
      else { e.id = r.v(); e.chunks = Array.from({ length: k }, () => r.v()); e.bytes = e.chunks.reduce((a, b) => a + b, 0); }
      map.set(t, e);
    }
    return map;
  });
  function decode(u, n) {
    const out = new Uint32Array(n); let p = 0, prev = 0, i = 0;
    while (i < n) {
      const k = u[p++], end = Math.min(n, i + 128); let acc = 0, bits = 0;
      for (; i < end; i++) {
        let q = 0;
        for (;;) {
          if (!bits) { acc = u[p++]; bits = 8; }
          const one = acc & 1; acc >>= 1; bits--;
          if (!one) break; q++;
        }
        let low = 0, got = 0;
        while (got < k) {
          if (!bits) { acc = u[p++]; bits = 8; }
          const t = Math.min(bits, k - got);
          low += (acc & ((1 << t) - 1)) * 2 ** got; acc >>= t; bits -= t; got += t;
        }
        prev += q * 2 ** k + low; out[i] = prev;
      }
    }
    return out;
  }
  const CH = 1 << 20;
  // مواضع كلمة ضمن ميزانية تنزيل؛ end = آخر موضع مغطّى إن لم تُحمَّل كلها
  async function postings(e, budget, signal, tick) {
    if (e.data) return { list: decode(e.data, e.count), end: Infinity };
    let take = 0, sum = 0;
    while (take < e.chunks.length && (take === 0 || sum + e.chunks[take] <= budget)) sum += e.chunks[take++];
    const parts = new Array(take); let next = 0;
    await Promise.all(Array.from({ length: 6 }, async () => {
      while (next < take) {
        const c = next++;
        const u = await memo(`b${e.id}-${c}`, () => bytes(`b/${(e.id % 16).toString(16)}/${e.id}-${c}.bin`, signal));
        parts[c] = decode(u, Math.min(CH, e.count - c * CH)); tick(u.length);
      }
    }));
    const list = new Uint32Array(parts.reduce((a, x) => a + x.length, 0)); let o = 0;
    parts.forEach(x => { list.set(x, o); o += x.length; });
    return { list, end: take < e.chunks.length ? list[list.length - 1] : Infinity };
  }
  const union = lists => {
    if (lists.length === 1) return lists[0];
    const out = new Uint32Array(lists.reduce((a, x) => a + x.length, 0)); let o = 0;
    lists.forEach(x => { out.set(x, o); o += x.length; });
    return out.sort();
  };

  /* ---------- البحث ---------- */
  async function search(q, { mode = 'literal', allow = null, signal, onProgress } = {}) {
    const words = tokens(q);
    if (!words.length) throw new Error('اكتب كلمة عربية واحدة على الأقل.');
    if (words.length > 25) throw new Error('العبارة طويلة — اختصرها إلى ٢٥ كلمة أو أقل.');
    const say = s => onProgress && onProgress(s);
    say('تحميل دليل الفهرس…');
    const m = await meta();
    say('البحث عن الكلمات في الفهرس…');
    const ws = await Promise.all(words.map(async (w, i) => {
      const forms = mode === 'words' || i === 0 ? variants(w) : [w];
      const es = (await Promise.all(forms.map(async f => (await shard(shardOf(f, m.shards), signal)).get(f)))).filter(Boolean);
      return { w, i, es, bytes: es.reduce((a, e) => a + e.bytes, 0) };
    }));
    const missing = ws.filter(x => !x.es.length).map(x => x.w);
    if (missing.length) return { total: 0, books: [], missing, words, mode, indexed: m.books.length };

    // عبارة فيها كلمات شائعة جداً: نستغني عن أكثرها شيوعاً ونتحقق منها على نص الصفحة نفسه
    let use = ws.slice().sort((a, b) => a.bytes - b.bytes), approx = false;
    const size = () => use.reduce((a, x) => a + x.bytes, 0);
    while (use.length > 2 && size() > BUDGET / 3) { use.pop(); approx = true; }
    const total = Math.min(size(), BUDGET); let got = 0;
    const tick = n => { got += n; say(`تنزيل مواضع الكلمات… ${Math.min(99, Math.round(got / total * 100)).toLocaleString('ar-EG')}٪`); };
    let end = Infinity;
    for (const x of use) {
      const share = BUDGET * (x.bytes / Math.max(1, size()));
      const ps = await Promise.all(x.es.map(e => postings(e, Math.max(1, share * e.bytes / x.bytes), signal, tick)));
      ps.forEach(p => { end = Math.min(end, p.end); });
      x.list = union(ps.map(p => p.list));
    }
    say('مطابقة المواضع…'); await new Promise(r => setTimeout(r, 0));
    let hits = use[0].list, n = hits.length;
    if (mode === 'literal') {
      hits = hits.slice(); n = 0;
      for (const p of use[0].list) if (p >= use[0].i) hits[n++] = p - use[0].i;
      for (const x of use.slice(1)) {
        let j = 0, k = 0; const L = x.list;
        for (let a = 0; a < n; a++) {
          const t = hits[a] + x.i;
          while (j < L.length && L[j] < t) j++;
          if (j < L.length && L[j] === t) hits[k++] = hits[a];
        }
        n = k;
      }
    } else if (use.length > 1) {
      hits = hits.slice();
      for (const x of use.slice(1)) {
        let j = 0, k = 0; const L = x.list;
        for (let a = 0; a < n; a++) {
          while (j < L.length && L[j] + NEAR < hits[a]) j++;
          if (j < L.length && L[j] <= hits[a] + NEAR) hits[k++] = hits[a];
        }
        n = k;
      }
      let k = 0, last = -Infinity;
      for (let a = 0; a < n; a++) if (hits[a] - last > NEAR) { last = hits[a]; hits[k++] = last; }
      n = k;
    }
    // توزيع المواضع على الكتب
    const books = []; let sum = 0, a = 0;
    for (let i = 0; i < m.books.length && a < n; i++) {
      const stop = i + 1 < m.books.length ? m.books[i + 1][4] : Infinity;
      const s = a; while (a < n && hits[a] < stop && hits[a] <= end) a++;
      if (a > s && (!allow || allow(m.books[i][0]))) { books.push({ i, id: m.books[i][0], hits: hits.subarray(s, a) }); sum += a - s; }
      if (a < n && hits[a] > end) break;
    }
    return { total: sum, books, words, mode, approx, partial: end !== Infinity, missing: [], indexed: m.books.length };
  }

  /* ---------- عرض موضع: نص الصفحة من OpenITI ---------- */
  const pageTable = i => memo('p' + i, async () => {
    const m = await meta(), r = reader(await bytes(`p/${i}.bin`)), n = m.books[i][5], rows = [];
    let tok = 0, at = 0; const vols = new Set();
    for (let k = 0; k < n; k++) { tok += r.v(); at += r.v(); const vol = r.v(), page = r.v(); rows.push({ tok, at, vol, page }); if (vol) vols.add(vol); }
    return { rows, size: r.v(), multi: vols.size > 1 };
  });
  async function fileUrl(i) {
    const m = await meta(), [id, vid, ext, repo] = m.books[i], [name, sha] = m.repos[repo];
    return `https://raw.githubusercontent.com/OpenITI/${name}/${sha}/data/${id.split('.')[0]}/${id}/${id}.${vid}${ext}`;
  }
  async function slice(i, from, to) {
    const url = await fileUrl(i);
    let r;
    try { r = await fetch(url, { headers: { Range: `bytes=${from}-${to - 1}` } }); }
    catch (e) { r = await fetch(url); }   // متصفح لا يسمح بالجلب الجزئي: الملف كاملاً
    if (!r.ok) throw new Error(`تعذّر جلب نص الصفحة (رمز ${r.status}).`);
    let u = new Uint8Array(await r.arrayBuffer());
    if (r.status !== 206) u = u.subarray(from, to);
    return new TextDecoder().decode(u);
  }
  const edition = i => memo('e' + i, async () => OpenITI.editionText(OpenITI.parse(await slice(i, 0, 6000) + '\n#META#Header#End#').meta)).catch(() => '');

  function wordRe(w) {
    const cls = { 'ا': '[اأإآٱ]', 'ي': '[يىی]', 'ه': '[هة]', 'ك': '[كک]' };
    return [...w].map(c => cls[c] || c).join(MARK) + MARK;
  }
  function regexes(words, mode) {
    const L = `(?<![${LET}])`, R = `(?![${LET}])`;
    const any = w => `(?:${variants(w).sort((a, b) => b.length - a.length).map(wordRe).join('|')})`;
    if (mode === 'words') return words.map(w => new RegExp(L + any(w) + R, 'g'));
    return [new RegExp(L + [any(words[0]), ...words.slice(1).map(wordRe)].join(`[^${LET}]+`) + R, 'g')];
  }
  /* يعيد بيانات الاقتباس، أو null إن لم تثبت العبارة على النص */
  async function quote(res, i, pos) {
    const m = await meta(), t = await pageTable(i), rel = pos - m.books[i][4], rows = t.rows;
    let lo = 0, hi = rows.length - 1;
    while (lo < hi) { const c = (lo + hi + 1) >> 1; if (rows[c].tok <= rel) lo = c; else hi = c - 1; }
    let last = lo; const span = res.mode === 'words' ? 0 : res.words.length - 1;
    while (last + 1 < rows.length && rows[last + 1].tok <= rel + span) last++;
    const stop = last + 1 < rows.length ? rows[last + 1].at : t.size;
    const [raw, ed] = await Promise.all([slice(i, rows[lo].at, stop), edition(i)]);
    const text = OpenITI.parse(raw.replace(/\s*PageV\d+P\d+\s*/g, '\n~~')).pages.join('\n').replace(/\s*%~%\s*/g, ' … ').replace(/~~/g, ' ').replace(/[ \t]+/g, ' ').trim();
    const regs = regexes(res.words, res.mode);
    const nextTok = last + 1 < rows.length ? rows[last + 1].tok : rel + 1;
    const want = text.length * (rel - rows[lo].tok) / Math.max(1, nextTok - rows[lo].tok);
    let best = null;
    for (const x of text.matchAll(regs[0])) if (!best || Math.abs(x.index - want) < Math.abs(best.index - want)) best = x;
    if (!best && res.approx) return null;
    const c = best ? best.index : Math.round(want);
    let s = Math.max(0, c - 230), e = Math.min(text.length, c + (best ? best[0].length : 0) + 260);
    if (s) s = text.indexOf(' ', s) + 1; if (e < text.length) e = text.lastIndexOf(' ', e);
    const cut = (s ? '… ' : '') + text.slice(s, e) + (e < text.length ? ' …' : '');
    const { vol, page } = rows[lo], ar = n => Number(n).toLocaleString('ar-EG', { useGrouping: false });
    return { page: i + ':' + lo, text: cut, html: window.Providers.highlight(cut, regs), edition: ed, uri: m.books[i][0] + '.' + m.books[i][1], vid: m.books[i][1],
      location: !page ? 'المقدمة / دون ترقيم' : `${t.multi && vol ? `ج${ar(vol)} ` : ''}ص${ar(page)} (حسب ترقيم الطبعة)` };
  }
  return { search, quote, meta, tokens, _: { shardOf, variants, regexes } };
})();
