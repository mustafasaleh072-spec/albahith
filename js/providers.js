/* ==========================================================
   طبقة المزوّدات (Providers)
   كل مصدر بحث أو خدمة خارجية له واجهة موحدة، بحيث يُستبدل
   المزوّد التجريبي بمزوّد حقيقي لاحقاً دون تغيير الواجهة.

   الواجهة الموحدة لمزوّد البحث:
     search({ q, mode, filters }) -> Promise<{ demo, results[], notice? }>
     كل نتيجة: { kind:'quote'|'book', text, html, book, author,
                 volume, page, location, edition, subject, source, demo, bookId? }

   ملاحظة مهمة: لا يوجد هنا أي اتصال بموقع المكتبة الشاملة.
   لا API غير رسمي ولا Web Scraping. التكامل الرسمي يُفعّل فقط
   بعد الحصول على صلاحية API رسمية (انظر ShamelaApiProvider).
   ========================================================== */
window.Providers = (function () {
  const CONFIG = {
    shamela: {
      mode: 'openiti',                    // 'openiti' (مدوّنة مفتوحة) | 'official' (بعد صلاحية API من الشاملة)
      officialSite: 'https://shamela.ws/',
      apiBase: null,                      // يُملأ بعد الحصول على صلاحية رسمية
      apiKey: null
    },
    ocr: { engine: null },                // مستقبلاً: محرك OCR عربي (محلي أو سحابي بموافقة المستخدم)
    ai: { provider: 'none' }              // 'none' | 'openai' | 'claude' | 'local'
  };

  const MODE_LABELS = {
    literal: 'بحث حرفي', words: 'بحث بالكلمات', semantic: 'بحث دلالي',
    author: 'بحث باسم المؤلف', title: 'بحث باسم الكتاب'
  };

  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const wait = ms => new Promise(r => setTimeout(r, ms));
  const loc = (v, p) => [v ? 'ج ' + v : null, p ? 'ص ' + p : null].filter(Boolean).join('، ') || null;

  /* إبراز المطابقات: يعمل على النص الخام ثم يهرّب الأجزاء */
  function highlight(raw, regexes) {
    const ranges = [];
    regexes.filter(Boolean).forEach(re => {
      re.lastIndex = 0; let m;
      while ((m = re.exec(raw)) !== null) {
        if (!m[0].length) { re.lastIndex++; continue; }
        ranges.push([m.index, m.index + m[0].length]);
      }
    });
    ranges.sort((a, b) => a[0] - b[0]);
    let out = '', pos = 0;
    ranges.forEach(([s, e]) => {
      if (s < pos) return;
      out += esc(raw.slice(pos, s)) + '<mark>' + esc(raw.slice(s, e)) + '</mark>';
      pos = e;
    });
    return out + esc(raw.slice(pos));
  }

  /* ---------------- المكتبة الشاملة: مزوّد تجريبي ---------------- */
  class DemoShamelaProvider {
    get isDemo() { return true; }
    facets() {
      const c = window.APP_DATA.demoShamelaCatalog;
      const uniq = k => [...new Set(c.map(x => x[k]))];
      return { authors: uniq('author'), books: uniq('book'), subjects: uniq('subject') };
    }
    async search({ q, mode, filters = {} }) {
      await wait(380); // محاكاة زمن الاستجابة
      let items = window.APP_DATA.demoShamelaCatalog.filter(x =>
        (!filters.author || x.author === filters.author) &&
        (!filters.book || x.book === filters.book) &&
        (!filters.subject || x.subject === filters.subject));
      const query = String(q || '').trim();

      if (mode === 'title' || mode === 'author') {
        return {
          demo: true,
          notice: 'في التكامل الرسمي ستُعرض الكتب المطابقة فعلياً لاسم ' + (mode === 'title' ? 'الكتاب' : 'المؤلف') + ' المُدخل.',
          results: items.map(x => ({
            kind: 'book', demo: true, source: 'shamela', book: x.book, author: x.author,
            subject: x.subject, edition: x.edition, volume: x.volume, page: x.page
          }))
        };
      }

      const templates = {
        literal: q2 => `هذا نص توضيحي يبيّن كيف تظهر العبارة المطابقة حرفياً «${q2}» داخل الاقتباس مع إبرازها، وليس نصاً من أي كتاب.`,
        words: q2 => `نص توضيحي لنتيجة بحث بالكلمات: تُبرز هنا كلمات البحث (${q2}) أينما وردت في المقطع وبأي ترتيب. هذا المقطع ليس من أي كتاب.`,
        semantic: q2 => `نص توضيحي لنتيجة بحث دلالي: يُعرض مقطع قريب في المعنى من «${q2}» حتى لو لم يتضمن ألفاظه. هذا المقطع ليس من أي كتاب.`
      };
      const tpl = templates[mode] || templates.words;
      const words = mode === 'literal' ? [query] : query.split(/\s+/).filter(w => w.length > 1);
      const res = items.map((x, i) => {
        const text = tpl(query);
        return {
          kind: 'quote', demo: true, source: 'shamela', text,
          html: mode === 'semantic' ? esc(text) : highlight(text, words.map(w => window.ArabicText.regex(w))),
          book: x.book, author: x.author, subject: x.subject,
          volume: x.volume, page: x.page, location: loc(x.volume, x.page), edition: x.edition,
          id: 'demo-' + i + '-' + Date.now().toString(36)
        };
      });
      return { demo: true, results: res };
    }
  }

  /* ---------------- المكتبة الشاملة: مزوّد رسمي (مستقبلاً) ---------------- */
  class ShamelaApiProvider {
    constructor(cfg) { this.cfg = cfg; }
    get isDemo() { return false; }
    facets() { return { authors: [], books: [], subjects: [] }; }
    async search(/* { q, mode, filters } */) {
      if (!this.cfg.apiBase || !this.cfg.apiKey) {
        throw new Error('التكامل الرسمي مع المكتبة الشاملة غير مفعّل: يتطلب صلاحية API رسمية.');
      }
      // مستقبلاً: fetch(`${this.cfg.apiBase}/search?...`, { headers: { Authorization: ... } })
      // ثم تحويل الاستجابة إلى صيغة النتيجة الموحدة أعلاه.
      throw new Error('لم يُنفّذ بعد.');
    }
  }

  /* ---------------- المكتبة الخاصة: بحث حقيقي في نصوص TXT المضافة ---------------- */
  class PrivateLibraryProvider {
    get isDemo() { return false; }
    async search({ q, mode, filters = {} }) {
      await wait(120);
      const query = String(q || '').trim();
      const N = window.ArabicText.norm;
      let books = window.Library.all();
      if (filters.bookId) books = books.filter(b => b.id === filters.bookId);

      if (mode === 'title' || mode === 'author') {
        const nq = N(query);
        const hits = books.filter(b => N(mode === 'title' ? b.title : (b.author + ' ' + (b.authorFull || ''))).includes(nq));
        return {
          demo: false,
          results: hits.map(b => ({
            kind: 'book', demo: false, source: 'private', bookId: b.id, book: b.title,
            author: b.author, subject: b.subject, status: window.Library.status(b.id)
          }))
        };
      }

      if (mode === 'semantic') {
        return {
          demo: false, results: [],
          notice: 'البحث الدلالي في المكتبة الخاصة غير متاح في النموذج الأولي؛ يتطلب نموذج تضمين (Embeddings) محلياً أو سحابياً بموافقتك.'
        };
      }

      const searchable = books.filter(b => window.Library.files(b.id).some(f => f.indexed));
      const notSearchable = books.length - searchable.length;
      const res = [];
      const words = mode === 'literal' ? [query] : query.split(/\s+/).filter(Boolean);
      const regs = words.map(w => window.ArabicText.regex(w, 'i'));
      const regsG = words.map(w => window.ArabicText.regex(w, 'gi'));

      outer:
      for (const b of searchable) {
        for (const f of window.Library.files(b.id).filter(x => x.indexed)) {
          let t = '';
          try { t = (await window.Library.text(b.id, f.id)) || ''; }
          catch (e) { console.warn('تعذّرت قراءة نص', f.name, e); continue; }
          const pages = t.split('\f');
          let labels = null;
          if (f.source === 'openiti') { try { labels = await window.Library.pageLabels(b.id, f.id); } catch (e) {} }
          for (let pi = 0; pi < pages.length; pi++) {
          const lines = pages[pi].split(/\r?\n/);
          for (let i = 0; i < lines.length; i++) {
            const line = lines[i];
            if (!line.trim()) continue;
            if (!regs.every(r => r && r.test(line))) continue;
            let snippet = line, prefix = '', suffix = '';
            if (line.length > 420) {
              const m = regs[0].exec(line);
              const s = Math.max(0, (m ? m.index : 0) - 160);
              snippet = line.slice(s, s + 420);
              prefix = s > 0 ? '… ' : ''; suffix = s + 420 < line.length ? ' …' : '';
            }
            res.push({
              kind: 'quote', demo: false, source: 'private', bookId: b.id, ocr: !!f.ocr,
              openiti: f.source === 'openiti' ? f.openiti : null,
              text: prefix + snippet + suffix,
              html: esc(prefix) + highlight(snippet, regsG) + esc(suffix),
              book: b.title, author: b.author, subject: b.subject,
              location: labels && labels[pi]
                ? labels[pi] + ' (حسب ترقيم الطبعة)'
                : (pages.length > 1 ? 'صفحة الملف ' + (pi + 1).toLocaleString('ar-EG') + '، ' : '') +
                  'السطر ' + (i + 1).toLocaleString('ar-EG') + ' — ملف: ' + f.name,
              edition: f.source === 'openiti' ? (f.openiti.edition || null) : null,
              id: b.id + '-' + f.id + '-' + pi + '-' + i
            });
            if (res.length >= 200) break outer;
          }
          }
        }
      }
      let notice = null;
      if (notSearchable > 0) {
        notice = `يشمل البحث النصي الكتب التي اكتمل استخراج نص ملفاتها فقط. ${notSearchable.toLocaleString('ar-EG')} من ${books.length.toLocaleString('ar-EG')} كتب غير قابلة للبحث بعد لأن ملفاتها لم تُضف أو لم يُستخرج نصها.`;
      }
      return { demo: false, results: res, notice };
    }
  }

  /* ---------------- OCR والذكاء الاصطناعي: واجهات مستقبلية ---------------- */
  const OcrProvider = {
    isAvailable: () => false,
    async extract(/* file, { mode: 'literal'|'revised' } */) {
      throw new Error('تحويل الكتابة اليدوية (OCR) غير مفعّل في النموذج الأولي.');
    }
  };
  const AiProvider = {
    isAvailable: () => false,
    // التحليل يُبنى حصراً على النصوص المنقولة المعروضة، مع معايير معلنة، دون ترجيح مذهبي.
    async analyzeComparison(/* items, topic */) {
      throw new Error('التحليل بالذكاء الاصطناعي غير مفعّل في النموذج الأولي.');
    }
  };

  // المكتبة السحابية: مزوّد OpenITI الحقيقي (js/cloud.js). المزوّد التوضيحي باقٍ احتياطاً فقط،
  // ومزوّد الشاملة الرسمي يُفعّل عند الحصول على صلاحية API (mode: 'official').
  const shamela = CONFIG.shamela.mode === 'official'
    ? new ShamelaApiProvider(CONFIG.shamela)
    : (window.Cloud ? window.Cloud.provider : new DemoShamelaProvider());

  const privateLib = new PrivateLibraryProvider();
  // جميع المصادر: المكتبة الخاصة + المكتبة السحابية معاً، والنتائج مدموجة (مكتبتك أولاً)
  const all = {
    isDemo: false,
    async search(args) {
      const [a, b] = await Promise.allSettled([privateLib.search(args), shamela.search(args)]);
      const res = [], notes = [];
      if (a.status === 'fulfilled') { res.push(...(a.value.results || [])); if (a.value.notice) notes.push('المكتبة الخاصة: ' + a.value.notice); }
      else notes.push('تعذّر البحث في المكتبة الخاصة: ' + (a.reason && a.reason.message || a.reason));
      if (b.status === 'fulfilled') { res.push(...(b.value.results || [])); if (b.value.notice) notes.push('المكتبة السحابية: ' + b.value.notice); }
      else notes.push('تعذّر البحث في المكتبة السحابية: ' + (b.reason && b.reason.message || b.reason));
      return { demo: false, results: res, notice: notes.join(' — ') || null };
    }
  };

  return {
    CONFIG, MODE_LABELS, highlight,
    shamela, all,
    private: privateLib,
    ocr: OcrProvider,
    ai: AiProvider
  };
})();
