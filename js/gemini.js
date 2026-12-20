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

  const getKey = () => Store.get(KEY, '');
  const setKey = k => Store.set(KEY, (k || '').trim());
  const getModel = () => Store.get(MODEL, '') || FALLBACK_MODEL;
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
- الكلمة التي لا تستطيع قراءتها بثقة: اكتب مكانها [؟]. وإن قرأتها بشك فاكتبها ثم [؟] بعدها مباشرة.
- الجزء التالف أو المقطوع أو الممسوح: اكتب [...].
- حافظ على ترتيب الأسطر، وكل سطر من المخطوط في سطر مستقل.
- إذا احتوت الصورة على صفحتين متقابلتين فابدأ بالصفحة اليمنى ثم اليسرى، وضع قبل كل منهما: [الصفحة اليمنى] أو [الصفحة اليسرى].
- الحواشي والتعليقات في الهوامش: ضعها بعد نص الصفحة تحت عنوان [حاشية]، كل حاشية في سطر.
- تجاهل الأختام والعلامات المائية وأرقام التصوير الحديثة.
- إن لم يكن في الصورة نص مكتوب فاكتب: [لا يوجد نص].
أخرج النص المنقول فقط، بلا مقدمة ولا شرح.`;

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

  async function generate(parts, { signal, onWait } = {}) {
    const body = { contents: [{ role: 'user', parts }], generationConfig: { temperature: 0 } };
    for (let attempt = 0; ; attempt++) {
      try {
        return textOf(await call(`/models/${encodeURIComponent(getModel())}:generateContent`, { method: 'POST', body, signal }));
      } catch (e) {
        const retriable = e.status === 429 || e.status === 500 || e.status === 503;
        if (!retriable || attempt >= 3) throw e;
        const s = e.status === 429 ? retryDelay(e) : 8 * (attempt + 1);
        if (onWait) onWait(s, attempt + 1);
        await sleep(s * 1000);
        if (signal && signal.aborted) throw new DOMException('aborted', 'AbortError');
      }
    }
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
    return generate([{ inline_data: { mime_type: mime, data: b64 } }, { text: PROMPT_LITERAL }], opts);
  }

  /* تنقيح نص منقول حرفياً (نص فقط، دون صور) */
  async function revise(text, opts = {}) {
    return generate([{ text: PROMPT_REVISED + text }], opts);
  }

  return { getKey, setKey, getModel, setModel, cachedModels, ready, listModels, connect, transcribe, revise, FALLBACK_MODEL };
})();
