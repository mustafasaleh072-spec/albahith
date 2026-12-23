/* ==========================================================
   طبقة التخزين المحلي (LocalStorage)
   كل البيانات تبقى في متصفح المستخدم — لا خادم ولا رفع سحابي.
   ========================================================== */
window.Store = (function () {
  const P = 'bahith.';
  return {
    get(k, def) {
      try { const v = localStorage.getItem(P + k); return v == null ? def : JSON.parse(v); }
      catch (e) { return def; }
    },
    set(k, v) {
      try { localStorage.setItem(P + k, JSON.stringify(v)); return true; }
      catch (e) { return false; }
    },
    del(k) { localStorage.removeItem(P + k); },
    rawSet(k, v) { localStorage.setItem(P + k, v); },     // قد يرمي خطأ امتلاء المساحة
    rawGet(k) { return localStorage.getItem(P + k); },
    keys() { return Object.keys(localStorage).filter(k => k.startsWith(P)); },
    usageBytes() {
      return this.keys().reduce((s, k) => s + (k.length + (localStorage.getItem(k) || '').length) * 2, 0);
    },
    clearAll() {
      this.keys().forEach(k => localStorage.removeItem(k));
      if (window.Covers) window.Covers._clear();
      return window.TextDB ? window.TextDB.clear().catch(e => console.warn(e)) : Promise.resolve();
    }
  };
})();

/* أدوات النص العربي: تطبيع للمطابقة + بناء تعبير نمطي يتجاوز التشكيل */
window.ArabicText = (function () {
  const DIAC = /[ً-ٰٟـ]/g;
  const GAP = '[\\u064B-\\u065F\\u0670\\u0640]*';
  function norm(s) {
    return String(s || '').replace(DIAC, '')
      .replace(/[أإآٱ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه')
      .replace(/\s+/g, ' ').toLowerCase().trim();
  }
  function pattern(q) {
    const chars = [...String(q || '').replace(DIAC, '').replace(/\s+/g, ' ').trim()];
    return chars.map(c => {
      if (c === ' ') return '\\s+';
      if ('اأإآٱ'.includes(c)) return '[اأإآٱ]';
      if ('يى'.includes(c)) return '[يى]';
      if ('هة'.includes(c)) return '[هة]';
      return c.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    }).join(GAP);
  }
  function regex(q, flags = 'gi') {
    const p = pattern(q);
    return p ? new RegExp(p, flags) : null;
  }
  return { norm, pattern, regex };
})();

/* ==========================================================
   TextDB — تخزين نصوص الكتب في IndexedDB
   سعة تصل إلى مئات الميغابايت أو أكثر (حسب مساحة القرص)، بدل حد
   LocalStorage (~5 م.ب). البيانات الوصفية الصغيرة تبقى في LocalStorage.
   ========================================================== */
window.TextDB = (function () {
  const DB = 'bahith', STORE = 'texts', VERSION = 1;
  const cache = new Map();          // ذاكرة مؤقتة لتسريع البحث المتكرر
  const CACHE_LIMIT = 60 * 1024 * 1024; // ~60 مليون حرف
  let cacheSize = 0;
  let dbp = null;

  function open() {
    if (!dbp) {
      dbp = new Promise((res, rej) => {
        if (!('indexedDB' in window)) { rej(new Error('المتصفح لا يدعم IndexedDB')); return; }
        const r = indexedDB.open(DB);   // بلا رقم: يفتح الإصدار الحالي أياً كان (قاعدة جديدة تبدأ بالإصدار ١)
        r.onupgradeneeded = () => { if (!r.result.objectStoreNames.contains(STORE)) r.result.createObjectStore(STORE); };
        r.onsuccess = () => {
          const db = r.result;
          if (db.objectStoreNames.contains(STORE)) { res(db); return; }
          // قاعدة موجودة بلا مخزن النصوص (أُنشئت ناقصة): نرفع الإصدار لإنشائه
          const v = db.version + 1; db.close();
          const r2 = indexedDB.open(DB, v);
          r2.onupgradeneeded = () => { if (!r2.result.objectStoreNames.contains(STORE)) r2.result.createObjectStore(STORE); };
          r2.onsuccess = () => res(r2.result);
          r2.onerror = () => rej(r2.error);
        };
        r.onerror = () => rej(r.error);
        r.onblocked = () => rej(new Error('قاعدة البيانات مشغولة في تبويب آخر'));
      });
      dbp.catch(() => { dbp = null; });
    }
    return dbp;
  }
  async function tx(mode, fn) {
    const db = await open();
    return new Promise((res, rej) => {
      const t = db.transaction(STORE, mode);
      const req = fn(t.objectStore(STORE));
      t.oncomplete = () => res(req ? req.result : undefined);
      t.onerror = () => rej(t.error);
      t.onabort = () => rej(t.error || new Error('أُلغيت العملية'));
    });
  }
  function remember(key, text) {
    if (typeof text !== 'string') return;
    if (cache.has(key)) cacheSize -= cache.get(key).length;
    cache.set(key, text); cacheSize += text.length;
    for (const k of cache.keys()) { if (cacheSize <= CACHE_LIMIT) break; cacheSize -= cache.get(k).length; cache.delete(k); }
  }
  function forget(key) { if (cache.has(key)) { cacheSize -= cache.get(key).length; cache.delete(key); } }

  async function put(key, text) {
    await tx('readwrite', s => s.put(text, key));
    remember(key, text);
  }
  async function get(key) {
    if (cache.has(key)) return cache.get(key);
    const v = await tx('readonly', s => s.get(key));
    if (typeof v === 'string') remember(key, v);
    return v == null ? null : v;
  }
  async function del(key) { forget(key); await tx('readwrite', s => s.delete(key)); }
  async function keys() { return (await tx('readonly', s => s.getAllKeys())) || []; }
  async function clear() { cache.clear(); cacheSize = 0; await tx('readwrite', s => s.clear()); }

  async function estimate() {
    if (!navigator.storage || !navigator.storage.estimate) return null;
    const e = await navigator.storage.estimate();
    const persisted = navigator.storage.persisted ? await navigator.storage.persisted() : false;
    return { usage: e.usage || 0, quota: e.quota || 0, persisted };
  }
  // يطلب من المتصفح عدم حذف البيانات تلقائياً عند امتلاء القرص (لا يظهر للمستخدم نافذة في Chrome غالباً)
  async function requestPersist() {
    try { if (navigator.storage && navigator.storage.persist) return await navigator.storage.persist(); } catch (e) {}
    return false;
  }

  const isQuotaError = e => e && (e.name === 'QuotaExceededError' || /quota/i.test(e.message || ''));

  // نقل النصوص القديمة من LocalStorage (الإصدار 0.1–0.2) إلى IndexedDB مرة واحدة
  async function migrate() {
    const old = Object.keys(localStorage).filter(k => k.startsWith('bahith.text.'));
    for (const k of old) {
      try { await put(k.slice('bahith.'.length), localStorage.getItem(k)); localStorage.removeItem(k); }
      catch (e) { console.warn('تعذّر نقل', k, e); }
    }
    return old.length;
  }

  return { put, get, del, keys, clear, estimate, requestPersist, isQuotaError, migrate };
})();

/* أغلفة الكتب: صورة مصغّرة (JPEG بصيغة data URL) لكل كتاب في IndexedDB،
   مع نسخة في الذاكرة لعرضها فوراً في البطاقات. قائمة الكتب ذات الغلاف في LocalStorage. */
window.Covers = (function () {
  const map = new Map();
  const KEY = id => 'cover.' + id;
  const ids = () => Store.get('covers', []);
  async function init() {
    await Promise.all(ids().map(async id => {
      const d = await TextDB.get(KEY(id)).catch(() => null);
      if (d) map.set(id, d);
    }));
  }
  const get = id => map.get(id) || null;
  async function set(id, dataUrl, meta) {
    await TextDB.put(KEY(id), dataUrl);
    map.set(id, dataUrl);
    const list = ids(); if (!list.includes(id)) { list.push(id); Store.set('covers', list); }
    if (meta) Store.set('coverMeta.' + id, meta);
  }
  async function remove(id) {
    map.delete(id);
    Store.set('covers', ids().filter(x => x !== id)); Store.del('coverMeta.' + id);
    await TextDB.del(KEY(id)).catch(() => {});
  }
  const meta = id => Store.get('coverMeta.' + id, null);
  return { init, get, set, remove, meta, entries: () => [...map.entries()], _clear: () => map.clear() };
})();

/* المكتبة الخاصة: الكتب + ملفاتها */
window.Library = (function () {
  const base = () => window.APP_DATA.books.map(b => Object.assign({ builtin: true }, b));
  const custom = () => Store.get('customBooks', []);

  function all() { return base().concat(custom()); }
  function byId(id) { return all().find(b => b.id === id) || null; }
  function allFiles() { return Store.get('files', {}); }
  function files(id) { return allFiles()[id] || []; }

  const WORKING = s => s === 'extracting' || s === 'queued';

  function status(id) {
    const f = files(id);
    if (!f.length) return { key: 'none', label: 'لم تتم إضافة الملف بعد' };
    const working = f.filter(x => WORKING(x.state));
    if (working.length) {
      const cur = working.find(x => x.state === 'extracting');
      const waiting = working.length - (cur ? 1 : 0);
      return { key: 'working', label: cur ? (cur.phase === 'ocr' ? 'جارٍ التعرّف الضوئي' : 'جارٍ استخراج النص') : 'في قائمة الانتظار',
               progress: cur ? (cur.progress || 0) : 0, waiting, hasReady: f.some(x => x.indexed) };
    }
    const partial = f.find(x => x.indexed && x.ocr && x.pagesTotal && (x.ocrDone || 0) < x.pagesTotal);
    if (f.some(x => x.indexed && !(x.ocr && x.pagesTotal && (x.ocrDone || 0) < x.pagesTotal))) return { key: 'ready', label: 'قابل للبحث' };
    if (partial) return { key: 'ready', label: `قابل للبحث جزئياً (${(partial.ocrDone || 0).toLocaleString('ar-EG')} من ${partial.pagesTotal.toLocaleString('ar-EG')} صفحة)` };
    if (f.some(isScanned)) return { key: 'pending', label: 'ملف مصوَّر — بانتظار التعرّف الضوئي' };
    if (f.some(x => x.state === 'failed' || x.state === 'interrupted')) return { key: 'failed', label: 'تعذّر الاستخراج — راجع الملف' };
    return { key: 'pending', label: 'مضاف — يحتاج إعادة إضافة للاستخراج' };
  }

  // سجلات الإصدار السابق التي اكتُشف أنها مصوَّرة تُعامل كذلك
  function isScanned(f) { return !!(f.scanned || (f.ext === 'pdf' && /مصوَّر|مصور/.test(f.note || '') && f.state === 'failed')); }
  // البحث عن سجل سابق للملف نفسه (الاسم والحجم) لاستئناف التعرّف الضوئي بدل البدء من الصفر
  function findSame(bookId, name, size) {
    return files(bookId).find(f => f.name === name && f.size === size && (isScanned(f) || f.phase === 'ocr')) || null;
  }

  function fileById(bookId, fileId) { return files(bookId).find(f => f.id === fileId) || null; }
  function updateFile(bookId, fileId, patch) {
    const map = allFiles();
    const f = (map[bookId] || []).find(x => x.id === fileId);
    if (!f) return null;
    Object.assign(f, patch);
    Store.set('files', map);
    return f;
  }
  function activeJobs() {
    const out = [];
    Object.entries(allFiles()).forEach(([bookId, list]) => list.forEach(f => { if (WORKING(f.state)) out.push(Object.assign({ bookId }, f)); }));
    return out;
  }

  // إذا أُغلقت الصفحة أثناء الاستخراج فإن العملية تتوقف (لا يوجد خادم) — نُعلّمها بوضوح.
  (function markInterrupted() {
    const map = allFiles(); let changed = false;
    Object.values(map).forEach(list => list.forEach(f => {
      if (WORKING(f.state)) {
        if (f.phase === 'ocr') {
          f.state = 'paused';
          f.note = 'توقف التعرّف الضوئي لأن الصفحة أُغلقت. الصفحات المنجزة محفوظة وقابلة للبحث؛ أعد إضافة الملف نفسه للاستئناف من حيث توقف.';
        } else {
          f.state = 'interrupted';
          f.note = 'توقف الاستخراج لأن الصفحة أُغلقت أو أُعيد تحميلها. أعد إضافة الملف لاستئنافه.';
        }
        changed = true;
      }
    }));
    if (changed) Store.set('files', map);
  })();

  function readText(file) {
    return new Promise((res, rej) => {
      const r = new FileReader();
      r.onload = () => res(r.result);
      r.onerror = () => rej(r.error);
      r.readAsText(file, 'utf-8');
    });
  }

  const SUPPORTED = ['pdf', 'docx', 'txt'];

  async function addFile(bookId, file) {
    const ext = (file.name.split('.').pop() || '').toLowerCase();
    if (!SUPPORTED.includes(ext)) return { ok: false, reason: 'صيغة غير مدعومة: ' + file.name };
    const meta = {
      id: 'f' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
      name: file.name, size: file.size, ext,
      addedAt: new Date().toISOString(), indexed: false, note: '',
      state: 'queued', progress: 0
    };
    let needsExtraction = false;
    if (ext === 'txt') {
      try {
        const t = await readText(file);
        await TextDB.put(textKey(bookId, meta.id), t);
        Object.assign(meta, { indexed: true, chars: t.length, state: 'done', progress: 1,
          note: 'تم حفظ النص محلياً وفهرسته للبحث داخل المتصفح.' });
      } catch (e) {
        Object.assign(meta, { state: 'failed', progress: 1,
          note: TextDB.isQuotaError(e) ? 'تعذّر الحفظ: مساحة القرص المتاحة للمتصفح ممتلئة.' : 'تعذّر حفظ النص: ' + (e.message || e) });
      }
    } else {
      meta.note = 'في قائمة الانتظار…';
      needsExtraction = true;
    }
    const map = allFiles();
    (map[bookId] = map[bookId] || []).push(meta);
    Store.set('files', map);
    return { ok: true, meta, needsExtraction };
  }

  function removeFile(bookId, fileId) {
    const map = allFiles();
    map[bookId] = (map[bookId] || []).filter(f => f.id !== fileId);
    if (!map[bookId].length) delete map[bookId];
    Store.set('files', map);
    Store.del('text.' + bookId + '.' + fileId); // بقايا الإصدارات السابقة إن وُجدت
    return Promise.all([TextDB.del(textKey(bookId, fileId)), TextDB.del('ocrpages.' + bookId + '.' + fileId),
                        TextDB.del(labelsKey(bookId, fileId))])
      .catch(e => console.warn(e));
  }

  // نص جاهز من مصدر خارجي مفتوح (مثل OpenITI) مع تسميات صفحات الطبعة
  const labelsKey = (bookId, fileId) => 'pagelabels.' + bookId + '.' + fileId;
  function pageLabels(bookId, fileId) { return TextDB.get(labelsKey(bookId, fileId)); }
  async function addRemoteText(bookId, { name, size, ext, text: t, labels, extra }) {
    const map0 = allFiles();
    const dup = (map0[bookId] || []).find(f => f.openiti && extra.openiti && f.openiti.uri === extra.openiti.uri);
    const meta = Object.assign({
      id: dup ? dup.id : 'f' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
      name, size, ext, addedAt: new Date().toISOString(),
      indexed: true, state: 'done', progress: 1, chars: t.length
    }, extra);
    await TextDB.put(textKey(bookId, meta.id), t);
    if (labels) await TextDB.put(labelsKey(bookId, meta.id), labels);
    const map = allFiles();
    const arr = map[bookId] = map[bookId] || [];
    const i = arr.findIndex(f => f.id === meta.id);
    if (i >= 0) arr[i] = meta; else arr.push(meta);
    Store.set('files', map);
    return { ok: true, meta, replaced: i >= 0 };
  }

  const textKey = (bookId, fileId) => 'text.' + bookId + '.' + fileId;
  // غير متزامن: يقرأ من IndexedDB
  function text(bookId, fileId) { return TextDB.get(textKey(bookId, fileId)); }
  function saveText(bookId, fileId, t) { return TextDB.put(textKey(bookId, fileId), t); }

  function addBook({ title, author, subject, death, openitiBook }) {
    const list = custom();
    const book = {
      // لاحقة عشوائية حتى لا تتكرر المعرّفات عند إضافة كتب كثيرة في اللحظة نفسها (إضافة مجلد)
      id: 'custom-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6), title, author, authorFull: author,
      subject: subject || 'غير مصنف', death: death || null, volumes: null, pages: null,
      tone: Math.floor(Math.random() * 8), builtin: false
    };
    if (openitiBook) book.openitiBook = openitiBook;   // معرّف العمل في OpenITI لربطه بالمكتبة السحابية
    list.push(book);
    Store.set('customBooks', list);
    return book;
  }

  function removeBook(id) {
    Store.set('customBooks', custom().filter(b => b.id !== id));
    files(id).forEach(f => removeFile(id, f.id));
    if (window.Covers) window.Covers.remove(id);
  }

  /* ---------- نقل المكتبة بين المتصفحات (تصدير/استيراد) ----------
     ملف JSON واحد فيه: الكتب المضافة، وسجلات الملفات، ونصوصها.
     ملفات التعرّف الضوئي تُصدَّر صفحاتها (مع تمييز غير المنجز) بدل النص المجمّع، لتجنّب التكرار
     ولكي يستأنف المتصفح الآخر التعرّف من حيث توقف. */
  const EXPORT_FORMAT = 'bahith-library';
  const TRANSIENT = ['progress', 'stage', 'eta', 'elapsed', 'updatedAt', 'pagesDone'];

  async function exportData(onProgress) {
    const map = allFiles();
    const out = { format: EXPORT_FORMAT, version: 1, exportedAt: new Date().toISOString(),
                  customBooks: custom(), files: {}, texts: {}, ocrpages: {} };
    const entries = [];
    Object.entries(map).forEach(([bookId, list]) => list.forEach(f => entries.push([bookId, f])));
    let i = 0;
    for (const [bookId, f] of entries) {
      i++; if (onProgress) onProgress(i, entries.length);
      const meta = Object.assign({}, f);
      TRANSIENT.forEach(k => delete meta[k]);
      if (WORKING(meta.state)) {   // ملف قيد العمل: نصدّر ما أُنجز منه كحالة متوقفة
        meta.state = meta.phase === 'ocr' ? 'paused' : 'interrupted';
        meta.note = meta.phase === 'ocr' ? 'نُقل أثناء التعرّف الضوئي — أضف الملف نفسه لإكمال بقية الصفحات.' : 'نُقل قبل اكتمال الاستخراج — أعد إضافة الملف.';
      }
      if (f.ocr) {
        const pages = await TextDB.get('ocrpages.' + bookId + '.' + f.id);
        if (Array.isArray(pages)) out.ocrpages[bookId + '/' + f.id] = pages;
      } else if (f.indexed) {
        const t = await text(bookId, f.id);
        if (typeof t === 'string') out.texts[bookId + '/' + f.id] = t;
        const lb = await pageLabels(bookId, f.id);
        if (Array.isArray(lb)) (out.pagelabels = out.pagelabels || {})[bookId + '/' + f.id] = lb;
      }
      (out.files[bookId] = out.files[bookId] || []).push(meta);
    }
    if (window.Covers) {
      out.covers = {};
      window.Covers.entries().forEach(([id, d]) => { out.covers[id] = { img: d, meta: window.Covers.meta(id) }; });
    }
    return out;
  }

  // مقدار ما في السجل من نص (لاختيار الأكمل عند التعارض)
  const weight = f => (f.ocr ? (f.ocrDone || 0) * 1e6 : 0) + (f.indexed ? (f.chars || 1) : 0);

  async function importData(data, onProgress) {
    if (!data || data.format !== EXPORT_FORMAT || typeof data.files !== 'object')
      throw new Error('هذا ليس ملف تصدير من منصة «الباحث العلمي».');
    const res = { books: 0, added: 0, updated: 0, skipped: 0 };
    // الكتب المضافة يدوياً
    const list = custom();
    (data.customBooks || []).forEach(b => {
      if (b && b.id && !byId(b.id)) { list.push(Object.assign({}, b, { builtin: false })); res.books++; }
    });
    Store.set('customBooks', list);

    const entries = [];
    Object.entries(data.files).forEach(([bookId, arr]) => (arr || []).forEach(f => entries.push([bookId, f])));
    let i = 0;
    for (const [bookId, f] of entries) {
      i++; if (onProgress) onProgress(i, entries.length);
      if (!byId(bookId) || !f || !f.id) { res.skipped++; continue; }
      const key = bookId + '/' + f.id;
      const pages = data.ocrpages && data.ocrpages[key];
      const t = data.texts && data.texts[key];
      const map = allFiles();
      const arr = map[bookId] = map[bookId] || [];
      const existing = arr.find(x => x.id === f.id) || arr.find(x => x.name === f.name && x.size === f.size);
      if (existing && WORKING(existing.state)) { res.skipped++; continue; } // لا نكتب فوق ملف قيد العمل
      if (existing && weight(existing) >= weight(f)) { res.skipped++; continue; } // الموجود أكمل أو مساوٍ
      const id = existing ? existing.id : f.id;
      const meta = Object.assign({}, f, { id, importedAt: new Date().toISOString() });
      if (Array.isArray(pages)) {
        await TextDB.put('ocrpages.' + bookId + '.' + id, pages);
        await TextDB.put(textKey(bookId, id), pages.map(x => x || '').join('\f'));
      } else if (typeof t === 'string') {
        await TextDB.put(textKey(bookId, id), t);
      }
      const lb = data.pagelabels && data.pagelabels[key];
      if (Array.isArray(lb)) await TextDB.put(labelsKey(bookId, id), lb);
      if (existing) { Object.keys(existing).forEach(k => delete existing[k]); Object.assign(existing, meta); res.updated++; }
      else { arr.push(meta); res.added++; }
      Store.set('files', map);
    }
    // الأغلفة: تُضاف لما ليس له غلاف فقط
    if (data.covers && window.Covers) {
      for (const [id, c] of Object.entries(data.covers)) {
        if (byId(id) && !window.Covers.get(id) && c && typeof c.img === 'string' && c.img.startsWith('data:image/')) {
          await window.Covers.set(id, c.img, c.meta || null); res.covers = (res.covers || 0) + 1;
        }
      }
    }
    return res;
  }

  return { all, byId, files, allFiles, status, addFile, removeFile, text, addBook, removeBook, SUPPORTED,
           fileById, updateFile, activeJobs, saveText, findSame, isScanned, exportData, importData,
           addRemoteText, pageLabels };
})();
