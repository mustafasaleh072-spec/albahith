/* ==========================================================
   محرك استخراج النص داخل المتصفح (بلا خادم)
   - PDF نصي : pdf.js — يُستخرج النص صفحةً صفحة.
   - PDF مصوَّر: تعرّف ضوئي محلي مجاني (Tesseract.js، نموذج العربية)
                 صفحةً صفحة، مع حفظ تدريجي واستئناف وبحث جزئي.
   - DOCX     : mammoth — على مراحل.
   الملف لا يغادر جهاز المستخدم. الأدوات ونموذج العربية محفوظة داخل مجلد
   المشروع (vendor/) فتعمل دون إنترنت؛ وإن تعذّر الوصول إليها (مثل فتح
   index.html مباشرة من القرص) تُجلب من CDN احتياطاً.
   ========================================================== */
window.Extractor = (function () {
  // مجلد vendor بجانب مجلد js، أياً كان مكان تشغيل الصفحة
  const VENDOR = new URL('../vendor/', (document.currentScript && document.currentScript.src) || location.href).href;
  const LOCAL_OK = location.protocol === 'http:' || location.protocol === 'https:'; // العمّال لا تعمل من file://
  const CDN = {
    pdf: 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js',
    pdfWorker: 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js',
    mammoth: 'https://cdnjs.cloudflare.com/ajax/libs/mammoth/1.6.0/mammoth.browser.min.js',
    tesseract: 'https://cdn.jsdelivr.net/npm/tesseract.js@5.1.1/dist/tesseract.min.js'
  };
  const LOCAL = {
    pdf: VENDOR + 'pdfjs/pdf.min.js',
    pdfWorker: VENDOR + 'pdfjs/pdf.worker.min.js',
    mammoth: VENDOR + 'mammoth/mammoth.browser.min.js',
    tesseract: VENDOR + 'tesseract/tesseract.min.js',
    tessWorker: VENDOR + 'tesseract/worker.min.js',
    tessCore: VENDOR + 'tesseract/core',   // يختار المحرك نسخة SIMD تلقائياً إن دعمها المعالج
    tessLang: VENDOR + 'tesseract/lang'    // ara.traineddata.gz
  };
  let usingLocal = LOCAL_OK;               // يتحول إلى false إن فشل تحميل النسخة المحلية

  const OCR_TARGET_WIDTH = 1700;           // عرض الصفحة بالبكسل قبل التعرّف
  const OCR_SAVE_EVERY = 8;                // حفظ تدريجي كل N صفحات
  const OCR_WORKERS = Math.min(3, Math.max(1, Math.floor((navigator.hardwareConcurrency || 2) / 2)));

  const listeners = new Set();
  const queue = [];
  const fileRefs = new Map();   // fileId -> File (في الذاكرة طوال الجلسة فقط)
  const pauseFlags = new Set(); // fileId
  let running = false;
  let current = null;

  function on(fn) { listeners.add(fn); return () => listeners.delete(fn); }
  function emit(evt) { listeners.forEach(fn => { try { fn(evt); } catch (e) { console.error(e); } }); }
  const ar = n => Number(n).toLocaleString('ar-EG');

  const scripts = {};
  function loadScript(src) {
    if (!scripts[src]) {
      scripts[src] = new Promise((res, rej) => {
        const s = document.createElement('script');
        s.src = src; s.async = true;
        s.onload = res;
        s.onerror = () => { delete scripts[src]; rej(new Error('تعذّر تحميل أداة الاستخراج — تحقّق من اتصال الإنترنت.')); };
        document.head.appendChild(s);
      });
    }
    return scripts[src];
  }
  // يجرّب النسخة المحلية أولاً ثم CDN
  async function loadLib(key) {
    if (usingLocal) {
      try { await loadScript(LOCAL[key]); return 'local'; }
      catch (e) { console.warn('تعذّر تحميل النسخة المحلية، استخدام CDN:', key); usingLocal = false; }
    }
    await loadScript(CDN[key]); return 'cdn';
  }
  async function ensurePdf() {
    const src = await loadLib('pdf');
    if (!window.pdfjsLib.GlobalWorkerOptions.workerSrc) {
      const w = src === 'local' ? LOCAL.pdfWorker : CDN.pdfWorker;
      // عامل عبر Blob حتى يعمل أيضاً عند فتح index.html مباشرة (file://)
      const blob = new Blob([`importScripts('${w}');`], { type: 'text/javascript' });
      window.pdfjsLib.GlobalWorkerOptions.workerSrc = URL.createObjectURL(blob);
    }
  }
  async function ensureMammoth() { await loadLib('mammoth'); }
  async function ensureTesseract() { await loadLib('tesseract'); }
  // مسارات المحرك ونموذج العربية: محلية إن أمكن، وإلا افتراضيات CDN في Tesseract
  function tessPaths() {
    return usingLocal ? { workerPath: LOCAL.tessWorker, corePath: LOCAL.tessCore, langPath: LOCAL.tessLang } : {};
  }

  /* عمّال التعرّف الضوئي — نموذج العربية يُحمَّل مرة ويخزّنه المتصفح */
  async function createOcrScheduler(count, onLoad) {
    await ensureTesseract();
    const T = window.Tesseract;
    const scheduler = T.createScheduler();
    for (let k = 0; k < count; k++) {
      const worker = await T.createWorker('ara', 1, {
        ...tessPaths(),
        logger: m => { if (k === 0 && onLoad && m.status && typeof m.progress === 'number') onLoad(m); }
      });
      await worker.setParameters({ preserve_interword_spaces: '1' });
      scheduler.addWorker(worker);
    }
    return scheduler;
  }

  async function renderPage(pdf, i) {
    const page = await pdf.getPage(i);
    const v1 = page.getViewport({ scale: 1 });
    const scale = Math.min(3, Math.max(1.2, OCR_TARGET_WIDTH / v1.width));
    const vp = page.getViewport({ scale });
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(vp.width); canvas.height = Math.round(vp.height);
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, canvas.width, canvas.height);
    await page.render({ canvasContext: ctx, viewport: vp }).promise;
    page.cleanup();
    return canvas;
  }

  const cleanOcr = t => String(t || '').replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim();

  class Cancelled extends Error {}
  class Paused extends Error {}

  function makeUpdater(bookId, fileId, t0Ref) {
    return (patch) => {
      if (!Library.fileById(bookId, fileId)) throw new Cancelled(); // أُزيل الملف أثناء العمل
      const p = Object.assign({}, patch);
      if (typeof p.progress === 'number') {
        const elapsed = (performance.now() - t0Ref.t0) / 1000;
        p.elapsed = Math.round(elapsed);
        p.eta = p.progress > 0.02 && p.progress < 1 ? Math.max(1, Math.round(elapsed / p.progress - elapsed)) : null;
      }
      p.updatedAt = Date.now();
      const f = Library.updateFile(bookId, fileId, p);
      emit({ bookId, fileId, file: f });
      return f;
    };
  }

  /* ---------------- المرحلة ١: استخراج الطبقة النصية ---------------- */
  async function runText(job) {
    const { bookId, fileId, file, ext } = job;
    const t0Ref = { t0: performance.now() };
    const update = makeUpdater(bookId, fileId, t0Ref);
    update({ state: 'extracting', phase: 'text', progress: 0.01, stage: 'تحميل أداة الاستخراج…', note: '' });
    let text = '';

    if (ext === 'pdf') {
      await ensurePdf();
      update({ progress: 0.03, stage: 'قراءة الملف…' });
      const pdf = await window.pdfjsLib.getDocument({ data: await file.arrayBuffer() }).promise;
      const n = pdf.numPages;
      update({ progress: 0.05, pagesTotal: n, pagesDone: 0, stage: `تم فتح الملف: ${ar(n)} صفحة` });
      const pages = [];
      let lastEmit = 0;
      for (let i = 1; i <= n; i++) {
        const page = await pdf.getPage(i);
        const tc = await page.getTextContent();
        pages.push(tc.items.map(it => (it.str || '') + (it.hasEOL ? '\n' : ' ')).join('').replace(/[ \t]+\n/g, '\n'));
        page.cleanup();
        const now = performance.now();
        if (now - lastEmit > 120 || i === n) {
          lastEmit = now;
          update({ pagesDone: i, progress: 0.05 + 0.9 * (i / n), stage: `استخراج الصفحة ${ar(i)} من ${ar(n)}` });
        }
      }
      pdf.destroy();
      text = pages.join('\f'); // فاصل الصفحات يُستخدم لتحديد رقم الصفحة في نتائج البحث
    } else {
      await ensureMammoth();
      update({ progress: 0.15, stage: 'قراءة الملف…' });
      const buf = await file.arrayBuffer();
      update({ progress: 0.35, stage: 'تحليل محتوى المستند…' });
      const res = await window.mammoth.extractRawText({ arrayBuffer: buf });
      text = res.value || '';
      update({ progress: 0.9, stage: 'تجهيز النص…' });
    }

    update({ progress: 0.97, stage: 'حفظ النص وفهرسته…' });
    const meaningful = text.replace(/[\s\f]/g, '').length;
    if (meaningful < 20) {
      if (ext === 'pdf') {
        // ملف مصوَّر: نعرض على المستخدم التعرّف الضوئي بدل الفشل
        const f = Library.fileById(bookId, fileId);
        update({ state: 'needs-ocr', scanned: true, progress: 0, stage: '', eta: null, ocrDone: 0,
          note: `ملف مصوَّر (${ar(f.pagesTotal || 0)} صفحة بلا طبقة نصية). يمكن تحويله إلى نص بالتعرّف الضوئي المحلي.` });
        emit({ bookId, fileId, done: true, needsOcr: true });
        return;
      }
      update({ state: 'failed', progress: 1, stage: '', eta: null, note: 'لم يُعثر على نص قابل للاستخراج في المستند.' });
      emit({ bookId, fileId, done: true, ok: false });
      return;
    }
    await saveOrFail(update, bookId, fileId, text);
    update({ state: 'done', progress: 1, indexed: true, chars: text.length, stage: '', eta: null,
      note: 'اكتمل استخراج النص وفُهرس للبحث.' + (ext === 'pdf' ? ' قد يختلف ترتيب الكلمات العربية في بعض ملفات PDF حسب طريقة إنشائها.' : '') });
    emit({ bookId, fileId, done: true, ok: true });
  }

  async function saveOrFail(update, bookId, fileId, text) {
    try { await Library.saveText(bookId, fileId, text); }
    catch (e) {
      if (!Library.fileById(bookId, fileId)) throw new Cancelled();
      update({ state: 'failed', progress: 1, stage: '', eta: null,
        note: TextDB.isQuotaError(e)
          ? 'مساحة القرص المتاحة للمتصفح ممتلئة. أفرغ بعض المساحة أو احذف كتباً غير مستخدمة ثم أعد المحاولة.'
          : 'تعذّر حفظ النص: ' + (e.message || e) });
      emit({ bookId, fileId, done: true, ok: false });
      throw new Cancelled();
    }
  }

  /* ---------------- المرحلة ٢: التعرّف الضوئي (OCR) ---------------- */
  async function runOcr(job) {
    const { bookId, fileId, file } = job;
    const t0Ref = { t0: performance.now() };
    const update = makeUpdater(bookId, fileId, t0Ref);
    const meta0 = Library.fileById(bookId, fileId);
    let scheduler = null, pdf = null;
    const pagesKey = 'ocrpages.' + bookId + '.' + fileId;

    try {
      update({ state: 'extracting', phase: 'ocr', progress: 0.001, stage: 'تحميل أداة التعرّف الضوئي…', note: '', eta: null });
      await ensurePdf();
      pdf = await window.pdfjsLib.getDocument({ data: await file.arrayBuffer() }).promise;
      const n = pdf.numPages;
      const from = Math.max(1, Math.min(n, job.from || 1));
      const to = Math.max(from, Math.min(n, job.to || n));

      let pages = (await TextDB.get(pagesKey).catch(() => null)) || null;
      if (!Array.isArray(pages) || pages.length !== n) pages = new Array(n).fill(null);
      const todo = [];
      for (let i = from; i <= to; i++) if (pages[i - 1] == null) todo.push(i);
      const doneBefore = pages.filter(x => x != null).length;

      update({ pagesTotal: n, ocrDone: doneBefore, ocrFrom: from, ocrTo: to,
        stage: 'تحميل نموذج اللغة العربية (أول مرة فقط)…' });

      if (!todo.length) {
        update({ state: 'done', progress: 1, stage: '', eta: null });
        emit({ bookId, fileId, done: true, ok: true });
        return;
      }

      scheduler = await createOcrScheduler(OCR_WORKERS, m => {
        const pctTxt = Math.round(m.progress * 100);
        if (/loading|initializ/i.test(m.status)) update({ stage: `تجهيز نموذج العربية… ${ar(pctTxt)}٪` });
      });

      // نبدأ عدّ الوقت من أول صفحة فعلية لتقدير أدق للمتبقي
      t0Ref.t0 = performance.now();
      let done = 0, sinceSave = 0, saving = Promise.resolve();
      const total = todo.length;

      const persist = async (final) => {
        const joined = pages.map(x => x || '').join('\f');
        await TextDB.put(pagesKey, pages);
        await saveOrFail(update, bookId, fileId, joined);
        const count = pages.filter(x => x != null).length;
        update({ indexed: joined.replace(/[\s\f]/g, '').length > 0, ocr: true, ocrDone: count, chars: joined.length,
          ...(final ? {} : { stage: `حُفظ تقدّمك (${ar(count)} صفحة قابلة للبحث الآن)` }) });
      };

      let next = 0;
      const worker = async () => {
        while (next < todo.length) {
          if (pauseFlags.has(fileId)) return;
          if (!Library.fileById(bookId, fileId)) throw new Cancelled();
          const i = todo[next++];
          const canvas = await renderPage(pdf, i);
          const { data } = await scheduler.addJob('recognize', canvas);
          canvas.width = canvas.height = 0;
          pages[i - 1] = cleanOcr(data.text);
          done++; sinceSave++;
          const all = doneBefore + done;
          update({ progress: done / total, ocrDone: all,
            stage: `التعرّف على الصفحة ${ar(i)} — أُنجز ${ar(done)} من ${ar(total)} في هذه الجلسة` });
          if (sinceSave >= OCR_SAVE_EVERY) { sinceSave = 0; saving = saving.then(() => persist(false)); await saving; }
        }
      };
      await Promise.all(Array.from({ length: OCR_WORKERS }, worker));
      await saving;
      await persist(true);

      const count = pages.filter(x => x != null).length;
      if (pauseFlags.has(fileId)) {
        pauseFlags.delete(fileId);
        update({ state: 'paused', stage: '', eta: null,
          note: `أُوقف مؤقتاً بعد التعرّف على ${ar(count)} من ${ar(n)} صفحة. الصفحات المنجزة قابلة للبحث.` });
        emit({ bookId, fileId, done: true, paused: true });
        return;
      }
      update({ state: 'done', progress: 1, stage: '', eta: null,
        note: count >= n
          ? `اكتمل التعرّف الضوئي على جميع الصفحات (${ar(n)}). النص آلي وقد يحتوي أخطاء — راجع الأصل عند الاقتباس.`
          : `تم التعرّف على ${ar(count)} من ${ar(n)} صفحة وهي قابلة للبحث. يمكنك متابعة بقية الصفحات.` });
      emit({ bookId, fileId, done: true, ok: true });
    } finally {
      pauseFlags.delete(fileId);
      if (scheduler) { try { await scheduler.terminate(); } catch (e) {} }
      if (pdf) { try { pdf.destroy(); } catch (e) {} }
      void meta0;
    }
  }

  async function run(job) {
    current = job;
    try {
      if (job.type === 'ocr') await runOcr(job); else await runText(job);
    } catch (e) {
      if (e instanceof Cancelled) return;
      console.error(e);
      try {
        Library.updateFile(job.bookId, job.fileId, { state: job.type === 'ocr' ? 'paused' : 'failed', progress: 1, stage: '', eta: null,
          note: (job.type === 'ocr' ? 'توقف التعرّف الضوئي بسبب خطأ: ' : 'تعذّر الاستخراج: ') + (e.message || 'خطأ غير معروف') });
      } catch (_) { /* أُزيل الملف */ }
      emit({ bookId: job.bookId, fileId: job.fileId, done: true, ok: false });
    } finally { current = null; }
  }

  let persistAsked = false;
  async function pump() {
    if (running) return;
    running = true;
    if (!persistAsked) { persistAsked = true; TextDB.requestPersist(); } // حماية النصوص من الحذف التلقائي
    while (queue.length) await run(queue.shift());
    running = false;
  }

  function enqueue(bookId, fileId, file) {
    const ext = (file.name.split('.').pop() || '').toLowerCase();
    fileRefs.set(fileId, file);
    queue.push({ type: 'text', bookId, fileId, file, ext });
    emit({ bookId, fileId, file: Library.fileById(bookId, fileId) });
    pump();
  }

  /* ربط ملف أُعيدت إضافته بسجله السابق (للاستئناف بعد إغلاق الصفحة) */
  function attach(fileId, file) { fileRefs.set(fileId, file); }
  function hasFile(fileId) { return fileRefs.has(fileId); }

  function startOcr(bookId, fileId, { from, to } = {}) {
    const file = fileRefs.get(fileId);
    if (!file) return { ok: false, reason: 'أعد إضافة الملف نفسه أولاً (الملف غير محمّل في هذه الجلسة).' };
    if (queue.some(j => j.fileId === fileId) || (current && current.fileId === fileId)) return { ok: false, reason: 'الملف قيد المعالجة بالفعل.' };
    Library.updateFile(bookId, fileId, { state: 'queued', phase: 'ocr', progress: 0, stage: 'في قائمة الانتظار…', ocrFrom: from, ocrTo: to, note: '' });
    queue.push({ type: 'ocr', bookId, fileId, file, from, to });
    emit({ bookId, fileId, file: Library.fileById(bookId, fileId) });
    pump();
    return { ok: true };
  }

  function pause(fileId) {
    if (current && current.fileId === fileId && current.type === 'ocr') { pauseFlags.add(fileId); return true; }
    return false;
  }

  /* تعرّف ضوئي على صورة واحدة (لقسم تحويل الكتابة اليدوية) */
  async function ocrImage(source, onProgress) {
    await ensureTesseract();
    const worker = await window.Tesseract.createWorker('ara', 1, {
      ...tessPaths(),
      logger: m => { if (onProgress && typeof m.progress === 'number') onProgress(m); }
    });
    try {
      await worker.setParameters({ preserve_interword_spaces: '1' });
      const { data } = await worker.recognize(source);
      return { text: cleanOcr(data.text), confidence: data.confidence };
    } finally { await worker.terminate(); }
  }
  async function pdfPagesToCanvases(file, maxPages, onPage) {
    await ensurePdf();
    const pdf = await window.pdfjsLib.getDocument({ data: await file.arrayBuffer() }).promise;
    const n = Math.min(pdf.numPages, maxPages);
    const out = [];
    for (let i = 1; i <= n; i++) { out.push(await renderPage(pdf, i)); if (onPage) onPage(i, n, pdf.numPages); }
    pdf.destroy();
    return { canvases: out, total: n };
  }

  /* صورة غلاف من صفحة في ملف PDF (الأولى افتراضياً) — JPEG مصغّر يُحفظ محلياً */
  async function pdfPageCount(file) {
    await ensurePdf();
    const pdf = await window.pdfjsLib.getDocument({ data: await file.arrayBuffer() }).promise;
    const n = pdf.numPages; pdf.destroy(); return n;
  }
  /* صورة صفحة واحدة بدقة عالية (لإرسالها إلى قارئ المخطوطات) */
  async function pdfPageCanvas(file, pageNo, maxSide = 2400) {
    await ensurePdf();
    const pdf = await window.pdfjsLib.getDocument({ data: await file.arrayBuffer() }).promise;
    try {
      const page = await pdf.getPage(pageNo);
      const v1 = page.getViewport({ scale: 1 });
      const vp = page.getViewport({ scale: Math.min(6, maxSide / Math.max(v1.width, v1.height)) });
      const c = document.createElement('canvas');
      c.width = Math.round(vp.width); c.height = Math.round(vp.height);
      const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height);
      await page.render({ canvasContext: g, viewport: vp }).promise;
      const t = trimWhite(c);
      if (t !== c) c.width = 0;
      return t;
    } finally { pdf.destroy(); }
  }
  async function pdfPageImage(file, pageNo, maxSide = 2400, quality = 0.9) {
    const c = await pdfPageCanvas(file, pageNo, maxSide);
    const url = c.toDataURL('image/jpeg', quality); c.width = 0; return url;
  }

  /* هل الصورة صفحتان متقابلتان؟ (أعرض من طولها بوضوح) */
  const looksLikeSpread = c => c.width > c.height * 1.15;

  /* تقسيم صورة صفحتين متقابلتين عند خط الكعب: يبحث في الثلث الأوسط عن العمود الأقل حبراً.
     يعيد [اليمنى، اليسرى] — العربية تُقرأ من اليمين — كصور JPEG، كل نصف بحجمه الكامل. */
  function splitSpread(c, quality = 0.9) {
    const w = c.width, h = c.height;
    const sw = 400, sh = Math.max(1, Math.round(h * sw / w));
    const s = document.createElement('canvas'); s.width = sw; s.height = sh;
    const sg = s.getContext('2d'); sg.drawImage(c, 0, 0, sw, sh);
    const d = sg.getImageData(0, 0, sw, sh).data;
    // نسبة البكسلات الداكنة في كل عمود (نتجاهل ٨٪ من الأعلى والأسفل: حواف التصوير)
    const y0 = Math.floor(sh * 0.08), y1 = Math.ceil(sh * 0.92);
    const ink = new Float32Array(sw);
    for (let x = 0; x < sw; x++) {
      let n = 0;
      for (let y = y0; y < y1; y++) { const i = (y * sw + x) * 4; if (d[i] + d[i + 1] + d[i + 2] < 360) n++; }
      ink[x] = n / Math.max(1, y1 - y0);
    }
    const a = Math.floor(sw * 0.35), b = Math.ceil(sw * 0.65), r = 4;
    let best = Math.round(sw / 2), bestV = Infinity;
    for (let x = a; x <= b; x++) {
      let v = 0; for (let k = -r; k <= r; k++) v += ink[Math.max(0, Math.min(sw - 1, x + k))];
      v += Math.abs(x - sw / 2) / sw * 0.4;   // تفضيل بسيط للمنتصف عند التساوي
      if (v < bestV) { bestV = v; best = x; }
    }
    const cut = Math.round(best * w / sw), pad = Math.round(w * 0.01);
    const crop = (x, cw) => {
      const o = document.createElement('canvas'); o.width = cw; o.height = h;
      o.getContext('2d').drawImage(c, x, 0, cw, h, 0, 0, cw, h);
      const t = trimWhite(o); const url = t.toDataURL('image/jpeg', quality); o.width = 0; if (t !== o) t.width = 0; return url;
    };
    const right = crop(Math.max(0, cut - pad), w - Math.max(0, cut - pad));
    const left = crop(0, Math.min(w, cut + pad));
    s.width = 0;
    return [right, left];
  }
  // قص الهوامش البيضاء الكبيرة (صفحات المخطوطات المصوّرة كثيراً ما تشغل جزءاً من الصفحة فقط)
  function trimWhite(c) {
    const g = c.getContext('2d'), { width: w, height: h } = c;
    const step = Math.max(1, Math.floor(Math.max(w, h) / 600));
    const d = g.getImageData(0, 0, w, h).data;
    let x0 = w, y0 = h, x1 = -1, y1 = -1;
    for (let y = 0; y < h; y += step) for (let x = 0; x < w; x += step) {
      const i = (y * w + x) * 4;
      if (d[i] + d[i + 1] + d[i + 2] < 690) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
    }
    if (x1 < 0) return c;
    const pad = step * 4;
    x0 = Math.max(0, x0 - pad); y0 = Math.max(0, y0 - pad); x1 = Math.min(w, x1 + pad); y1 = Math.min(h, y1 + pad);
    if ((x1 - x0) * (y1 - y0) > w * h * 0.85) return c;
    const o = document.createElement('canvas'); o.width = x1 - x0; o.height = y1 - y0;
    o.getContext('2d').drawImage(c, x0, y0, o.width, o.height, 0, 0, o.width, o.height);
    return o;
  }

  async function renderCover(file, pageNo = 1, width = 420) {
    await ensurePdf();
    const pdf = await window.pdfjsLib.getDocument({ data: await file.arrayBuffer() }).promise;
    try {
      const n = Math.max(1, Math.min(pdf.numPages, pageNo));
      const page = await pdf.getPage(n);
      const v1 = page.getViewport({ scale: 1 });
      const vp = page.getViewport({ scale: width / v1.width });
      const c = document.createElement('canvas');
      c.width = Math.round(vp.width); c.height = Math.round(vp.height);
      const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height);
      await page.render({ canvasContext: g, viewport: vp }).promise;
      const url = c.toDataURL('image/jpeg', 0.82);
      c.width = 0;
      return { dataUrl: url, page: n, pages: pdf.numPages };
    } finally { pdf.destroy(); }
  }
  const getFile = fileId => fileRefs.get(fileId) || null;

  return { enqueue, attach, hasFile, startOcr, pause, ocrImage, pdfPagesToCanvases, pdfPageCount, pdfPageImage, pdfPageCanvas, looksLikeSpread, splitSpread, renderCover, getFile, on,
           isBusy: () => running || queue.length > 0, OCR_WORKERS };
})();
