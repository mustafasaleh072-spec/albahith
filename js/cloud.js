/* ==========================================================
   المكتبة السحابية — مزوّد حقيقي مبني على مدوّنة OpenITI المفتوحة
   - فهرس نحو ٨٧٠٠ كتاب عربي (vendor/openiti/catalog.js) يُحمَّل عند الحاجة:
     البحث باسم الكتاب أو المؤلف فوري وبلا إنترنت.
   - البحث بعبارة يجري داخل «نطاق البحث»: كتب يختارها الباحث، يُنزَّل نص كل
     منها من GitHub مرة واحدة ويُحفظ في المتصفح، ثم يُبحث فيه صفحةً صفحة
     بترقيم الطبعة المطبوعة. البحث النصي في المدوّنة كلها دفعة واحدة غير ممكن
     دون خادم فهرسة (حجمها نحو ٦ ج.ب)، ولا ندّعي غير ذلك.
   - لا اتصال بموقع shamela.ws ولا استخلاص لمحتواه.
   ========================================================== */
window.Cloud = (function () {
  const ar = n => Number(n).toLocaleString('ar-EG');
  const N = s => window.ArabicText.norm(s);
  const SCOPE_MAX = 8;
  let cat = null, catP = null;

  /* ---------- الفهرس ---------- */
  function loadCatalog() {
    if (cat) return Promise.resolve(cat);
    if (!catP) {
      catP = new Promise((res, rej) => {
        const done = () => {
          const raw = window.OPENITI_CLOUD;
          if (!raw) { rej(new Error('تعذّر تحميل فهرس المكتبة السحابية.')); return; }
          cat = {
            release: raw.release, subjects: raw.subjects,
            books: raw.books.map(([id, title, author, date, s, vers]) => (
              title = (title || '').replace(/¶/g, ' ').replace(/\s+/g, ' ').trim(),
              author = (author || '').replace(/¶/g, ' ').replace(/\s+/g, ' ').trim(), {
              id, title: title || id.split('.')[1], author, date, subject: s >= 0 ? raw.subjects[s] : '',
              vers, nt: N(title), na: N(author)
            }))
          };
          cat.byId = new Map(cat.books.map(b => [b.id, b]));
          delete window.OPENITI_CLOUD; // نحتفظ بالنسخة المعالجة فقط
          res(cat);
        };
        if (window.OPENITI_CLOUD) { done(); return; }
        const s = document.createElement('script');
        s.src = new URL('vendor/openiti/catalog.js', document.baseURI).href;
        s.onload = done; s.onerror = () => { catP = null; rej(new Error('تعذّر تحميل فهرس المكتبة السحابية.')); };
        document.head.appendChild(s);
      });
    }
    return catP;
  }
  const century = d => d ? Math.ceil(d / 100) : 0;

  function findBooks(q, mode, filters = {}) {
    const nq = N(q);
    const words = nq.split(' ').filter(Boolean);
    const field = b => mode === 'author' ? b.na : b.nt;
    let list = cat.books.filter(b =>
      (!filters.century || century(b.date) === Number(filters.century)) &&
      (!filters.subject || b.subject === filters.subject) &&
      (!words.length || words.every(w => field(b).includes(w))));
    const score = b => { const f = field(b); return (f === nq ? 0 : f.startsWith(nq) ? 1 : f.includes(nq) ? 2 : 3) * 1e4 + f.length; };
    list.sort((a, b) => score(a) - score(b) || a.date - b.date);
    return list;
  }

  function preferredVersion(b) { return b.vers[0]; }  // الفهرس مرتّب: الأساسية، ثم غير OCR، ثم الأطول
  function versionInfo(b, v) {
    const [vid, pri, words, ocr] = v;
    return { vid, uri: b.id + '.' + vid, primary: !!pri, words, ocr: !!ocr, source: OpenITI.sourceLabel(vid), shamelaUrl: OpenITI.shamelaLink(vid) };
  }
  function baseUrl(b, vid) {
    const period = String(Math.max(25, Math.ceil(b.date / 25) * 25)).padStart(4, '0') + 'AH';
    const author = b.id.split('.')[0];
    return `https://raw.githubusercontent.com/OpenITI/${period}/master/data/${author}/${b.id}/${b.id}.${vid}`;
  }
  // هل لهذا العمل كتاب مقابل في مكتبتك؟ (قائمة الكتب التسعة أو كتاب أُضيف من السحابة)
  function localBookFor(bookId) {
    const cat9 = window.OPENITI_CATALOG || {};
    for (const [lid, vers] of Object.entries(cat9)) if (vers.some(v => v.uri.startsWith(bookId + '.'))) return lid;
    const b = window.Library.all().find(x => x.openitiBook === bookId);
    return b ? b.id : null;
  }

  /* ---------- نطاق البحث ---------- */
  const getScope = () => window.Store.get('cloudScope', []);
  function addToScope(b) {
    const s = getScope();
    if (s.some(x => x.id === b.id)) return { ok: true, already: true };
    if (s.length >= SCOPE_MAX) return { ok: false, reason: `نطاق البحث يتسع لـ ${ar(SCOPE_MAX)} كتب كحد أقصى — أزل كتاباً أولاً.` };
    s.push({ id: b.id, title: b.title, author: b.author, date: b.date });
    window.Store.set('cloudScope', s);
    return { ok: true };
  }
  function removeFromScope(id) { window.Store.set('cloudScope', getScope().filter(x => x.id !== id)); }

  // كتب سحابية نُزّل نصها سابقاً وحُفظ في المتصفح — يُبحث فيها فوراً دون تنزيل ودون حد للعدد
  async function downloadedIds() {
    await loadCatalog();
    const ks = await window.TextDB.keys().catch(() => []);
    const ids = new Set();
    ks.forEach(k => {
      k = String(k); if (!k.startsWith('cloud.')) return;
      const id = k.slice(6).split('.').slice(0, 2).join('.');
      if (cat.byId.has(id)) ids.add(id);
    });
    return [...ids];
  }

  /* ---------- نص كتاب سحابي (مع حفظ محلي) ---------- */
  async function getText(b, onProgress) {
    const v = versionInfo(b, preferredVersion(b));
    const key = 'cloud.' + v.uri;
    const cached = await window.TextDB.get(key).catch(() => null);
    if (cached && cached.pages) return Object.assign({ cached: true, v }, cached);
    onProgress && onProgress(0, 'البحث عن ملف النص…');
    const url = await OpenITI.resolveUrl(baseUrl(b, v.vid));
    const { text, bytes } = await OpenITI.download(url, (got, total) =>
      onProgress && onProgress(total ? got / total : 0.5, `تنزيل «${b.title}» ${(got / 1048576).toLocaleString('ar-EG', { maximumFractionDigits: 1 })} م.ب`));
    onProgress && onProgress(1, `تقسيم «${b.title}» إلى صفحات…`);
    await new Promise(r => setTimeout(r, 0));
    const p = OpenITI.parse(text);
    const entry = { pages: p.pages, labels: p.labels, edition: OpenITI.editionText(p.meta), url, bytes, savedAt: Date.now() };
    try { await window.TextDB.put(key, entry); } catch (e) { console.warn('لم يُحفظ النص السحابي محلياً', e); }
    return Object.assign({ cached: false, v }, entry);
  }

  // البحث بعبارة/كلمات داخل كتب النطاق
  async function searchScope({ q, mode, ids, onProgress }) {
    await loadCatalog();
    const query = String(q || '').trim();
    const words = mode === 'literal' ? [query] : query.split(/\s+/).filter(Boolean);
    const regs = words.map(w => window.ArabicText.regex(w, 'i'));
    const regsG = words.map(w => window.ArabicText.regex(w, 'gi'));
    const books = ids.map(id => cat.byId.get(id)).filter(Boolean);
    const res = []; const failed = [];
    for (let bi = 0; bi < books.length; bi++) {
      const b = books[bi];
      let t;
      try {
        t = await getText(b, (p, stage) => onProgress && onProgress((bi + p * 0.9) / books.length, stage));
      } catch (e) { failed.push(b.title + ': ' + (e.message || e)); continue; }
      onProgress && onProgress((bi + 0.95) / books.length, `البحث في «${b.title}»…`);
      let count = 0;
      for (let pi = 0; pi < t.pages.length && count < 150; pi++) {
        const lines = t.pages[pi].split('\n');
        for (let i = 0; i < lines.length; i++) {
          const line = lines[i];
          if (!regs.every(r => r && r.test(line))) continue;
          let snippet = line, prefix = '', suffix = '';
          if (line.length > 420) {
            const m = regs[0].exec(line); const s = Math.max(0, (m ? m.index : 0) - 160);
            snippet = line.slice(s, s + 420); prefix = s > 0 ? '… ' : ''; suffix = s + 420 < line.length ? ' …' : '';
          }
          res.push({
            kind: 'quote', demo: false, source: 'shamela', cloudBookId: b.id,
            openiti: { uri: t.v.uri, source: t.v.source, edition: t.edition, shamelaUrl: t.v.shamelaUrl },
            text: prefix + snippet + suffix,
            html: window.Providers.highlight(prefix + snippet + suffix, regsG),
            book: b.title, author: b.author + (b.date ? ` (ت ${ar(b.date)} هـ)` : ''), subject: b.subject,
            location: (t.labels[pi] || 'صفحة ' + ar(pi + 1)) + ' (حسب ترقيم الطبعة)',
            edition: t.edition || null, id: 'c-' + b.id + '-' + pi + '-' + i
          });
          if (++count >= 150) break;
        }
      }
    }
    return { results: res, failed };
  }

  /* ---------- مزوّد بالواجهة الموحدة (يستخدمه محرك البحث العلمي أيضاً) ---------- */
  const provider = {
    isDemo: false,
    async search({ q, mode, filters = {}, onProgress }) {
      await loadCatalog();
      const query = String(q || '').trim();
      if (mode === 'semantic') {
        return { demo: false, results: [], notice: 'البحث الدلالي في المكتبة السحابية غير متاح بعد؛ يتطلب فهرس تضمين (Embeddings) على خادم.' };
      }
      if (mode === 'title' || mode === 'author') {
        const all = findBooks(query, mode, filters);
        return {
          demo: false, total: all.length,
          notice: all.length > 60 ? `عُرض أول ٦٠ من ${ar(all.length)} كتاباً مطابقاً — حدّد البحث أو استخدم فلتر القرن والموضوع.` : null,
          results: all.slice(0, 60).map(b => cloudBookResult(b))
        };
      }
      // لا يلزم اختيار كتب: يُبحث في كل الكتب المتاحة في متصفحك (المنزّلة سابقاً) + كتب «نطاق البحث» إن وُجدت
      const scoped = filters.scope || getScope().map(x => x.id);
      const have = await downloadedIds();
      const ids = [...new Set([...scoped, ...have])];
      if (!ids.length) {
        return { demo: false, results: [], needScope: true,
          notice: 'لا توجد بعد كتب سحابية منزّلة في متصفحك ليُبحث فيها. ابحث «باسم الكتاب» أو «باسم المؤلف» ثم اضغط «أضف إلى نطاق البحث» (يُنزَّل نصه مرة واحدة ويبقى متاحاً للبحث دائماً). البحث في المدوّنة كلها (نحو ٨٧٠٠ كتاب) دفعة واحدة يتطلب خادم فهرسة.' };
      }
      const r = await searchScope({ q: query, mode, ids, onProgress });
      const n = ids.length;
      return {
        demo: false, results: r.results.slice(0, 300),
        notice: [`بُحث في كل الكتب السحابية المتاحة في متصفحك: ${ar(n)} ${n === 1 ? 'كتاب' : (n <= 10 ? 'كتب' : 'كتاباً')}${r.results.length > 300 ? ` — عُرضت أول ٣٠٠ من ${ar(r.results.length)} نتيجة` : ''}. لإضافة كتب أخرى إلى البحث: ابحث باسمها ثم «أضف إلى نطاق البحث».`,
                 r.failed.length ? 'تعذّر: ' + r.failed.join('؛ ') : ''].filter(Boolean).join(' ')
      };
    }
  };

  function cloudBookResult(b) {
    const v = versionInfo(b, preferredVersion(b));
    return {
      kind: 'cloudbook', demo: false, source: 'shamela', cloudBookId: b.id,
      book: b.title, author: b.author, date: b.date, subject: b.subject,
      versions: b.vers.length, words: v.words, ocr: v.ocr, shamelaUrl: v.shamelaUrl,
      localId: localBookFor(b.id)
    };
  }

  // استيراد كتاب سحابي إلى المكتبة الخاصة (ينشئ له بطاقة إن لم يكن موجوداً)
  async function importToLibrary(bookId, onProgress) {
    await loadCatalog();
    const b = cat.byId.get(bookId);
    if (!b) throw new Error('الكتاب غير موجود في الفهرس.');
    let lid = localBookFor(bookId);
    if (!lid) lid = window.Library.addBook({ title: b.title, author: b.author, subject: b.subject || 'غير مصنف', death: b.date || null, openitiBook: b.id }).id;
    const v = versionInfo(b, preferredVersion(b));
    const url = await OpenITI.resolveUrl(baseUrl(b, v.vid));
    const r = await OpenITI.importVersion(lid, v.uri, onProgress,
      { uri: v.uri, url, source: v.source, title: b.title, shamelaUrl: v.shamelaUrl });
    return Object.assign(r, { localId: lid });
  }

  async function facets() {
    await loadCatalog();
    const cs = [...new Set(cat.books.map(b => century(b.date)).filter(Boolean))].sort((a, b) => a - b);
    return { centuries: cs, subjects: cat.subjects, total: cat.books.length, release: cat.release };
  }
  function suggest(q, limit = 8) { return cat ? findBooks(q, 'title').slice(0, limit) : []; }

  return { loadCatalog, provider, downloadedIds, facets, suggest, getScope, addToScope, removeFromScope, importToLibrary,
           byId: id => cat && cat.byId.get(id), SCOPE_MAX, century };
})();
