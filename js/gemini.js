/* ==========================================================
   الباحث العلمي — قراءة المخطوطات والخط اليدوي عبر Google Gemini
   - اختياري تماماً: يعمل فقط إذا أدخل المستخدم مفتاح API الخاص به (مجاني من Google AI Studio).
   - المفتاح يُحفظ في هذا المتصفح فقط، ويُرسل مباشرة إلى Google (لا يوجد خادم وسيط).
   - الصور تُرسل إلى Google للقراءة؛ في المستوى المجاني قد تستخدم Google المحتوى لتحسين منتجاتها.
   - النموذج يُطلب منه نقل ما يراه فقط، ووضع [؟] لما لا يُقرأ — دون إكمال من الذاكرة.
   ========================================================== */
window.Gemini = (function () {
  const API = 'https://generativelanguage.googleapis.com/v1beta';
  const FALLBACK_MODEL = 'gemini-3.8-flash';
  const KEY = 'geminiKey', MODEL = 'geminiModel', MODELS = 'geminiModels';

  // مفتاح مضمّن اختياري (js/config.js) لنسخة تُجهَّز لشخص آخر؛ مفتاح المستخدم نفسه له الأولوية دائماً
  const CFG = () => window.BAHITH_CONFIG || {};
  const builtInKey = () => String(CFG().geminiKey || '').trim();
  const ownKey = () => Store.get(KEY, '');
  const getKey = () => ownKey() || builtInKey();
  const usingBuiltIn = () => !ownKey() && !!builtInKey();
  const setKey = k => Store.set(KEY, (k || '').trim());
  const getModel = () => Store.get(MODEL, '') || String(CFG().geminiModel || '').trim() || FALLBACK_MODEL;
  const setModel = m => Store.set(MODEL, m || '');
  const cachedModels = () => Store.get(MODELS, []);
  const ready = () => !!getKey();

  const sleep = ms => new Promise(r => setTimeout(r, ms));

  async function call(path, { method = 'GET', body, key = getKey(), signal } = {}) {
    if (!key) throw new Error('لم يُدخل مفتاح Gemini بعد — أضفه من «الإعدادات».');
    let res;
    try {
      res = await fetch(API + path, {
        method, signal,
        headers: Object.assign({ 'x-goog-api-key': key }, body ? { 'Content-Type': 'application/json' } : {}),
        body: body ? JSON.stringify(body) : undefined
      });
    } catch (e) {
      if (e.name === 'AbortError') throw e;
      throw new Error('تعذّر الاتصال بخدمة Gemini — تحقق من الإنترنت.');
    }
    let data = null;
    try { data = await res.json(); } catch (_) { /* ignore */ }
    if (!res.ok) {
      const err = new Error(explain(res.status, data));
      err.status = res.status; err.data = data;
      throw err;
    }
    return data;
  }

  function explain(status, data) {
    const msg = (data && data.error && data.error.message) || '';
    if (status === 400 && /api key/i.test(msg)) return 'مفتاح Gemini غير صالح — انسخه من جديد من Google AI Studio.';
    if (status === 403) return 'المفتاح لا يملك صلاحية لهذه الخدمة (403). تأكد أنه مفتاح Gemini API من Google AI Studio.';
    if (status === 404) return 'النموذج المختار غير متاح لهذا المفتاح — اختر نموذجاً آخر من «الإعدادات».';
    if (status === 429) return 'تجاوزت حد الاستخدام المجاني المؤقت لـ Gemini. انتظر قليلاً أو أكمل غداً.';
    if (status >= 500) return 'خدمة Gemini لا تستجيب الآن (' + status + '). حاول بعد قليل.';
    return 'خطأ من Gemini (' + status + ')' + (msg ? ': ' + msg : '');
  }

  // مدة الانتظار التي تقترحها Google عند تجاوز الحد (RetryInfo) بالثواني
  function retryDelay(err) {
    const d = err && err.data && err.data.error && (err.data.error.details || []).find(x => x.retryDelay);
    const s = d ? parseFloat(d.retryDelay) : NaN;
    return isFinite(s) ? Math.min(Math.max(s, 5), 90) : 30;
  }

  /* قائمة النماذج المتاحة للمفتاح، واختيار الأنسب لقراءة الصور تلقائياً */
  const SKIP = /(image|tts|live|audio|embed|native|veo|imagen|robotics|computer|transcri|decision|aqa|learnlm|gemma|thinking-exp)/i;
  function versionOf(id) { const m = id.match(/gemini-(\d+(?:\.\d+)?)/); return m ? parseFloat(m[1]) : 0; }
  function score(id) {
    let s = versionOf(id) * 10;
    if (/flash/.test(id)) s += 5;
    if (/lite/.test(id)) s -= 3;
    if (/preview|exp/.test(id)) s -= 8;
    if (/latest/.test(id)) s -= 1;
    return s;
  }
  async function listModels(key = getKey()) {
    const data = await call('/models?pageSize=1000', { key });
    const ids = (data.models || [])
      .filter(m => (m.supportedGenerationMethods || []).includes('generateContent'))
      .map(m => m.name.replace(/^models\//, ''))
      .filter(id => /^gemini/.test(id) && !SKIP.test(id))
      .sort((a, b) => score(b) - score(a));
    Store.set(MODELS, ids);
    return ids;
  }

  /* اختبار المفتاح وحفظه: يجلب النماذج ويختار الأفضل إن لم يكن هناك اختيار صالح */
  async function connect(key) {
    const ids = await listModels(key);
    if (!ids.length) throw new Error('المفتاح يعمل لكن لم تظهر نماذج Gemini تقرأ الصور.');
    setKey(key);
    const cur = Store.get(MODEL, '');
    if (!cur || !ids.includes(cur)) setModel(ids[0]);
    return { models: ids, model: getModel() };
  }

  const PROMPT_LITERAL = `أنت ناسخ متخصص في المخطوطات العربية. انقل النص المكتوب في هذه الصورة نقلاً حرفياً كما هو.
القواعد:
- انقل ما تراه في الصورة فقط. لا تُكمل أي نص من ذاكرتك أو من نسخ مطبوعة تعرفها، حتى لو عرفت الكتاب.
- لا تصحح الإملاء ولا تغيّر الرسم القديم (مثل: الصلوة، ثلثة، بغير همز)، ولا تضف تشكيلاً غير موجود.
- صيغ الصلاة والسلام والترضي والترحم والألقاب: انقلها حرفاً بحرف كما كُتبت، ولا تزد فيها ولا تنقص ولا تبدّلها بصيغة أخرى.
- الكلمة التي لا تستطيع قراءتها بثقة: اكتب مكانها [؟]. وإن قرأتها بشك فاكتبها ثم [؟] بعدها مباشرة.
- الجزء التالف أو المقطوع أو الممسوح: اكتب [...].
- حافظ على ترتيب الأسطر، وكل سطر من المخطوط في سطر مستقل.
- إذا احتوت الصورة على صفحتين متقابلتين فابدأ بالصفحة اليمنى ثم اليسرى، وضع قبل كل منهما: [الصفحة اليمنى] أو [الصفحة اليسرى].
- الحواشي والتعليقات في الهوامش: ضعها بعد نص الصفحة تحت عنوان [حاشية]، كل حاشية في سطر.
- تجاهل الأختام والعلامات المائية وأرقام التصوير الحديثة.
- إن لم يكن في الصورة نص مكتوب فاكتب: [لا يوجد نص].
أخرج النص المنقول فقط، بلا مقدمة ولا شرح.`;

  // لنصف صورة مقسومة: صفحة واحدة فقط، وقد يظهر طرف من الصفحة المجاورة عند الحافة
  const PROMPT_SINGLE = PROMPT_LITERAL
    .replace(/- إذا احتوت الصورة على صفحتين متقابلتين[^\n]*\n/, '- هذه صورة صفحة واحدة. قد يظهر عند حافتها طرف أسطر من الصفحة المجاورة: تجاهله ولا تنقل منه شيئاً.\n- لا تخمّن الكلمات ولا تؤلف جُملاً لملء ما لم تقرأه؛ [؟] أفضل من كلمة مخترعة.\n');

  const PROMPT_REVISED = `هذا نقل حرفي لنص عربي من مخطوطة. أعد كتابته «نصاً منقّحاً» وفق القواعد:
- صحّح الإملاء ووحّد الرسم على الإملاء الحديث (الصلوة ← الصلاة، ثلثة ← ثلاثة، الهمزات)، وأضف علامات الترقيم المناسبة.
- لا تغيّر أي كلمة في معناها، ولا تحذف، ولا تضف معلومات أو كلمات ليست في النص.
- أبقِ العلامات [؟] و[...] و[حاشية] و[الصفحة اليمنى]/[الصفحة اليسرى] و[صفحة N] كما هي في مواضعها.
- لا تخمّن الكلمات المجهولة.
أخرج النص المنقّح فقط بلا مقدمة.

النص:
`;

  function textOf(data) {
    const c = data && data.candidates && data.candidates[0];
    if (!c) {
      const br = data && data.promptFeedback && data.promptFeedback.blockReason;
      throw new Error(br ? 'رفض Gemini معالجة الصفحة (' + br + ').' : 'لم يُرجع Gemini أي نص.');
    }
    const t = ((c.content && c.content.parts) || []).filter(p => typeof p.text === 'string' && !p.thought).map(p => p.text).join('');
    if (!t.trim()) {
      if (c.finishReason === 'RECITATION') throw new Error('أوقف Gemini الإجابة لأنها تطابق نصاً منشوراً (RECITATION). جرّب الصفحة مرة أخرى.');
      if (c.finishReason === 'SAFETY') throw new Error('رفض Gemini معالجة الصفحة لأسباب السلامة.');
      throw new Error('لم يُرجع Gemini نصاً لهذه الصفحة (' + (c.finishReason || 'غير معروف') + ').');
    }
    return t.replace(/^```[a-z]*\n?|```$/g, '').trim();
  }

  // إعدادات التوليد حسب جيل النموذج:
  // Gemini 3 فأحدث: درجة الحرارة الافتراضية (خفضها إلى 0 يسبب دوراناً لا ينتهي في هذه النماذج)،
  // تفكير منخفض لسرعة النسخ، ودقة صورة عالية لقراءة الخط اليدوي.
  function configFor(model, minimal) {
    const cfg = { maxOutputTokens: 8192 };
    if (minimal) return cfg;
    if (versionOf(model) >= 3) { cfg.thinkingConfig = { thinkingLevel: 'low' }; cfg.mediaResolution = 'MEDIA_RESOLUTION_HIGH'; }
    else cfg.temperature = 0;
    return cfg;
  }

  const REQUEST_TIMEOUT = 180000; // ٣ دقائق للصفحة الواحدة كحد أقصى

  async function callTimed(model, body, signal, ms = REQUEST_TIMEOUT) {
    const ctl = new AbortController();
    const onAbort = () => ctl.abort();
    if (signal) { if (signal.aborted) ctl.abort(); else signal.addEventListener('abort', onAbort, { once: true }); }
    let timedOut = false;
    const timer = setTimeout(() => { timedOut = true; ctl.abort(); }, ms);
    try {
      return await call(`/models/${encodeURIComponent(model)}:generateContent`, { method: 'POST', body, signal: ctl.signal });
    } catch (e) {
      if (timedOut && !(signal && signal.aborted)) { const err = new Error('تأخر Gemini كثيراً في الرد على هذه الصفحة.'); err.status = 504; throw err; }
      throw e;
    } finally { clearTimeout(timer); if (signal) signal.removeEventListener('abort', onAbort); }
  }

  /* عند ازدحام النموذج المختار: فحص سريع متوازٍ لبقية النماذج (طلب نصي قصير لكل منها)
     واختيار أعلاها ترتيباً مما استجاب فعلاً. */
  async function workingModels(signal, exclude) {
    if (!cachedModels().length) { try { await listModels(); } catch (_) { /* نكمل بما لدينا */ } }
    const cands = cachedModels().filter(m => !exclude.has(m) && !/(pro|customtools|nano|omni|banana)/i.test(m));
    const ok = new Set();
    await Promise.all(cands.map(async m => {
      try {
        await callTimed(m, { contents: [{ role: 'user', parts: [{ text: 'اكتب: نعم' }] }], generationConfig: configFor(m, versionOf(m) < 3) }, signal, 25000);
        ok.add(m);
      } catch (e) { if (e.name === 'AbortError' && signal && signal.aborted) throw e; }
    }));
    return cands.filter(m => ok.has(m));
  }

  async function generate(parts, { signal, onWait, onModel } = {}) {
    let model = getModel();
    const tried = new Set();
    let queue = null; // النماذج المتاحة بعد الفحص، تُجرَّب واحداً بعد الآخر
    let lastErr = null;
    for (;;) {
      const isFallback = queue !== null;
      let minimal = false, moveOn = false;
      for (let attempt = 0; !moveOn; attempt++) {
        const body = { contents: [{ role: 'user', parts }], generationConfig: configFor(model, minimal) };
        try {
          const data = await callTimed(model, body, signal);
          const c = data && data.candidates && data.candidates[0];
          let t = textOf(data);
          if (c && c.finishReason === 'MAX_TOKENS') t += '\n[...انقطع النقل هنا لطول الصفحة]';
          return t;
        } catch (e) {
          if (e.name === 'AbortError') throw e;
          lastErr = e;
          const msg = (e.data && e.data.error && e.data.error.message) || '';
          // إعداد غير مدعوم في هذا النموذج: أعد المحاولة بالإعدادات الدنيا
          if (e.status === 400 && !minimal && /(thinking|media_?resolution|mediaResolution|Unknown name|Invalid JSON)/i.test(msg)) { minimal = true; continue; }
          const overloaded = e.status === 503 || e.status === 500;
          // مزدحم بعد محاولتين، أو غير متاح، أو بطيء جداً، أو بلا حصة مجانية: انتقل إلى نموذج آخر
          if ((overloaded && (attempt >= 1 || isFallback)) || e.status === 404 || e.status === 504 || (e.status === 429 && /limit: 0\b/.test(msg))) { moveOn = true; break; }
          if (!(e.status === 429 || overloaded) || attempt >= 3) throw e;
          const s = e.status === 429 ? retryDelay(e) : 6;
          if (onWait) onWait(s, attempt + 1);
          await sleep(s * 1000);
          if (signal && signal.aborted) throw new DOMException('aborted', 'AbortError');
        }
      }
      tried.add(model);
      if (queue === null) { if (onModel) onModel(null); queue = await workingModels(signal, tried); }
      const next = queue.shift();
      if (!next) break;
      model = next;
      setModel(next); // تذكّر النموذج الذي يستجيب لتذهب الصفحات التالية إليه مباشرة
      if (onModel) onModel(next);
    }
    throw lastErr || new Error('لم يستجب أي نموذج من Gemini.');
  }

  /* قراءة صورة واحدة (dataURL أو Blob) نقلاً حرفياً */
  async function transcribe(image, opts = {}) {
    let mime = 'image/jpeg', b64;
    if (typeof image === 'string') {
      const m = image.match(/^data:([^;]+);base64,(.*)$/);
      if (!m) throw new Error('صيغة الصورة غير صالحة.');
      mime = m[1]; b64 = m[2];
    } else {
      mime = image.type || mime;
      b64 = await new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(String(r.result).split(',')[1]); r.onerror = () => no(r.error); r.readAsDataURL(image); });
    }
    return generate([{ inline_data: { mime_type: mime, data: b64 } }, { text: opts.single ? PROMPT_SINGLE : PROMPT_LITERAL }], opts);
  }

  /* تنقيح نص منقول حرفياً (نص فقط، دون صور) */
  async function revise(text, opts = {}) {
    return generate([{ text: PROMPT_REVISED + text }], opts);
  }

  return { getKey, ownKey, usingBuiltIn, setKey, getModel, setModel, cachedModels, ready, listModels, connect, transcribe, revise, FALLBACK_MODEL };
})();
