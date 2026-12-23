/* ==========================================================
   الباحث العلمي — منطق الواجهة (Single Page App بلا خادم)
   التوجيه عبر الرابط: #/home  #/search  #/shamela  #/library
   #/book/<id>  #/compare  #/ocr  #/settings
   ========================================================== */
(function () {
  'use strict';

  /* ---------------- أدوات عامة ---------------- */
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const fmt = n => Number(n).toLocaleString('ar-EG');
  const N = s => window.ArabicText.norm(s);
  const view = $('#view');
  const P = window.Providers;

  const fmtBytes = b => {
    if (b < 1024) return fmt(b) + ' بايت';
    if (b < 1048576) return fmt((b / 1024).toFixed(1)) + ' ك.ب';
    return fmt((b / 1048576).toFixed(1)) + ' م.ب';
  };
  const fmtDur = s => {
    s = Math.max(0, Math.round(s));
    if (s < 60) return fmt(s) + ' ثانية';
    const m = Math.floor(s / 60), r = s % 60;
    if (m < 60) return `${fmt(m)} دقيقة${r ? ` و${fmt(r)} ثانية` : ''}`;
    return `${fmt(Math.floor(m / 60))} ساعة و${fmt(m % 60)} دقيقة`;
  };
  const fmtDate = iso => new Date(iso).toLocaleDateString('ar-EG', { year: 'numeric', month: 'long', day: 'numeric' });

  /* ---------------- الأيقونات (خطوط بسيطة) ---------------- */
  const I = {
    home: '<path d="M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/>',
    search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>',
    cloud: '<path d="M7 18a4.5 4.5 0 0 1-.6-8.96A6 6 0 0 1 18 8.6 4 4 0 0 1 17.5 18z"/>',
    books: '<path d="M4 4h4v16H4zM10 4h4v16h-4z"/><path d="m16 5.2 3.4-.9 2.6 15.4-3.4.9z"/>',
    compare: '<rect x="3" y="4" width="7" height="16" rx="1.2"/><rect x="14" y="4" width="7" height="16" rx="1.2"/><path d="M6 8h1M17 8h1M6 11h1M17 11h1"/>',
    pen: '<path d="M4 20h4L19 9l-4-4L4 16z"/><path d="m13.5 6.5 4 4"/>',
    settings: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.6 1.6 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.6 1.6 0 0 0-1.8-.3 1.6 1.6 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.6 1.6 0 0 0-1-1.5 1.6 1.6 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.6 1.6 0 0 0 .3-1.8 1.6 1.6 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.6 1.6 0 0 0 1.5-1 1.6 1.6 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.6 1.6 0 0 0 1.8.3H9a1.6 1.6 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.6 1.6 0 0 0 1 1.5 1.6 1.6 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.6 1.6 0 0 0-.3 1.8V9a1.6 1.6 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.6 1.6 0 0 0-1.5 1z"/>',
    menu: '<path d="M4 6h16M4 12h16M4 18h16"/>',
    moon: '<path d="M20 14.5A8 8 0 0 1 9.5 4 8 8 0 1 0 20 14.5z"/>',
    sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M2 12h2M20 12h2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
    upload: '<path d="M12 15V4M7.5 8.5 12 4l4.5 4.5"/><path d="M4 15v4a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-4"/>',
    file: '<path d="M14 3H6a1 1 0 0 0-1 1v16a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V8z"/><path d="M14 3v5h5"/>',
    folder: '<path d="M3 6a1 1 0 0 1 1-1h5l2 2h9a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1z"/>',
    drive: '<path d="M8.5 3.5h7l6 10.5-3.5 6h-12L2.5 14z"/><path d="m8.5 3.5 6.5 11H2.5M15.5 3.5 9 14.5M21.5 14H9.5L6 20"/>',
    external: '<path d="M14 4h6v6M20 4l-9 9"/><path d="M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5"/>',
    copy: '<rect x="8" y="8" width="12" height="12" rx="1.5"/><path d="M16 8V5a1 1 0 0 0-1-1H5a1 1 0 0 0-1 1v10a1 1 0 0 0 1 1h3"/>',
    info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 7.8h.01"/>',
    shield: '<path d="M12 3 4.5 6v6c0 4.4 3.2 8.2 7.5 9 4.3-.8 7.5-4.6 7.5-9V6z"/><path d="m9 12 2 2 4-4"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    x: '<path d="M6 6l12 12M18 6 6 18"/>',
    chevR: '<path d="m9 6 6 6-6 6"/>',
    chevL: '<path d="m15 6-6 6 6 6"/>',
    trash: '<path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/>',
    grid: '<rect x="4" y="4" width="7" height="7" rx="1"/><rect x="13" y="4" width="7" height="7" rx="1"/><rect x="4" y="13" width="7" height="7" rx="1"/><rect x="13" y="13" width="7" height="7" rx="1"/>',
    list: '<path d="M9 6h11M9 12h11M9 18h11M4.5 6h.01M4.5 12h.01M4.5 18h.01"/>',
    check: '<path d="m5 12 5 5 9-10"/>',
    sparkle: '<path d="M12 3.5 13.8 9l5.7 1.8-5.7 1.9L12 18.5l-1.8-5.8-5.7-1.9L10.2 9z"/>',
    quote: '<path d="M7 7h4v4c0 3-2 5-4 6M14 7h4v4c0 3-2 5-4 6"/>',
    scale: '<path d="M12 4v16M6 20h12M5 8h14M5 8l-3 6a3 3 0 0 0 6 0zM19 8l-3 6a3 3 0 0 0 6 0z"/>',
    lock: '<rect x="5" y="11" width="14" height="9" rx="1.5"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>',
    image: '<rect x="3" y="4" width="18" height="16" rx="1.5"/><circle cx="9" cy="10" r="1.8"/><path d="m21 16-5-5-9 9"/>',
    download: '<path d="M12 4v11M7.5 10.5 12 15l4.5-4.5"/><path d="M4 16v3a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-3"/>',
    zoomIn: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5M11 8v6M8 11h6"/>',
    zoomOut: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5M8 11h6"/>',
    rotate: '<path d="M20 12a8 8 0 1 1-2.3-5.6L20 8.5"/><path d="M20 4v4.5h-4.5"/>',
    globe: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c2.5 2.5 3.8 5.5 3.8 9S14.5 18.5 12 21c-2.5-2.5-3.8-5.5-3.8-9S9.5 5.5 12 3z"/>',
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3.2 2"/>',
    cpu: '<rect x="6" y="6" width="12" height="12" rx="1.5"/><path d="M9 2v4M15 2v4M9 18v4M15 18v4M2 9h4M2 15h4M18 9h4M18 15h4"/>'
  };
  const icon = (n, cls = '') => `<svg class="ic ${cls}" viewBox="0 0 24 24" aria-hidden="true">${I[n] || ''}</svg>`;

  /* ---------------- الإعدادات ---------------- */
  const settings = Object.assign({
    theme: 'auto', fontSize: 'md', saveHistory: true, aiProvider: 'none', lang: 'ar'
  }, Store.get('settings', {}));

  const darkMQ = matchMedia('(prefers-color-scheme: dark)');
  function effectiveTheme() { return settings.theme === 'auto' ? (darkMQ.matches ? 'dark' : 'light') : settings.theme; }
  function applySettings() {
    const t = effectiveTheme();
    document.documentElement.dataset.theme = t;
    document.documentElement.dataset.fs = settings.fontSize;
    $('#themeBtn').innerHTML = icon(t === 'dark' ? 'sun' : 'moon');
    $('#themeBtn').setAttribute('aria-label', t === 'dark' ? 'التبديل إلى الوضع النهاري' : 'التبديل إلى الوضع الليلي');
  }
  function saveSettings() { Store.set('settings', settings); applySettings(); }
  darkMQ.addEventListener('change', () => { if (settings.theme === 'auto') applySettings(); });

  /* ---------------- إشعارات ونوافذ ---------------- */
  function toast(msg, type = 'info') {
    const el = document.createElement('div');
    el.className = 'toast toast-' + type;
    el.innerHTML = icon(type === 'success' ? 'check' : 'info') + '<span>' + esc(msg) + '</span>';
    $('#toast-root').appendChild(el);
    requestAnimationFrame(() => el.classList.add('show'));
    setTimeout(() => { el.classList.remove('show'); setTimeout(() => el.remove(), 300); }, 3800);
  }

  function modal({ title, body, actions = [], wide = false, onOpen }) {
    const root = $('#modal-root');
    const prevFocus = document.activeElement;
    root.innerHTML = `<div class="modal-backdrop"><div class="modal ${wide ? 'modal-wide' : ''}" role="dialog" aria-modal="true" aria-labelledby="mTitle">
      <div class="modal-head"><h3 id="mTitle">${esc(title)}</h3><button class="icon-btn" data-close aria-label="إغلاق">${icon('x')}</button></div>
      <div class="modal-body">${body}</div>
      ${actions.length ? `<div class="modal-foot">${actions.map((a, i) => `<button class="btn ${a.cls || 'btn-ghost'}" data-act="${i}">${esc(a.label)}</button>`).join('')}</div>` : ''}
    </div></div>`;
    const close = () => { root.innerHTML = ''; document.removeEventListener('keydown', onKey); if (prevFocus && prevFocus.focus) prevFocus.focus(); };
    const onKey = e => { if (e.key === 'Escape') close(); };
    document.addEventListener('keydown', onKey);
    root.querySelector('.modal-backdrop').addEventListener('click', e => {
      if (e.target.classList.contains('modal-backdrop') || e.target.closest('[data-close]')) close();
    });
    $$('[data-act]', root).forEach(b => b.addEventListener('click', () => {
      const a = actions[+b.dataset.act];
      if (!a.onClick || a.onClick(root) !== false) close();
    }));
    const first = root.querySelector('.modal-body input, .modal-body textarea, .modal-body select');
    (first || root.querySelector('[data-close]')).focus();
    if (onOpen) onOpen(root, close);
    return { root, close };
  }

  function driveInfo() {
    modal({
      title: 'الإضافة من Google Drive',
      body: `<div class="notice notice-warn">${icon('info')}<div><strong>الربط مع Google Drive غير مفعّل في هذا النموذج الأولي.</strong></div></div>
        <p>لتفعيله في مرحلة لاحقة يلزم:</p>
        <ol class="rules">
          <li>إنشاء مشروع على Google Cloud وتفعيل Google Drive API.</li>
          <li>إعداد تسجيل الدخول عبر OAuth 2.0 وشاشة الموافقة.</li>
          <li>طلب صلاحية قراءة الملفات التي يختارها المستخدم فقط (drive.file).</li>
          <li>موافقتك الصريحة قبل جلب أي ملف.</li>
        </ol>`,
      actions: [{ label: 'حسناً', cls: 'btn-primary' }]
    });
  }

  async function copyText(t) {
    try { await navigator.clipboard.writeText(t); return true; }
    catch (e) {
      const ta = document.createElement('textarea'); ta.value = t; ta.style.position = 'fixed'; ta.style.opacity = '0';
      document.body.appendChild(ta); ta.select();
      let ok = false; try { ok = document.execCommand('copy'); } catch (_) {}
      ta.remove(); return ok;
    }
  }
  function download(blob, name) {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = name;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  }

  /* ---------------- مكوّنات مشتركة ---------------- */
  const pageHead = (title, desc, actions = '') => `<div class="page-head"><div><h2>${title}</h2>${desc ? `<p>${desc}</p>` : ''}</div>${actions ? `<div class="page-actions">${actions}</div>` : ''}</div>`;
  const empty = (title, text, ic = 'search') => `<div class="empty">${icon(ic)}<h3>${title}</h3><p>${text}</p></div>`;
  const skeleton = (n = 3) => `<div class="results">${Array.from({ length: n }, () => `<div class="skeleton"><div class="sk-line" style="width:92%"></div><div class="sk-line" style="width:78%"></div><div class="sk-line" style="width:40%;margin:0"></div></div>`).join('')}</div>`;
  const tone = b => (window.APP_DATA.coverTones[b.tone % 8] || window.APP_DATA.coverTones[0]);
  const coverStyle = b => `--c1:${tone(b)[0]};--c2:${tone(b)[1]}`;
  // الغلاف: صورة الغلاف الأصلي إن وُجدت (من أول صفحة في PDF أو صورة يرفعها الباحث)، وإلا الغلاف المصمَّم
  const coverHtml = b => {
    const img = window.Covers && Covers.get(b.id);
    return img
      ? `<div class="cover has-img"><img src="${img}" alt="غلاف ${esc(b.title)}" loading="lazy"></div>`
      : `<div class="cover" style="${coverStyle(b)}"><span class="cover-title">${esc(b.title)}</span><span class="cover-author">${esc(b.author)}</span></div>`;
  };
  const miniCover = b => {
    const img = window.Covers && Covers.get(b.id);
    return img ? `<div class="mini-cover has-img" style="background-image:url('${img}')" aria-hidden="true"></div>`
               : `<div class="mini-cover" style="${coverStyle(b)}" aria-hidden="true"></div>`;
  };
  // يصنع غلافاً من أول صفحة في ملف PDF إن لم يكن للكتاب غلاف
  async function autoCover(bookId, file, { force = false, page = 1 } = {}) {
    if (!/\.pdf$/i.test(file.name) || (!force && Covers.get(bookId))) return false;
    try {
      const c = await Extractor.renderCover(file, page);
      await Covers.set(bookId, c.dataUrl, { from: 'pdf', file: file.name, page: c.page });
      return true;
    } catch (e) { console.warn('تعذّر صنع الغلاف', e); return false; }
  }
  // صورة يرفعها الباحث تُصغَّر إلى عرض ٤٢٠ بكسل
  function imageToCover(file) {
    return new Promise((res, rej) => {
      const url = URL.createObjectURL(file), im = new Image();
      im.onload = () => {
        const w = Math.min(420, im.naturalWidth), h = Math.round(im.naturalHeight * w / im.naturalWidth);
        const c = document.createElement('canvas'); c.width = w; c.height = h;
        const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, w, h); g.drawImage(im, 0, 0, w, h);
        URL.revokeObjectURL(url); res(c.toDataURL('image/jpeg', 0.85));
      };
      im.onerror = () => { URL.revokeObjectURL(url); rej(new Error('تعذّر قراءة الصورة')); };
      im.src = url;
    });
  }
  const pct = p => fmt(Math.round((p || 0) * 100)) + '٪';
  const statusHtml = s => s.key === 'working'
    ? `<span class="status status-working"><span class="spin" aria-hidden="true"></span>${esc(s.label)}${s.label === 'في قائمة الانتظار' ? '' : ' · ' + pct(s.progress)}${s.waiting ? ` (+${fmt(s.waiting)} بالانتظار)` : ''}</span>`
    : `<span class="status status-${s.key}">${esc(s.label)}</span>`;
  const progressBar = (p, idle) => `<div class="progress ${idle ? 'is-idle' : ''}" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${Math.round((p || 0) * 100)}"><i style="width:${Math.max(2, Math.round((p || 0) * 100))}%"></i></div>`;

  /* لوحة تقدم ملف قيد الاستخراج — كل القيم تأتي من العمل الفعلي */
  function jobInner(f) {
    const queued = f.state === 'queued';
    const isOcr = f.phase === 'ocr';
    const pages = isOcr
      ? (f.pagesTotal ? `<span>الصفحات المحوَّلة إجمالاً: ${fmt(f.ocrDone || 0)} / ${fmt(f.pagesTotal)}</span>` : '')
      : (f.pagesTotal ? `<span>الصفحات: ${fmt(f.pagesDone || 0)} / ${fmt(f.pagesTotal)}</span>` : '');
    return `<div class="job-top">
        <span class="spin" aria-hidden="true"></span>
        <strong>${queued ? 'في قائمة الانتظار — سيبدأ بعد انتهاء الملف السابق' : isOcr ? 'جارٍ التعرّف الضوئي (OCR) على جهازك' : 'جارٍ استخراج النص'}</strong>
        ${isOcr && !queued ? `<button class="btn btn-outline btn-sm" data-ocr-pause="${f.id}">إيقاف مؤقت</button>` : ''}
        <span class="job-pct">${queued ? '' : pct(f.progress)}</span>
      </div>
      ${progressBar(f.progress, queued)}
      <div class="job-meta">
        <span>${esc(f.stage || '')}</span>
        <span class="job-eta">${icon('clock', 'ic-sm')} ${queued ? 'بانتظار الدور' : f.eta != null ? 'المتبقي تقريباً: ' + fmtDur(f.eta) : 'جارٍ حساب الوقت المتبقي…'}</span>
      </div>
      <div class="job-meta">
        ${pages}
        ${f.elapsed != null ? `<span>المدة المنقضية: ${fmtDur(f.elapsed)}</span>` : ''}
        ${queued ? '' : `<span class="beat" data-beat="${f.updatedAt || Date.now()}">نشط الآن</span>`}
      </div>`;
  }

  /* لوحة التعرّف الضوئي لملف مصوَّر غير قيد العمل حالياً */
  function ocrPanel(bookId, f) {
    const n = f.pagesTotal || 0;
    const done = f.ocrDone || 0;
    const loaded = Extractor.hasFile(f.id);
    const complete = n && done >= n;
    if (complete) return '';
    const from = f.ocrFrom || 1, to = f.ocrTo || n;
    return `<div class="ocr-box" data-ocrbox="${f.id}">
      <div class="ocr-box-head">${icon('image', 'ic-sm')} <strong>ملف مصوَّر — ${fmt(n)} صفحة</strong>
        ${done ? `<span class="chip chip-green">حُوِّل ${fmt(done)} صفحة</span>` : ''}</div>
      ${done ? progressBar(done / n).replace('class="progress', 'class="progress is-static') : ''}
      <p class="small muted" style="margin-top:8px">التعرّف الضوئي يعمل على جهازك مجاناً (Tesseract، نموذج العربية)، ولا يُرفع الملف إلى أي جهة.
        السرعة تعتمد على جهازك، وتظهر المدة المتبقية بعد أول صفحات. الصفحات المنجزة تُحفظ تباعاً وتصبح قابلة للبحث فوراً.</p>
      <div class="ocr-range">
        <label>من صفحة <input class="input" type="number" min="1" max="${n}" value="${from}" data-ocr-from></label>
        <label>إلى صفحة <input class="input" type="number" min="1" max="${n}" value="${to}" data-ocr-to></label>
        <button class="btn btn-ghost btn-sm" type="button" data-ocr-preset="test">أول ١٠ صفحات للتجربة</button>
        <button class="btn btn-ghost btn-sm" type="button" data-ocr-preset="all">كل الصفحات</button>
      </div>
      ${loaded
        ? `<button class="btn btn-primary" data-ocr-start="${f.id}" data-book="${esc(bookId)}">${icon('sparkle')} ${done ? 'متابعة التعرّف الضوئي' : 'بدء التعرّف الضوئي'}</button>`
        : `<div class="notice notice-info" style="margin:10px 0 0">${icon('info')}<div>لتشغيل التعرّف الضوئي أضف <strong>الملف نفسه</strong> مرة أخرى (من زر «إضافة ملف الكتاب»). سيُربط بهذا السجل ${done ? 'ويُستأنف من حيث توقف' : 'دون تكرار'}.</div></div>`}
      <p class="hint">النص الناتج آلي وقد يحتوي أخطاء، ويُعلَّم في نتائج البحث بأنه «نص آلي (OCR)» — راجع صورة الأصل قبل الاقتباس.</p>
    </div>`;
  }

  const busyImports = new Set(); // كتب يجري استيراد نصها من OpenITI الآن
  /* لوحة الاستيراد من OpenITI في صفحة الكتاب */
  function otiPanel(b, files) {
    const vers = window.OpenITI ? OpenITI.versions(b.id) : [];
    if (!vers.length && b.openitiBook) {
      const has = files.some(f => f.source === 'openiti');
      return `<div class="card oti-card"><h3 class="card-title">${icon('cloud')} نص مفتوح من OpenITI</h3>
        <p class="muted small">${has ? 'نص هذا الكتاب مستورد من المكتبة السحابية (مدوّنة OpenITI) وقابل للبحث.' : 'هذا الكتاب من المكتبة السحابية؛ يمكنك استيراد نصه من هناك.'}
        <a href="#/shamela">فتح المكتبة السحابية</a></p></div>`;
    }
    if (!vers.length) {
      return `<div class="card oti-card"><h3 class="card-title">${icon('cloud')} نص مفتوح من OpenITI</h3>
        <p class="muted small">لم يُعثر على هذا الكتاب في مدوّنة OpenITI المفتوحة (إصدار ٢٠٢٥). يمكنك إضافة ملفه من جهازك أدناه.</p></div>`;
    }
    const got = new Set(files.filter(f => f.source === 'openiti').map(f => f.openiti.uri));
    const opt = (v, i) => `<label class="oti-ver">
        <input type="radio" name="otiVer" value="${esc(v.uri)}" ${i === 0 ? 'checked' : ''}>
        <span><strong>${esc(v.source)}</strong>${i === 0 ? ' <span class="chip chip-green">مقترحة</span>' : ''}${got.has(v.uri) ? ' <span class="chip">مستوردة</span>' : ''}
          <small>${esc(OpenITI.editionText(v) || 'بيانات الطبعة غير مذكورة')} · نحو ${fmt(Math.round(v.words / 1000))} ألف كلمة</small></span></label>`;
    return `<div class="card oti-card" id="otiCard">
      <h3 class="card-title">${icon('cloud')} نص مفتوح من OpenITI <span class="chip chip-green">متاح</span></h3>
      <p class="muted small">هذا الكتاب موجود نصاً محرَّراً في مدوّنة <strong>OpenITI</strong> الأكاديمية المفتوحة (جامعات آغا خان وفيينا وميريلاند). استيراده مجاني، ويُحفظ في مكتبتك قابلاً للبحث مع <strong>رقم الجزء والصفحة في الطبعة المطبوعة</strong>، دون تعرّف ضوئي.</p>
      <div class="oti-vers">${vers.map(opt).join('')}</div>
      <div class="oti-actions">
        <button class="btn btn-primary" id="otiGo" ${busyImports.has(b.id) ? 'disabled' : ''}>${icon('download')} استيراد النسخة المختارة</button>
        <span class="hint" id="otiStatus">${busyImports.has(b.id) ? '<span class="spin" aria-hidden="true"></span> جارٍ الاستيراد…' : 'يُنزَّل النص من GitHub مرة واحدة ثم يبقى في متصفحك. يحتاج إنترنت أثناء الاستيراد فقط.'}</span>
      </div>
      <p class="hint">الاستخدام مجاني بشرط ذكر المصدر: Romanov & Seydi, OpenITI. النص قد يختلف يسيراً عن طبعتك الورقية — راجع الأصل قبل الاقتباس في البحوث المحكّمة.</p>
    </div>`;
  }

  function fileStateLine(f) {
    if (f.source === 'openiti') return `<span class="status status-ready">مستورد من OpenITI — قابل للبحث</span>`;
    if (f.indexed && f.ocr && f.pagesTotal && (f.ocrDone || 0) < f.pagesTotal) return `<span class="status status-ready">قابل للبحث جزئياً</span>`;
    if (f.indexed) return `<span class="status status-ready">مفهرس — قابل للبحث</span>`;
    if (Library.isScanned(f) || f.state === 'needs-ocr') return `<span class="status status-pending">بانتظار التعرّف الضوئي</span>`;
    if (f.state === 'paused') return `<span class="status status-pending">متوقف مؤقتاً</span>`;
    if (f.state === 'failed') return `<span class="status status-failed">تعذّر الاستخراج</span>`;
    if (f.state === 'interrupted') return `<span class="status status-failed">توقف الاستخراج</span>`;
    return `<span class="status status-pending">لم يُستخرج النص</span>`;
  }
  const deathTxt = d => d ? 'ت ' + fmt(d) + ' هـ' : '';

  const MODES = [
    { k: 'general', t: 'بحث عام', h: 'يبحث مرة واحدة في أسماء الكتب والمؤلفين ونصوص الكتب كلها.' },
    { k: 'literal', t: 'بحث حرفي', h: 'يطابق العبارة كما هي، مع تجاوز التشكيل واختلاف رسم الهمزات.' },
    { k: 'words', t: 'بحث بالكلمات', h: 'يطابق المقاطع التي تحتوي جميع الكلمات بأي ترتيب.' },
    { k: 'semantic', t: 'بحث دلالي', h: 'يبحث بالمعنى لا باللفظ (يتطلب نموذج تضمين — مستقبلاً).' },
    { k: 'author', t: 'باسم المؤلف', h: 'يبحث في أسماء المؤلفين.' },
    { k: 'title', t: 'باسم الكتاب', h: 'يبحث في عناوين الكتب.' }
  ];
  const modeLabel = k => (MODES.find(m => m.k === k) || {}).t || k;
  const SOURCES = { shamela: 'المكتبة السحابية (OpenITI)', private: 'المكتبة الخاصة', all: 'جميع المصادر' };

  function citation(r) {
    const parts = [r.author, r.book, r.location, r.edition].filter(Boolean).join('، ');
    return `«${r.text}»\n— ${parts}${r.demo ? '\n[بيانات توضيحية — ليست نصاً حقيقياً]' : ''}${r.ocr ? '\n[نص مستخرج آلياً بالتعرّف الضوئي — يحتاج مراجعة على الأصل]' : ''}${r.openiti ? '\n[المصدر الرقمي: OpenITI — ' + r.openiti.uri + ']' : ''}`;
  }

  function quoteCard(r, i, extra = '') {
    return `<article class="result ${r.demo ? 'is-demo' : ''}">
      ${r.demo ? '<span class="demo-tag">بيانات توضيحية</span>' : ''}
      ${r.ocr ? `<span class="ocr-chip" title="استُخرج هذا النص بالتعرّف الضوئي من صورة الصفحة">${icon('image', 'ic-sm')} نص آلي (OCR) — قد يحتوي أخطاء، راجع صورة الأصل قبل الاقتباس</span>` : ''}
      ${r.openiti ? `<span class="ocr-chip oti-chip" title="نص محرَّر رقمياً من مدوّنة OpenITI المفتوحة">${icon('books', 'ic-sm')} نص OpenITI (${esc(r.openiti.source)}) — قد يختلف يسيراً عن طبعتك</span>` : ''}
      <div class="label-orig">النص المنقول</div>
      <blockquote class="quote">${r.html || esc(r.text)}</blockquote>
      <dl class="cite">
        <div><dt>الكتاب</dt><dd>${esc(r.book)}</dd></div>
        <div><dt>المؤلف</dt><dd>${esc(r.author)}</dd></div>
        <div><dt>الجزء والصفحة</dt><dd>${esc(r.location || 'غير متوفر')}</dd></div>
        <div><dt>الطبعة</dt><dd>${esc(r.edition || 'غير متوفرة')}</dd></div>
      </dl>
      <div class="result-actions">
        ${extra}<button class="btn btn-outline btn-sm" data-detail="${i}">${icon('info')} تفاصيل المصدر</button>
        <button class="btn btn-ghost btn-sm" data-cmp="${i}">${icon('compare')} أضف إلى المقارنة</button>
        <button class="btn btn-ghost btn-sm" data-copy="${i}">${icon('copy')} نسخ مع التوثيق</button>
      </div>
    </article>`;
  }

  function bookResultCard(r, i) {
    const st = r.status ? statusHtml(r.status) : '';
    return `<article class="result ${r.demo ? 'is-demo' : ''}">
      ${r.demo ? '<span class="demo-tag">بيانات توضيحية</span>' : ''}
      <div class="book-result">
        <div class="mini-cover" aria-hidden="true"></div>
        <div class="grow"><h3>${esc(r.book)}</h3><p>${esc(r.author)}${r.subject ? ' · ' + esc(r.subject) : ''}</p>${st ? `<div style="margin-top:4px">${st}</div>` : ''}</div>
        ${r.bookId ? `<a class="btn btn-outline btn-sm" href="#/book/${encodeURIComponent(r.bookId)}">صفحة الكتاب ${icon('chevL')}</a>`
                   : `<button class="btn btn-outline btn-sm" data-detail="${i}">${icon('info')} تفاصيل المصدر</button>`}
      </div>
    </article>`;
  }

  function renderResults(container, res, ctx) {
    const list = res.results || [];
    const head = `<div class="results-head">
        <div><strong>${fmt(list.length)}</strong> نتيجة · ${esc(SOURCES[ctx.source] || '')} · ${esc(modeLabel(ctx.mode))}${ctx.q ? ` · «${esc(ctx.q)}»` : ''}</div>
        ${res.demo ? '<span class="chip chip-warn">نتائج توضيحية — غير متصلة بمصدر حقيقي</span>'
          : ctx.source === 'shamela' ? '<span class="chip chip-green">نتائج حقيقية من مدوّنة OpenITI</span>'
          : ctx.source === 'all' ? '<span class="chip chip-green">نتائج حقيقية من مكتبتك ومدوّنة OpenITI</span>'
          : '<span class="chip chip-green">نتائج حقيقية من ملفاتك المحلية</span>'}
      </div>`;
    const notice = res.notice ? `<div class="notice notice-info">${icon('info')}<div>${esc(res.notice)}</div></div>` : '';
    let body;
    if (!list.length) {
      body = res.needScope ? ''
        : ctx.source === 'private'
        ? empty('لا توجد نتائج', 'أضف ملفات الكتب من صفحة كل كتاب، أو استوردها من المكتبة السحابية، لتصبح قابلة للبحث النصي الكامل.', 'books')
        : empty('لا توجد نتائج', 'جرّب تغيير الفلاتر أو نوع البحث.');
    } else {
      body = `<div class="results">${list.map((r, i) => r.kind === 'book' ? bookResultCard(r, i) : r.kind === 'cloudbook' ? cloudBookCard(r, i) : quoteCard(r, i)).join('')}</div>`;
    }
    container.innerHTML = head + notice + body;
    bindResultActions(container, list, ctx);
  }

  /* بطاقة كتاب من المكتبة السحابية */
  function cloudBookCard(r, i) {
    return `<article class="result cloud-book">
      <div class="book-result">
        <div class="mini-cover" aria-hidden="true"></div>
        <div class="grow"><h3>${esc(r.book)}</h3>
          <p>${esc(r.author)}${r.date ? ` (ت ${fmt(r.date)} هـ)` : ''}${r.subject ? ' · ' + esc(r.subject) : ''}</p>
          <p class="small muted">نحو ${fmt(Math.max(1, Math.round(r.words / 1000)))} ألف كلمة · ${fmt(r.versions)} ${r.versions === 1 ? 'نسخة' : 'نسخ'}${r.ocr ? ' · <span class="chip chip-warn">نص OCR غير مصحَّح</span>' : ''}
            ${r.localId && Library.files(r.localId).some(f => f.source === 'openiti') ? ' · <span class="chip chip-green">في مكتبتك</span>' : ''}</p>
        </div>
      </div>
      <div class="result-actions">
        <button class="btn btn-outline btn-sm" data-inbook="${esc(r.cloudBookId)}">${icon('search')} ابحث داخل الكتاب</button>
        ${r.localId && Library.files(r.localId).some(f => f.source === 'openiti')
          ? `<a class="btn btn-ghost btn-sm" href="#/book/${encodeURIComponent(r.localId)}">${icon('books')} افتح في مكتبتي</a>`
          : `<button class="btn btn-ghost btn-sm" data-imp="${i}">${icon('download')} استيراد إلى مكتبتي</button>`}
        ${r.shamelaUrl ? `<a class="btn btn-ghost btn-sm" href="${esc(r.shamelaUrl)}" target="_blank" rel="noopener noreferrer">${icon('external')} في موقع الشاملة</a>` : ''}
      </div>
    </article>`;
  }

  function bindResultActions(container, list, ctx = {}) {
    $$('[data-inbook]', container).forEach(b => b.addEventListener('click', () =>
      openCloud({ mode: ctx.mode === 'words' ? 'words' : 'literal', book: b.dataset.inbook, q: phraseMode(ctx.mode) ? ctx.q : '' })));
    $$('[data-imp]', container).forEach(b => b.addEventListener('click', async () => {
      const r = list[+b.dataset.imp];
      b.disabled = true;
      try {
        const out = await Cloud.importToLibrary(r.cloudBookId, (p, stage) => { b.innerHTML = `<span class="spin" aria-hidden="true"></span> ${esc(stage)} ${pct(p)}`; });
        r.localId = out.localId;
        b.outerHTML = `<a class="btn btn-ghost btn-sm" href="#/book/${encodeURIComponent(out.localId)}">${icon('books')} افتح في مكتبتي</a>`;
        toast(`استُورد «${r.book}» إلى مكتبتك — ${fmt(out.pages)} صفحة قابلة للبحث`, 'success');
        updateNavBadges();
      } catch (e) {
        console.error(e); b.disabled = false; b.innerHTML = `${icon('download')} إعادة المحاولة`;
        toast('تعذّر الاستيراد: ' + (e.message || e), 'error');
      }
    }));
    $$('[data-detail]', container).forEach(b => b.addEventListener('click', () => sourceDetail(list[+b.dataset.detail])));
    $$('[data-cmp]', container).forEach(b => b.addEventListener('click', () => addToCompare(list[+b.dataset.cmp])));
    $$('[data-copy]', container).forEach(b => b.addEventListener('click', async () => {
      const ok = await copyText(citation(list[+b.dataset.copy]));
      toast(ok ? 'تم نسخ النص مع بيانات التوثيق' : 'تعذّر النسخ', ok ? 'success' : 'error');
    }));
  }

  const phraseMode = m => m === 'literal' || m === 'words' || m === 'general';
  // فتح المكتبة السحابية على بحث محدد (وإعادة رسمها إن كانت مفتوحة)
  function openCloud(state) {
    Object.assign(cloudState, { century: '', subject: '', book: '' }, state);
    if (location.hash === '#/shamela') { Views.shamela(); window.scrollTo(0, 0); } else location.hash = '#/shamela';
  }

  /* ---------- البحث النصي في كل كتب المكتبة السحابية ---------- */
  let ftAbort = null;
  async function renderFullText(box, { q, mode, filters = {} }) {
    if (ftAbort) ftAbort.abort();
    const ctl = ftAbort = new AbortController();
    const alive = () => !ctl.signal.aborted && box.isConnected;
    box.innerHTML = `<div class="card"><p class="hint ft-prog"><span class="spin" aria-hidden="true"></span> <span>جارٍ البحث في نصوص الكتب…</span></p></div>`;
    const say = t => { const el = $('.ft-prog span:last-child', box); if (el && alive()) el.textContent = t; };
    let res, fell = false;
    try {
      const cat = await Cloud.loadCatalog();
      const cent = d => d ? Math.ceil(d / 100) : 0;
      const allow = !(filters.century || filters.subject || filters.book) ? null : id => {
        const b = cat.byId.get(id);
        return !!b && (!filters.book || id === filters.book) && (!filters.century || cent(b.date) === Number(filters.century)) && (!filters.subject || b.subject === filters.subject);
      };
      const opt = { allow, signal: ctl.signal, onProgress: say };
      res = await FullText.search(q, Object.assign({ mode: mode === 'words' ? 'words' : 'literal' }, opt));
      if (mode === 'general' && !res.total && !res.missing.length && res.words.length > 1) { res = await FullText.search(q, Object.assign({ mode: 'words' }, opt)); fell = true; }
    } catch (e) {
      if (!alive()) return;
      console.error(e);
      box.innerHTML = `<div class="notice notice-warn">${icon('info')}<div>${esc(e.message || e)}</div></div>`; return;
    }
    if (!alive()) return;
    const single = !!filters.book;
    if (!res.total) {
      const why = res.missing.length ? `لم ترد ${res.missing.length === 1 ? 'الكلمة' : 'الكلمات'} «${res.missing.join('»، «')}» في أي كتاب من الفهرس.`
        : filters.book || filters.century || filters.subject ? 'لا توجد مواضع ضمن التحديد الحالي. جرّب إزالته.' : mode === 'literal' ? 'لم ترد العبارة بهذا اللفظ. جرّب «كلمات مفتاحية».' : 'لم ترد هذه الكلمات متقاربة في موضع واحد.';
      box.innerHTML = `<h3 class="ft-title">في نصوص الكتب</h3>` + empty('لا توجد نتائج في النصوص', `${why}${single ? '' : ` بُحث في ${fmt(res.indexed)} كتاب.`}`);
      return;
    }
    const about = res.approx ? 'نحو ' : '';
    box.innerHTML = `<div class="results-head"><div><h3 class="ft-title">في نصوص الكتب</h3>
        <strong>${about}${fmt(res.total)}</strong> موضع في ${single ? 'هذا الكتاب' : `<strong>${fmt(res.books.length)}</strong> كتاب <span class="muted small">— بُحث في ${fmt(res.indexed)} كتاب</span>`}</div>
        ${single ? '' : `<label class="ft-sort">الترتيب <select class="select"><option value="old">الأقدم وفاةً</option><option value="many">الأكثر وروداً</option></select></label>`}</div>
      ${fell ? `<div class="notice notice-info">${icon('info')}<div>لم ترد العبارة بلفظها المتصل، فعُرضت المواضع التي تتقارب فيها كلماتها.</div></div>` : ''}
      ${res.partial ? `<div class="notice notice-info">${icon('info')}<div>الكلمة شائعة جداً، فاقتصر البحث على جزء من مواضعها (الكتب الأقدم أولاً). أضف كلمة أخرى للحصول على نتائج كاملة.</div></div>` : ''}
      ${res.approx ? `<div class="notice notice-info">${icon('info')}<div>في العبارة كلمات شائعة جداً، فالعدد تقريبي، ويُتحقق من اللفظ كاملاً عند عرض كل موضع.</div></div>` : ''}
      <div class="results"></div><div class="ft-more"></div>`;
    const list = $('.results', box), more = $('.ft-more', box), sort = $('.ft-sort select', box);
    let order, at, run = 0, seen;
    const start = () => {
      run++; at = 0; seen = new Set(); list.innerHTML = '';
      order = single ? Array.from(res.books[0].hits, h => ({ b: res.books[0], h })) : res.books.slice();
      if (!single && sort.value === 'many') order.sort((x, y) => y.hits.length - x.hits.length);
      next();
    };
    // في وضع «كل الكتب»: أول موضع ثابت من كل كتاب؛ وفي وضع «كتاب واحد»: كل المواضع
    async function pick(x) {
      if (single) return FullText.quote(res, x.b.i, x.h);
      for (let k = 0; k < Math.min(x.hits.length, res.approx ? 6 : 1); k++) { const r = await FullText.quote(res, x.i, x.hits[k]); if (r) return r; }
      return null;
    }
    async function next() {
      const id = run, part = order.slice(at, at + 10); at += part.length;
      more.innerHTML = `<p class="hint"><span class="spin" aria-hidden="true"></span> جلب نصوص الصفحات…</p>`;
      const got = await Promise.all(part.map(x => pick(x).catch(e => ({ err: e }))));
      if (!alive() || id !== run) return;
      const cards = [], failed = got.filter(g => g && g.err).length;
      got.forEach((g, k) => {
        if (!g || g.err || seen.has(g.page)) return; seen.add(g.page);
        const hb = single ? part[k].b : part[k], b = Cloud.byId(hb.id) || { title: hb.id, author: '', date: 0, subject: '' };
        cards.push({ kind: 'quote', demo: false, source: 'shamela', cloudBookId: hb.id, count: hb.hits.length,
          openiti: { uri: g.uri, source: OpenITI.sourceLabel(g.vid), edition: g.edition, shamelaUrl: OpenITI.shamelaLink(g.vid) },
          text: g.text, html: g.html, book: b.title, author: b.author + (b.date ? ` (ت ${fmt(b.date)} هـ)` : ''), subject: b.subject,
          location: g.location, edition: g.edition || null, id: 'f-' + g.page });
      });
      const wrap = document.createElement('div'); wrap.className = 'results';
      wrap.innerHTML = cards.map((r, i) => quoteCard(r, i, single ? '' : r.count > 1
        ? `<button class="btn btn-outline btn-sm" data-inbook="${esc(r.cloudBookId)}">${icon('search')} كل مواضع هذا الكتاب (${fmt(r.count)})</button>` : '')).join('');
      list.appendChild(wrap);
      bindResultActions(wrap, cards, { q, mode: res.mode });
      more.innerHTML = (failed ? `<p class="hint">تعذّر جلب نص ${fmt(failed)} من المواضع.</p>` : '') +
        (at < order.length ? `<button class="btn btn-outline">عرض المزيد (بقي ${fmt(order.length - at)} ${single ? 'موضعاً' : 'كتاباً'})</button>` : '');
      const btn = $('button', more); if (btn) btn.addEventListener('click', next);
      if (!cards.length && at < order.length && !failed) next();
    }
    if (sort) sort.addEventListener('change', start);
    start();
  }

  /* بحث عام: الكتب + المؤلفون + النصوص، ومعها المكتبة الخاصة عند اختيارها */
  async function renderPhrase(out, { q, mode, source, filters = {} }) {
    const cloud = source !== 'private', mine = source !== 'shamela', gen = mode === 'general';
    out.innerHTML = `<div data-part="titles"></div><div data-part="mine"></div><div data-part="text"></div>`;
    const part = k => $(`[data-part="${k}"]`, out);
    const text = part('text'), titles = part('titles'), own = part('mine');
    if (cloud) renderFullText(text, { q, mode, filters });
    if (mine) {
      const [r, t] = await Promise.all([P.private.search({ q, mode: mode === 'words' ? 'words' : 'literal' }), gen ? P.private.search({ q, mode: 'title' }) : { results: [] }]);
      const list = t.results.concat(r.results);
      if (own.isConnected && (list.length || !cloud)) {
        own.innerHTML = `<h3 class="ft-title">في مكتبتك الخاصة <span class="muted small">(${fmt(list.length)})</span></h3>
          ${r.notice && !cloud ? `<div class="notice notice-info">${icon('info')}<div>${esc(r.notice)}</div></div>` : ''}
          ${list.length ? `<div class="results">${list.map((x, i) => x.kind === 'book' ? bookResultCard(x, i) : quoteCard(x, i)).join('')}</div>` : empty('لا توجد نتائج', 'أضف ملفات الكتب من صفحة كل كتاب لتصبح قابلة للبحث.', 'books')}`;
        bindResultActions(own, list, { q, mode });
      }
    }
    if (cloud && gen && !filters.book) {
      const cat = await Cloud.loadCatalog();
      const t = await P.shamela.search({ q, mode: 'title', filters });
      const nw = N(q).split(' ').filter(Boolean), names = new Map();
      cat.books.forEach(b => { if (nw.every(w => b.na.includes(w))) names.set(b.author, (names.get(b.author) || 0) + 1); });
      if (!titles.isConnected) return;
      const au = [...names].sort((a, b) => b[1] - a[1]), few = t.results.slice(0, 3);
      titles.innerHTML = (au.length ? `<h3 class="ft-title">مؤلفون <span class="muted small">(${fmt(au.length)})</span></h3>
          <div class="chips-row ft-authors">${au.slice(0, 12).map(([a, n]) => `<button type="button" class="chip" data-author="${esc(a)}">${esc(a)} <small>(${fmt(n)})</small></button>`).join('')}</div>` : '') +
        `<h3 class="ft-title">في أسماء الكتب <span class="muted small">(${fmt(t.total)})</span></h3>` +
        (few.length ? `<div class="results">${few.map((r, i) => cloudBookCard(r, i)).join('')}</div>${t.total > 3 ? `<div class="ft-more"><button class="btn btn-outline" data-alltitles>عرض كل الكتب (${fmt(t.total)})</button></div>` : ''}`
                    : `<p class="muted small">لا يوجد كتاب بهذا الاسم.</p>`);
      bindResultActions(titles, few, { q: '', mode: 'title' });
      $$('[data-author]', titles).forEach(b => b.addEventListener('click', () => openCloud({ mode: 'author', q: b.dataset.author })));
      const all = $('[data-alltitles]', titles); if (all) all.addEventListener('click', () => openCloud(Object.assign({ mode: 'title', q }, { century: filters.century || '', subject: filters.subject || '' })));
    }
  }

  function sourceDetail(r) {
    const row = (k, v) => `<div><dt>${k}</dt><dd class="${v ? '' : 'na'}">${esc(v || 'غير متوفر')}</dd></div>`;
    modal({
      title: 'تفاصيل المصدر',
      body: `${r.demo ? `<div class="notice notice-warn">${icon('info')}<div>هذه <strong>بيانات توضيحية</strong> لعرض شكل بطاقة المصدر فقط، وليست بيانات كتاب حقيقي.</div></div>` : ''}
        <dl class="meta">
          ${row('الكتاب', r.book)}${row('المؤلف', r.author)}
          ${row('الجزء', r.volume)}${row('الصفحة', r.page)}
          ${row('الموضع', r.location)}${row('الموضوع', r.subject)}
          ${row('الطبعة', r.edition)}${row('المصدر', SOURCES[r.source])}
        </dl>
        ${r.text ? `<div style="margin-top:16px"><div class="label-orig">النص المنقول</div><blockquote class="quote">${r.html || esc(r.text)}</blockquote></div>` : ''}`,
      actions: [
        r.source === 'shamela'
          ? { label: 'فتح موقع المكتبة الشاملة', cls: 'btn-primary', onClick: () => { window.open(P.CONFIG.shamela.officialSite, '_blank', 'noopener'); } }
          : { label: 'فتح صفحة الكتاب', cls: 'btn-primary', onClick: () => { location.hash = '#/book/' + encodeURIComponent(r.bookId); } },
        { label: 'إغلاق' }
      ]
    });
  }

  /* ---------------- المقارنة (حالة مشتركة) ---------------- */
  const getCompare = () => Store.get('compare', { topic: '', sort: 'added', items: [] });
  const setCompare = c => Store.set('compare', c);
  function addToCompare(r) {
    const c = getCompare();
    const key = N(r.text) + '|' + r.book + '|' + r.author;
    if (c.items.some(x => (N(x.text) + '|' + x.book + '|' + x.author) === key)) { toast('هذا النص مضاف إلى المقارنة مسبقاً'); return; }
    c.items.push({
      id: 'c' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5),
      text: r.text, book: r.book, author: r.author, location: r.location || null, edition: r.edition || null,
      demo: !!r.demo, source: r.source || 'manual', addedAt: Date.now()
    });
    setCompare(c);
    updateNavBadges();
    toast(`أُضيف إلى المقارنة (${fmt(c.items.length)} نصوص)`, 'success');
  }

  /* ---------------- سجل البحث ---------------- */
  function pushHistory(entry) {
    if (!settings.saveHistory || !entry.q) return;
    const h = Store.get('history', []).filter(x => !(x.q === entry.q && x.source === entry.source && x.mode === entry.mode));
    h.unshift(Object.assign({ at: Date.now() }, entry));
    Store.set('history', h.slice(0, 8));
  }

  /* ==========================================================
     الصفحات
     ========================================================== */
  const Views = {};

  /* ---------- الرئيسية ---------- */
  Views.home = () => {
    const books = Library.all();
    const fm = Library.allFiles();
    const withFiles = books.filter(b => (fm[b.id] || []).length).length;
    const cmp = getCompare().items.length;
    const entry = (n, r, ic, t, d, badge, tone) => `<a class="entry-card" href="#/${r}">
        <div style="display:flex;justify-content:space-between;align-items:flex-start"><div class="entry-icon">${icon(ic)}</div><span class="entry-num">القسم ${n}</span></div>
        <h3>${t}</h3><p>${d}</p>
        <div class="entry-foot"><span class="chip chip-${tone}">${badge}</span><span class="entry-go">فتح القسم ${icon('chevL')}</span></div>
      </a>`;
    view.innerHTML = `
      <section class="hero">
        <div class="hero-text">
          <span class="eyebrow">منصة بحث علمي عربية</span>
          <h1>الباحث العلمي</h1>
          <p>ابحث في الكتب والمراجع العلمية والتراثية، واستخرج النصوص والاقتباسات موثّقةً بمصادرها، مع فصلٍ واضح بين نص المؤلف وأي تحليل آلي.</p>
          <form class="hero-search" id="heroSearch" role="search">
            ${icon('search')}<input name="q" type="search" placeholder="ابحث عن عبارة، أو كتاب، أو مؤلف…" aria-label="نص البحث" autocomplete="off">
            <button class="btn btn-primary" type="submit">بحث</button>
          </form>
        </div>
      </section>

      <h2 class="section-title">الأقسام الرئيسية</h2>
      <div class="entry-grid">
        ${entry('١', 'shamela', 'cloud', 'المكتبة الشاملة السحابية', 'بحث حقيقي في نحو ٨٧٠٠ كتاب تراثي من مدوّنة OpenITI المفتوحة (أغلبها منقول من الشاملة): بالعنوان والمؤلف، وبالعبارة داخل الكتب التي تختارها، مع استيرادها إلى مكتبتك.', 'متصل — OpenITI', 'green')}
        ${entry('٢', 'library', 'books', 'المكتبة الخاصة', 'مكتبتك الشخصية: أضف ملفات كتبك بصيغ PDF و DOCX و TXT وابحث فيها، مع بقاء الملفات على جهازك.', `${fmt(books.length)} كتب · ${fmt(withFiles)} بملفات`, 'green')}
        ${entry('٣', 'ocr', 'pen', 'تحويل الكتابة اليدوية', 'حوّل المخطوطات والكتابة اليدوية العربية إلى نص إلكتروني بوضعي «نقل حرفي» و«نص منقّح».', 'المخطوطات عبر Gemini (مجاني بمفتاح) · المطبوع محلياً', 'gold')}
      </div>

      <div class="two-col" style="margin-top:18px">
        <div class="card">
          <h3 class="card-title">${icon('search')} أدوات الباحث</h3>
          <div class="tool-links">
            <a class="tool-link" href="#/search"><div class="entry-icon">${icon('search')}</div><div><strong>محرك البحث العلمي</strong><span>بحث موحد في المكتبة الشاملة أو مكتبتك الخاصة.</span></div></a>
            <a class="tool-link" href="#/compare"><div class="entry-icon">${icon('compare')}</div><div><strong>مقارنة الأقوال والمصادر</strong><span>اعرض نصوص عدة مؤلفين في موضوع واحد جنباً إلى جنب.</span></div></a>
          </div>
          <div class="stats">
            <div class="stat"><b>${fmt(books.length)}</b><span>كتاب في المكتبة</span></div>
            <div class="stat"><b>${fmt(withFiles)}</b><span>كتاب بملفات</span></div>
            <div class="stat"><b>${fmt(cmp)}</b><span>نص في المقارنة</span></div>
          </div>
        </div>
        <div class="card">
          <h3 class="card-title">${icon('scale')} مبادئ المنصة</h3>
          <ul class="principles">
            <li>${icon('check')}<div><strong>الحياد العلمي</strong><span>لا انحياز لمذهب أو مدرسة فكرية أو مؤلف، ولا يُخفى مصدر بسبب توجهه.</span></div></li>
            <li>${icon('check')}<div><strong>فصل النص عن التحليل</strong><span>النص الأصلي يُعرض كما هو، وأي تحليل آلي يظهر في إطار مستقل ومُعلَّم.</span></div></li>
            <li>${icon('check')}<div><strong>التوثيق الدقيق</strong><span>كل اقتباس مقرون بالكتاب والمؤلف والجزء والصفحة والطبعة عند توفرها.</span></div></li>
            <li>${icon('check')}<div><strong>الخصوصية أولاً</strong><span>ملفاتك تبقى على جهازك، ولا رفع سحابي إلا بموافقتك الصريحة.</span></div></li>
          </ul>
        </div>
      </div>`;
    $('#heroSearch').addEventListener('submit', e => {
      e.preventDefault();
      const q = e.target.q.value.trim();
      location.hash = '#/search' + (q ? '/' + encodeURIComponent(q) : '');
    });
  };

  /* ---------- محرك البحث الموحد ---------- */
  Views.search = (initialQ) => {
    const st = Store.get('searchState2', { source: 'all', mode: 'general' });
    // #/search/private/<عبارة> — قادم من المكتبة الخاصة: ابحث في نصوص كتبك مباشرة
    if (initialQ && initialQ.startsWith('private/')) {
      initialQ = initialQ.slice('private/'.length);
      st.source = 'private'; Store.set('searchState2', st);
    }
    view.innerHTML = `${pageHead('محرك البحث العلمي', 'واجهة بحث موحدة: اختر مصدر البحث ونوعه، ثم اكتب عبارتك.')}
      <div class="card">
        <form id="sForm" role="search">
          <div class="field-row"><span class="field-label">مصدر البحث</span>
            <div class="seg" role="radiogroup" aria-label="مصدر البحث">
              <label><input type="radio" name="source" value="shamela" ${st.source === 'shamela' ? 'checked' : ''}><span>${icon('cloud', 'ic-sm')} المكتبة الشاملة السحابية</span></label>
              <label><input type="radio" name="source" value="private" ${st.source === 'private' ? 'checked' : ''}><span>${icon('books', 'ic-sm')} المكتبة الخاصة</span></label>
              <label title="مكتبتك الخاصة + كل كتب المكتبة السحابية"><input type="radio" name="source" value="all" ${st.source === 'all' ? 'checked' : ''}><span>جميع المصادر</span></label>
            </div>
          </div>
          <div class="field-row"><span class="field-label">نوع البحث</span>
            <div class="pills" role="radiogroup" aria-label="نوع البحث">
              ${MODES.map(m => `<label><input type="radio" name="mode" value="${m.k}" ${st.mode === m.k ? 'checked' : ''}><span>${m.t}</span></label>`).join('')}
            </div>
          </div>
          <div class="search-input">${icon('search')}<input name="q" type="search" placeholder="اكتب عبارة البحث…" aria-label="نص البحث" value="${esc(initialQ || '')}" autocomplete="off"><button class="btn btn-primary" type="submit">بحث</button></div>
          <p class="hint" id="modeHint"></p>
        </form>
        <div id="recent"></div>
      </div>
      <div id="sResults"></div>`;

    const form = $('#sForm');
    const out = $('#sResults');
    const updateHint = () => {
      const m = MODES.find(x => x.k === form.mode.value);
      const src = form.source.value;
      $('#modeHint').textContent = (m ? m.h : '') + (src === 'shamela' ? (['literal', 'words'].includes(form.mode.value) ? ' — في كل كتب المكتبة السحابية (يحتاج إنترنت).' : ' — في فهرس OpenITI كاملاً.') : '');
      Store.set('searchState2', { source: src, mode: form.mode.value });
    };
    form.addEventListener('change', updateHint);
    updateHint();

    function renderRecent() {
      const h = settings.saveHistory ? Store.get('history', []) : [];
      $('#recent').innerHTML = h.length ? `<div class="recent"><span>عمليات بحث سابقة:</span>${h.map((x, i) => `<button type="button" data-h="${i}" title="${esc(SOURCES[x.source])} · ${esc(modeLabel(x.mode))}">${esc(x.q)}</button>`).join('')}</div>` : '';
      $$('[data-h]', $('#recent')).forEach(b => b.addEventListener('click', () => {
        const x = h[+b.dataset.h];
        form.q.value = x.q;
        form.querySelector(`[name=source][value="${x.source}"]`).checked = true;
        form.querySelector(`[name=mode][value="${x.mode}"]`).checked = true;
        updateHint(); run();
      }));
    }

    async function run() {
      const q = form.q.value.trim();
      const source = form.source.value, mode = form.mode.value;
      if (!q) { toast('اكتب عبارة البحث أولاً'); form.q.focus(); return; }
      out.innerHTML = skeleton();
      try {
        if (phraseMode(mode)) {
          pushHistory({ q, source, mode }); renderRecent();
          await renderPhrase(out, { q, mode, source }); return;
        }
        const res = await P[source].search({ q, mode });
        renderResults(out, res, { source, mode, q });
        pushHistory({ q, source, mode }); renderRecent();
      } catch (err) {
        out.innerHTML = `<div class="notice notice-warn">${icon('info')}<div>${esc(err.message)}</div></div>`;
      }
    }
    form.addEventListener('submit', e => { e.preventDefault(); run(); });
    renderRecent();
    if (initialQ) run();
  };

  /* ---------- المكتبة السحابية (OpenITI) ---------- */
  const cloudState = { mode: 'general', q: '', century: '', subject: '', book: '' };
  Views.shamela = async () => {
    const TABS = [
      ['general', 'بحث عام'], ['title', 'باسم الكتاب'], ['author', 'باسم المؤلف'], ['literal', 'عبارة / نص حرفي'],
      ['words', 'كلمات مفتاحية'], ['semantic', 'بحث دلالي']
    ];
    const phrase = phraseMode;
    view.innerHTML = `${pageHead('المكتبة الشاملة السحابية', 'بحث حقيقي في نصوص التراث العربي عبر الإنترنت، مع عرض كل نص بمصدره وطبعته وجزئه وصفحته، واستيراد ما تحتاجه إلى مكتبتك.',
      `<a class="btn btn-outline" href="${P.CONFIG.shamela.officialSite}" target="_blank" rel="noopener noreferrer">${icon('external')} زيارة المكتبة الشاملة</a>
       <a class="btn btn-outline" href="#/compare">${icon('compare')} المقارنة</a>`)}
      <div class="notice notice-info">${icon('info')}<div><strong>مصدر هذا القسم: مدوّنة OpenITI الأكاديمية المفتوحة</strong> (<span id="cloudTotal">نحو ٨٧٠٠</span> كتاب عربي، وكثير منها منقول أصلاً من المكتبة الشاملة)، ونصوصها تُجلب مباشرة من مستودعاتها العامة.
        هذا <strong>ليس اتصالاً بموقع shamela.ws</strong>؛ التكامل المباشر معه يتطلب صلاحية API رسمية، والبنية مهيّأة لذلك. نصوص OpenITI محرَّرة رقمياً وقد تختلف يسيراً عن الطبعات الورقية.</div></div>
      <div class="card">
        <div class="tabs" role="tablist" aria-label="نوع البحث">
          ${TABS.map(([k, t]) => `<button class="tab ${k === cloudState.mode ? 'active' : ''}" role="tab" aria-selected="${k === cloudState.mode}" data-mode="${k}">${t}</button>`).join('')}
        </div>
        <form id="shForm" role="search">
          <div class="search-input">${icon('search')}<input name="q" type="search" aria-label="نص البحث" autocomplete="off" value="${esc(cloudState.q)}"><button class="btn btn-primary" type="submit">بحث</button></div>
          <div class="filters" id="shFilters">
            <div class="field"><label class="field-label" for="fCentury">القرن الهجري (وفاة المؤلف)</label><select class="select" id="fCentury" name="century"><option value="">كل القرون</option></select></div>
            <div class="field"><label class="field-label" for="fSubject">الموضوع</label><select class="select" id="fSubject" name="subject"><option value="">كل الموضوعات</option></select></div>
            <button type="button" class="btn btn-ghost" id="clearF">مسح الفلاتر</button>
          </div>
        </form>
        <div id="scopeBox"></div>
        <p class="hint" id="shHint"></p>
      </div>
      <div id="shResults">${empty('جارٍ تحميل الفهرس…', 'يُحمَّل فهرس الكتب مرة واحدة من ملفات المنصة.', 'cloud')}</div>`;

    const form = $('#shForm'), out = $('#shResults');
    const placeholders = { general: 'اكتب كلمة أو عبارة أو اسم كتاب أو مؤلف…', title: 'اكتب اسم الكتاب… مثل: الإصابة، تاريخ بغداد', author: 'اكتب اسم المؤلف… مثل: ابن حجر، الذهبي', literal: 'اكتب العبارة كما وردت…', words: 'اكتب الكلمات المفتاحية…', semantic: 'صِف المعنى الذي تبحث عنه…' };
    const hints = {
      general: 'يبحث في أسماء الكتب والمؤلفين ونصوص الكتب كلها دفعة واحدة. البحث في النصوص يحتاج إنترنت.',
      title: 'يبحث في عناوين كتب الفهرس كله فوراً، ولا يحتاج إنترنت.',
      author: 'يبحث في أسماء المؤلفين في الفهرس كله فوراً، ولا يحتاج إنترنت.',
      literal: 'يطابق العبارة بلفظها في نصوص كل كتب المكتبة، مع تجاوز التشكيل والهمزات والسوابق المتصلة (و، ف، بـ، لـ، الـ).',
      words: 'يجد المواضع التي تتقارب فيها كل الكلمات (ضمن ٤٠ كلمة) بأي ترتيب، في نصوص كل كتب المكتبة.',
      semantic: 'غير متاح بعد: يتطلب فهرس تضمين على خادم.'
    };

    function renderScope() {
      const box = $('#scopeBox'); if (!box) return;
      const b = phrase(cloudState.mode) && cloudState.book ? Cloud.byId(cloudState.book) : null;
      box.innerHTML = b ? `<div class="scope-box"><strong>${icon('books', 'ic-sm')} البحث داخل كتاب:</strong>
        <span class="chip scope-chip">${esc(b.title)} <small>${esc(b.author)}</small><button type="button" id="unBook" aria-label="العودة إلى البحث في كل الكتب">×</button></span></div>` : '';
      $('#shFilters').hidden = !!b;
      if (b) $('#unBook').addEventListener('click', () => { cloudState.book = ''; renderScope(); if (form.q.value.trim()) run(); });
    }

    function setMode(m) {
      cloudState.mode = m;
      $$('.tab', view).forEach(x => { x.classList.toggle('active', x.dataset.mode === m); x.setAttribute('aria-selected', x.dataset.mode === m); });
      form.q.placeholder = placeholders[m];
      $('#shHint').textContent = hints[m];
      renderScope();
    }

    let ran = false;
    async function run() {
      const q = form.q.value.trim();
      cloudState.q = q;
      if (!q && !(cloudState.mode === 'title' && (form.century.value || form.subject.value))) { toast('اكتب عبارة البحث أولاً'); form.q.focus(); return; }
      ran = true;
      out.innerHTML = skeleton();
      try {
        if (phrase(cloudState.mode)) {
          pushHistory({ q, source: 'shamela', mode: cloudState.mode });
          await renderPhrase(out, { q, mode: cloudState.mode, source: 'shamela', filters: cloudState.book ? { book: cloudState.book } : { century: form.century.value, subject: form.subject.value } });
          return;
        }
        const res = await P.shamela.search({ q, mode: cloudState.mode, filters: { century: form.century.value, subject: form.subject.value } });
        renderResults(out, res, { source: 'shamela', mode: cloudState.mode, q });
        if (q) pushHistory({ q, source: 'shamela', mode: cloudState.mode });
      } catch (err) {
        console.error(err);
        out.innerHTML = `<div class="notice notice-warn">${icon('info')}<div>${esc(err.message || err)}</div></div>`;
      }
    }

    $$('.tab', view).forEach(t => t.addEventListener('click', () => { setMode(t.dataset.mode); if (form.q.value.trim()) run(); else form.q.focus(); }));
    form.addEventListener('submit', e => { e.preventDefault(); run(); });
    setMode(cloudState.mode);

    try {
      const f = await Cloud.facets();
      if (!$('#fCentury')) return; // غادر المستخدم الصفحة
      $('#cloudTotal').textContent = fmt(f.total);
      $('#fCentury').insertAdjacentHTML('beforeend', f.centuries.map(c => `<option value="${c}" ${String(c) === cloudState.century ? 'selected' : ''}>القرن ${fmt(c)}</option>`).join(''));
      $('#fSubject').insertAdjacentHTML('beforeend', f.subjects.map(s => `<option ${s === cloudState.subject ? 'selected' : ''}>${esc(s)}</option>`).join(''));
      $$('select', form).forEach(s => s.addEventListener('change', () => { cloudState.century = form.century.value; cloudState.subject = form.subject.value; if (ran || form.q.value.trim()) run(); }));
      $('#clearF').addEventListener('click', () => { $$('select', form).forEach(s => s.value = ''); cloudState.century = cloudState.subject = ''; if (ran) run(); });
      renderScope();
      if (cloudState.q) run();
      else out.innerHTML = empty(`فهرس ${fmt(f.total)} كتاب جاهز`, 'اكتب كلمة أو عبارة أو اسم كتاب أو مؤلف، وسيُبحث في الكتب كلها.', 'cloud');
    } catch (e) {
      out.innerHTML = `<div class="notice notice-warn">${icon('info')}<div>${esc(e.message || e)}</div></div>`;
    }
  };

  /* ---------- المكتبة الخاصة ---------- */
  const libState = { q: '', author: '', subject: '', sort: 'title', view: Store.get('libView', 'grid'), page: 1 };
  const PAGE_SIZE = 24;

  /* إضافة مجلد كامل: كل ملف يصير كتاباً جديداً (اسمه من اسم الملف) أو يُربط بكتاب موجود يطابق اسمه */
  const FOLDER_MAX = 500;
  const extOf = name => (name.split('.').pop() || '').toLowerCase();

  // أفضل كتاب موجود يطابق اسم الملف (أطول عنوان يحتويه اسم الملف أو العكس)
  function matchBook(fileName, books) {
    const fn = N(titleFromFile(fileName));
    if (fn.length < 3) return null;
    let best = null, bestLen = 0;
    for (const b of books) {
      const bt = N(b.title);
      if (bt.length < 4) continue;
      if ((fn.includes(bt) || bt.includes(fn)) && bt.length > bestLen) { best = b; bestLen = bt.length; }
    }
    return best;
  }

  function openFolderPicker() {
    const input = document.createElement('input');
    input.type = 'file'; input.multiple = true;
    // نافذة اختيار المجلد في ويندوز تعرض المجلدات فقط (لا الملفات) — هذا طبيعي؛ الملفات تُقرأ بعد «Select Folder».
    // المتصفحات التي لا تدعم اختيار مجلد (بعض الجوالات) تختار ملفات متعددة بدلاً منه، ومعها فقط نحدد الصيغ.
    if ('webkitdirectory' in input) input.webkitdirectory = true;
    else input.accept = '.pdf,.docx,.txt';
    input.addEventListener('change', () => folderModal(Array.from(input.files || [])));
    input.click();
  }

  function folderModal(all) {
    if (!all.length) return;
    const sup = all.filter(f => Library.SUPPORTED.includes(extOf(f.name)))
      .sort((a, b) => (a.webkitRelativePath || a.name).localeCompare(b.webkitRelativePath || b.name, 'ar'));
    const rows = sup.slice(0, FOLDER_MAX);
    const books = Library.all();
    const plan = rows.map(f => {
      const m = matchBook(f.name, books);
      return { file: f, on: true, target: m ? m.id : '', title: titleFromFile(f.name), author: '' };
    });
    const bookOpts = books.slice().sort((a, b) => N(a.title).localeCompare(N(b.title), 'ar'))
      .map(b => `<option value="${esc(b.id)}">${esc(b.title)} — ${esc(b.author)}</option>`).join('');

    const rowHtml = (p, i) => `<div class="fold-row" data-i="${i}">
        <label class="fold-check"><input type="checkbox" data-on ${p.on ? 'checked' : ''}>
          <span class="fold-name" title="${esc(p.file.webkitRelativePath || p.file.name)}">${esc(p.file.webkitRelativePath || p.file.name)}</span>
          <span class="small muted">${esc(extOf(p.file.name).toUpperCase())} · ${fmtBytes(p.file.size)}</span></label>
        <div class="fold-fields">
          <select class="select" data-target aria-label="الكتاب الذي يُضاف إليه الملف">
            <option value="">كتاب جديد</option>${bookOpts}
          </select>
          <input class="input" data-title value="${esc(p.title)}" placeholder="اسم الكتاب" aria-label="اسم الكتاب" ${p.target ? 'hidden' : ''}>
          <input class="input" data-author placeholder="المؤلف (اختياري)" aria-label="المؤلف" ${p.target ? 'hidden' : ''}>
          ${p.target ? `<span class="status status-ready fold-match">مطابق لكتاب في مكتبتك</span>` : ''}
        </div>
      </div>`;

    let closeFn = null, busy = false;
    const countOn = () => plan.filter(p => p.on).length;

    modal({
      title: 'إضافة كتب من مجلد', wide: true,
      body: `<p>عُثر على <strong>${fmt(all.length)}</strong> ملف، منها <strong>${fmt(sup.length)}</strong> بصيغ مدعومة (PDF و DOCX و TXT).
          ${sup.length > FOLDER_MAX ? `<br><span class="muted">تُعرض أول ${fmt(FOLDER_MAX)} ملف فقط؛ أضف الباقي على دفعة ثانية.</span>` : ''}</p>
        ${rows.length ? `
        <p class="hint">كل ملف يُضاف <strong>كتاباً جديداً</strong> باسم الملف (يمكنك تعديله)، أو يُربط بكتاب موجود إذا اخترته من القائمة. الملفات التي يطابق اسمها كتاباً في مكتبتك اختيرت له تلقائياً.</p>
        <div class="fold-tools">
          <label class="fold-all"><input type="checkbox" id="foldAll" checked> تحديد الكل</label>
          <input class="input" id="foldAuthor" placeholder="مؤلف واحد لكل الكتب الجديدة (اختياري)" aria-label="مؤلف موحّد للكتب الجديدة">
        </div>
        <div class="fold-list">${plan.map(rowHtml).join('')}</div>
        <p class="hint">بعد الإضافة يُستخرج نص الملفات واحداً بعد الآخر. ملف PDF المصوَّر يحتاج تعرّفاً ضوئياً تبدؤه من صفحة كتابه لأنه يأخذ وقتاً طويلاً.</p>
        <div id="foldProg"></div>` : `<div class="notice notice-warn">${icon('info')}<div>لا توجد في هذا المجلد ملفات بصيغة مدعومة.</div></div>`}`,
      onOpen: (root, close) => {
        closeFn = close;
        if (!rows.length) return;
        const btn = $('[data-act="0"]', root);
        const refresh = () => { btn.textContent = `إضافة المحدد (${fmt(countOn())})`; btn.disabled = !countOn() || busy; $('#foldAll', root).checked = countOn() === plan.length; };
        $$('.fold-row', root).forEach(row => {
          const p = plan[+row.dataset.i];
          const sel = $('[data-target]', row), ti = $('[data-title]', row), au = $('[data-author]', row);
          sel.value = p.target;
          $('[data-on]', row).addEventListener('change', e => { p.on = e.target.checked; row.classList.toggle('off', !p.on); refresh(); });
          sel.addEventListener('change', () => {
            p.target = sel.value; ti.hidden = au.hidden = !!p.target;
            const tag = $('.fold-match', row); if (tag) tag.remove();
          });
          ti.addEventListener('input', () => { p.title = ti.value; });
          au.addEventListener('input', () => { p.author = au.value; });
        });
        $('#foldAll', root).addEventListener('change', e => {
          plan.forEach(p => p.on = e.target.checked);
          $$('.fold-row', root).forEach(r => { $('[data-on]', r).checked = e.target.checked; r.classList.toggle('off', !e.target.checked); });
          refresh();
        });
        refresh();
      },
      actions: rows.length ? [
        { label: 'إضافة المحدد', cls: 'btn-primary', onClick: root => { if (!busy) runFolderImport(root); return false; } },
        { label: 'إلغاء' }
      ] : [{ label: 'إغلاق', cls: 'btn-primary' }]
    });

    async function runFolderImport(root) {
      const todo = plan.filter(p => p.on);
      if (!todo.length) return;
      const bad = todo.find(p => !p.target && !(p.title || '').trim());
      if (bad) { toast('اسم الكتاب مطلوب: ' + bad.file.name, 'error'); return; }
      busy = true;
      $$('button, input, select', root).forEach(el => el.disabled = true);
      const prog = $('#foldProg', root);
      const shared = ($('#foldAuthor', root).value || '').trim();
      let newBooks = 0, linked = 0, files = 0, queued = 0, failed = 0;
      for (let i = 0; i < todo.length; i++) {
        const p = todo[i];
        prog.innerHTML = `<p class="hint"><span class="spin" aria-hidden="true"></span> جارٍ الإضافة: ${fmt(i + 1)} من ${fmt(todo.length)} — ${esc(p.file.name)}</p>${progressBar(i / todo.length)}`;
        try {
          let bookId = p.target;
          if (!bookId) {
            const b = Library.addBook({ title: p.title.trim(), author: (p.author || '').trim() || shared || 'غير محدد' });
            bookId = b.id; newBooks++;
          } else linked++;
          const r = await addFilesToBook(bookId, [p.file], { quiet: true });
          files += r.added; queued += r.queued; failed += r.failed;
        } catch (e) {
          console.error(e); failed++;
          if (Store.isQuotaError && Store.isQuotaError(e) || (TextDB.isQuotaError && TextDB.isQuotaError(e))) {
            toast('امتلأت مساحة التخزين في المتصفح — توقفت الإضافة', 'error'); break;
          }
        }
      }
      busy = false;
      if (closeFn) closeFn();
      const parts = [];
      if (newBooks) parts.push(`${fmt(newBooks)} كتاب جديد`);
      if (linked) parts.push(`${fmt(linked)} ملف رُبط بكتاب موجود`);
      toast(`تمت الإضافة: ${parts.join('، ') || 'لا شيء'}${queued ? ` — بدأ استخراج النص (${fmt(queued)} ملف)` : ''}${failed ? ` — تعذّر ${fmt(failed)}` : ''}`, failed && !files ? 'error' : 'success');
      updateNavBadges && updateNavBadges();
      if (currentRoute()[0] === 'library') Views.library(); else location.hash = '#/library';
    }
  }

  // اسم مقترح للكتاب من اسم الملف: بلا امتداد، والشرطات والشرطات السفلية مسافات
  const titleFromFile = name => name.replace(/\.[^.]+$/, '').replace(/[_]+/g, ' ').replace(/\s+/g, ' ').trim();

  function addBookModal() {
    let picked = null;
    modal({
      title: 'إضافة كتاب جديد إلى المكتبة',
      body: `<div class="form-grid">
          <div class="field full"><label class="field-label" for="nbTitle">اسم الكتاب *</label><input class="input" id="nbTitle" required></div>
          <div class="field"><label class="field-label" for="nbAuthor">المؤلف *</label><input class="input" id="nbAuthor" required></div>
          <div class="field"><label class="field-label" for="nbSubject">الموضوع</label><input class="input" id="nbSubject" placeholder="مثال: علوم الحديث"></div>
          <div class="field full">
            <span class="field-label">ملف الكتاب <span class="muted">(اختياري)</span></span>
            <div class="nb-file">
              <button type="button" class="btn btn-outline btn-sm" id="nbPick">${icon('upload')} اختيار ملف</button>
              <span class="small muted" id="nbFileName">PDF أو DOCX أو TXT — يمكنك إضافته لاحقاً من صفحة الكتاب</span>
              <button type="button" class="btn btn-ghost btn-sm" id="nbClear" hidden>إزالة</button>
              <input type="file" id="nbFile" accept=".pdf,.docx,.txt" hidden>
            </div>
          </div>
        </div>
        <p class="hint">مع الملف: يبدأ استخراج نصه مباشرة بعد الإضافة. بدونه: يُضاف الكتاب كبطاقة بحالة «لم تتم إضافة الملف بعد».</p>`,
      onOpen: root => {
        const inp = $('#nbFile', root), nameEl = $('#nbFileName', root), clr = $('#nbClear', root);
        $('#nbPick', root).addEventListener('click', () => inp.click());
        inp.addEventListener('change', () => {
          const f = inp.files && inp.files[0];
          if (!f) return;
          const ext = (f.name.split('.').pop() || '').toLowerCase();
          if (!Library.SUPPORTED.includes(ext)) { toast('صيغة غير مدعومة: ' + f.name, 'error'); inp.value = ''; return; }
          picked = f;
          nameEl.textContent = `${f.name} — ${fmtBytes(f.size)}`;
          nameEl.classList.remove('muted');
          clr.hidden = false;
          const t = $('#nbTitle', root);
          if (!t.value.trim()) t.value = titleFromFile(f.name);
        });
        clr.addEventListener('click', () => {
          picked = null; inp.value = '';
          nameEl.textContent = 'PDF أو DOCX أو TXT — يمكنك إضافته لاحقاً من صفحة الكتاب';
          nameEl.classList.add('muted'); clr.hidden = true;
        });
      },
      actions: [
        { label: 'إضافة الكتاب', cls: 'btn-primary', onClick: root => {
          const title = $('#nbTitle', root).value.trim(), author = $('#nbAuthor', root).value.trim();
          if (!title || !author) { toast('اسم الكتاب والمؤلف مطلوبان', 'error'); return false; }
          const b = Library.addBook({ title, author, subject: $('#nbSubject', root).value.trim() });
          toast('تمت إضافة الكتاب', 'success');
          location.hash = '#/book/' + encodeURIComponent(b.id);
          if (picked) { const f = picked; setTimeout(() => handleFiles(b.id, [f]), 0); }
        } },
        { label: 'إلغاء' }
      ]
    });
  }

  Views.library = () => {
    const books = Library.all();
    const authors = [...new Set(books.map(b => b.author))].sort((a, b) => N(a).localeCompare(N(b), 'ar'));
    const subjects = [...new Set(books.map(b => b.subject))].sort((a, b) => N(a).localeCompare(N(b), 'ar'));
    view.innerHTML = `${pageHead('المكتبة الخاصة', 'مكتبتك الشخصية. الكتب المعروضة هي قائمة الكتب المطلوبة، ولا يصبح أي كتاب قابلاً للبحث الكامل إلا بعد إضافة ملفه فعلياً.',
      `<button class="btn btn-primary" id="addBook">${icon('plus')} إضافة كتاب</button>
       <button class="btn btn-outline" id="pickFolder" title="افتح المجلد ثم اضغط Select Folder — نافذة ويندوز تعرض المجلدات فقط ولا تُظهر الملفات، وهذا طبيعي">${icon('folder')} اختيار مجلد</button>
       <button class="btn btn-outline" id="driveBtn">${icon('drive')} Google Drive</button>`)}
      <div class="card toolbar">
        <div class="search-input sm">${icon('search')}<input id="libQ" type="search" placeholder="تصفية باسم الكتاب أو المؤلف (للبحث داخل النصوص استخدم محرك البحث)…" title="هذا المربع يصفّي قائمة الكتب بالعنوان أو المؤلف فقط. للبحث عن كلمة داخل نصوص الكتب استخدم «محرك البحث العلمي»." aria-label="تصفية الكتب بالعنوان أو المؤلف" value="${esc(libState.q)}"></div>
        <select class="select" id="libAuthor" aria-label="تصفية حسب المؤلف"><option value="">كل المؤلفين</option>${authors.map(a => `<option ${a === libState.author ? 'selected' : ''}>${esc(a)}</option>`).join('')}</select>
        <select class="select" id="libSubject" aria-label="تصفية حسب الموضوع"><option value="">كل الموضوعات</option>${subjects.map(a => `<option ${a === libState.subject ? 'selected' : ''}>${esc(a)}</option>`).join('')}</select>
        <select class="select" id="libSort" aria-label="الترتيب">
          <option value="title">ترتيب أبجدي: الكتاب</option>
          <option value="author">ترتيب أبجدي: المؤلف</option>
          <option value="death">حسب وفاة المؤلف (الأقدم أولاً)</option>
          <option value="status">حسب حالة الملف</option>
        </select>
        <div class="view-toggle" role="group" aria-label="طريقة العرض">
          <button data-view="grid" aria-label="عرض شبكي" class="${libState.view === 'grid' ? 'active' : ''}">${icon('grid')}</button>
          <button data-view="list" aria-label="عرض قائمة" class="${libState.view === 'list' ? 'active' : ''}">${icon('list')}</button>
        </div>
      </div>
      <div class="lib-meta"><span id="libCount"></span>
        <span class="legend"><span class="status status-none">لم يُضف الملف</span><span class="status status-working">جارٍ الاستخراج</span><span class="status status-ready">قابل للبحث</span><span class="status status-failed">تعذّر الاستخراج</span></span>
      </div>
      <div id="libList"></div>
      <div id="libPager"></div>`;

    $('#libSort').value = libState.sort;
    $('#addBook').addEventListener('click', addBookModal);
    $('#pickFolder').addEventListener('click', openFolderPicker);
    $('#driveBtn').addEventListener('click', driveInfo);
    let tmr;
    $('#libQ').addEventListener('input', e => { clearTimeout(tmr); tmr = setTimeout(() => { libState.q = e.target.value; libState.page = 1; renderLib(); }, 150); });
    $('#libAuthor').addEventListener('change', e => { libState.author = e.target.value; libState.page = 1; renderLib(); });
    $('#libSubject').addEventListener('change', e => { libState.subject = e.target.value; libState.page = 1; renderLib(); });
    $('#libSort').addEventListener('change', e => { libState.sort = e.target.value; renderLib(); });
    $$('[data-view]', view).forEach(b => b.addEventListener('click', () => {
      libState.view = b.dataset.view; Store.set('libView', libState.view);
      $$('[data-view]', view).forEach(x => x.classList.toggle('active', x === b)); renderLib();
    }));
    renderLib();
  };

  function renderLib() {
    const all = Library.all();
    const nq = N(libState.q);
    const stRank = { ready: 0, pending: 1, none: 2 };
    let list = all.filter(b =>
      (!nq || N(b.title + ' ' + b.author + ' ' + (b.authorFull || '')).includes(nq)) &&
      (!libState.author || b.author === libState.author) &&
      (!libState.subject || b.subject === libState.subject));
    const byTitle = (a, b) => N(a.title).localeCompare(N(b.title), 'ar') || N(a.author).localeCompare(N(b.author), 'ar');
    const sorters = {
      title: byTitle,
      author: (a, b) => N(a.author).localeCompare(N(b.author), 'ar') || byTitle(a, b),
      death: (a, b) => (a.death || 9999) - (b.death || 9999) || byTitle(a, b),
      status: (a, b) => stRank[Library.status(a.id).key] - stRank[Library.status(b.id).key] || byTitle(a, b)
    };
    list.sort(sorters[libState.sort] || byTitle);

    const pages = Math.max(1, Math.ceil(list.length / PAGE_SIZE));
    libState.page = Math.min(libState.page, pages);
    const slice = list.slice((libState.page - 1) * PAGE_SIZE, libState.page * PAGE_SIZE);
    const q = (libState.q || '').trim();
    const inText = q ? `<a class="btn btn-primary btn-sm" href="#/search/private/${encodeURIComponent(q)}">${icon('search')} ابحث عن «${esc(q)}» داخل نصوص الكتب</a>` : '';
    $('#libCount').innerHTML = list.length
      ? `عرض <strong>${fmt(slice.length)}</strong> من <strong>${fmt(list.length)}</strong> كتاب${list.length !== all.length ? ` (الإجمالي ${fmt(all.length)})` : ''}`
      : `لا يوجد كتاب بهذا العنوان أو المؤلف (الإجمالي ${fmt(all.length)} كتب)`;

    const host = $('#libList');
    if (!list.length) {
      host.innerHTML = empty('لا يوجد كتاب بهذا العنوان أو المؤلف',
        q ? 'هذا المربع يبحث في أسماء الكتب والمؤلفين فقط. إن كنت تبحث عن كلمة داخل الكتب فاستخدم الزر أدناه.' : 'غيّر الفلاتر، أو أضف كتاباً جديداً.', 'books')
        + (inText ? `<div style="text-align:center;margin-top:-28px;padding-bottom:28px">${inText}</div>` : '');
    } else if (libState.view === 'grid') {
      host.innerHTML = `<div class="book-grid">${slice.map(b => `
        <a class="book-card" href="#/book/${encodeURIComponent(b.id)}" aria-label="${esc(b.title)} — ${esc(b.author)}">
          ${coverHtml(b)}
          <div class="book-info">
            <h3>${esc(b.title)}</h3><p>${esc(b.author)}${b.death ? ` <span class="small">(${deathTxt(b.death)})</span>` : ''}</p>
            <div class="book-foot"><span class="chip">${esc(b.subject)}</span>${statusHtml(Library.status(b.id))}</div>
            ${Library.status(b.id).key === 'working' ? progressBar(Library.status(b.id).progress) : ''}
          </div>
        </a>`).join('')}</div>`;
    } else {
      host.innerHTML = `<div class="book-list">${slice.map(b => `
        <a class="book-row" href="#/book/${encodeURIComponent(b.id)}">
          ${miniCover(b)}
          <div><strong>${esc(b.title)}</strong><div class="muted">${esc(b.author)}</div></div>
          <div class="muted hide-sm">${esc(b.subject)}</div>
          <div class="hide-sm">${statusHtml(Library.status(b.id))}</div>
          <span class="entry-go">${icon('chevL')}</span>
        </a>`).join('')}</div>`;
    }

    const pager = $('#libPager');
    if (pages <= 1) { pager.innerHTML = ''; return; }
    let btns = `<button data-p="${libState.page - 1}" ${libState.page === 1 ? 'disabled' : ''} aria-label="السابق">${icon('chevR', 'ic-sm')}</button>`;
    for (let p = 1; p <= pages; p++) {
      if (pages > 9 && Math.abs(p - libState.page) > 2 && p !== 1 && p !== pages) { if (!btns.endsWith('…')) btns += '<span>…</span>'; continue; }
      btns += `<button data-p="${p}" class="${p === libState.page ? 'active' : ''}">${fmt(p)}</button>`;
    }
    btns += `<button data-p="${libState.page + 1}" ${libState.page === pages ? 'disabled' : ''} aria-label="التالي">${icon('chevL', 'ic-sm')}</button>`;
    pager.innerHTML = `<div class="pager">${btns}</div>`;
    $$('[data-p]', pager).forEach(b => b.addEventListener('click', () => { libState.page = +b.dataset.p; renderLib(); window.scrollTo({ top: 0, behavior: 'smooth' }); }));
  }

  /* ---------- تفاصيل الكتاب ---------- */
  Views.book = (id) => {
    const b = Library.byId(id);
    if (!b) {
      view.innerHTML = `<a class="back-link" href="#/library">${icon('chevR', 'ic-sm')} العودة إلى المكتبة الخاصة</a>${empty('الكتاب غير موجود', 'ربما حُذف هذا الكتاب من مكتبتك.', 'books')}`;
      return;
    }
    setTitle(b.title);
    const files = Library.files(b.id);
    const st = Library.status(b.id);
    const ready = files.some(f => f.indexed);
    const unknown = 'غير محدد — لا تتوفر بيانات موثوقة للطبعة بعد';
    view.innerHTML = `
      <a class="back-link" href="#/library">${icon('chevR', 'ic-sm')} العودة إلى المكتبة الخاصة</a>
      <div class="card">
        <div class="book-hero">
          <div class="cover-col">
            ${coverHtml(b)}
            <div class="cover-tools">
              ${files.some(f => f.ext === 'pdf') ? `<button class="btn btn-ghost btn-sm" id="cvPage" title="اختر صفحة من ملف PDF لتكون الغلاف">${icon('image', 'ic-sm')} صفحة الغلاف</button>` : ''}
              <button class="btn btn-ghost btn-sm" id="cvImg" title="ارفع صورة غلاف (JPG أو PNG)">${icon('image', 'ic-sm')} صورة غلاف</button>
              ${Covers.get(b.id) ? `<button class="btn btn-ghost btn-sm" id="cvDel" title="العودة إلى الغلاف المصمَّم">${icon('trash', 'ic-sm')} إزالة</button>` : ''}
              <input type="file" id="cvImgIn" accept="image/jpeg,image/png,image/webp" hidden>
              <input type="file" id="cvPdfIn" accept="application/pdf,.pdf" hidden>
            </div>
          </div>
          <div>
            <h2>${esc(b.title)}</h2>
            <p class="by">${esc(b.authorFull || b.author)}${b.death ? ` — ${deathTxt(b.death)}` : ''}</p>
            <dl class="meta">
              <div><dt>اسم الكتاب</dt><dd>${esc(b.title)}</dd></div>
              <div><dt>المؤلف</dt><dd>${esc(b.author)}</dd></div>
              <div><dt>الموضوع</dt><dd>${esc(b.subject)}</dd></div>
              <div><dt>حالة الملف</dt><dd id="bookStatus">${statusHtml(st)}</dd></div>
              <div><dt>عدد الأجزاء</dt><dd class="${b.volumes ? '' : 'na'}">${b.volumes ? fmt(b.volumes) : unknown}</dd></div>
              <div><dt>عدد الصفحات</dt><dd class="${b.pages ? '' : 'na'}">${b.pages ? fmt(b.pages) : unknown}</dd></div>
            </dl>
            <div class="book-actions">
              <button class="btn btn-primary" id="addFileBtn">${icon('upload')} إضافة ملف الكتاب</button>
              <button class="btn btn-outline" id="driveBtn">${icon('drive')} من Google Drive</button>
              ${ready ? `<button class="btn btn-ghost" id="toSearch">${icon('search')} البحث في هذا الكتاب</button>` : ''}
              ${!b.builtin ? `<button class="btn btn-danger" id="delBook">${icon('trash')} حذف الكتاب</button>` : ''}
            </div>
          </div>
        </div>
      </div>

      ${ready ? `<div class="card" id="inBook">
        <h3 class="card-title">${icon('search')} البحث داخل الكتاب</h3>
        <form id="ibForm" role="search">
          <div class="pills" style="margin-bottom:12px">
            <label><input type="radio" name="mode" value="literal" checked><span>بحث حرفي</span></label>
            <label><input type="radio" name="mode" value="words"><span>بحث بالكلمات</span></label>
          </div>
          <div class="search-input">${icon('search')}<input name="q" type="search" placeholder="ابحث في نص الكتاب المضاف…" aria-label="بحث داخل الكتاب"><button class="btn btn-primary">بحث</button></div>
        </form>
        <div id="ibResults"></div>
      </div>` : `<div class="notice notice-info" style="margin-top:18px">${icon('info')}<div>هذا الكتاب <strong>غير قابل للبحث الكامل بعد</strong>. لا تُعرض أي نصوص أو اقتباسات منه قبل إضافة ملفه واستخراج نصه. يُستخرج النص داخل متصفحك (PDF صفحةً صفحة، وDOCX، وTXT فوراً) ويظهر التقدم أدناه. أبقِ الصفحة مفتوحة حتى يكتمل الاستخراج.</div></div>`}

      ${otiPanel(b, files)}

      <div class="card">
        <h3 class="card-title">${icon('file')} ملفات الكتاب</h3>
        <div class="dropzone" id="dz" tabindex="0" role="button" aria-label="اختر ملف الكتاب أو اسحبه هنا">
          ${icon('upload')}
          <p><strong>اسحب ملف الكتاب هنا</strong> أو اضغط للاختيار من جهازك</p>
          <p class="muted small">يُحفظ الملف في متصفحك فقط، ولا يُرفع إلى أي خادم.</p>
          <div class="formats"><span class="chip">PDF</span><span class="chip">DOCX</span><span class="chip">TXT</span></div>
        </div>
        <input type="file" id="fileIn" accept=".pdf,.docx,.txt" multiple hidden>
        ${files.length ? `<ul class="file-list">${files.map(f => `
          <li class="file-item">
            <span class="file-ext ${f.ext}">${f.ext.toUpperCase()}</span>
            <div class="grow"><strong title="${esc(f.name)}">${esc(f.name)}</strong>
              <small>${fmtBytes(f.size)} · أُضيف في ${fmtDate(f.addedAt)}</small>
              ${f.state === 'extracting' || f.state === 'queued'
                ? `<div class="job" data-job="${f.id}">${jobInner(f)}</div>`
                : `<small>${fileStateLine(f)} — ${esc(!f.state && !f.indexed ? 'أُضيف هذا الملف قبل تفعيل الاستخراج. أزِله ثم أضفه من جديد ليبدأ الاستخراج.' : (f.note || ''))}</small>
                   ${Library.isScanned(f) || f.phase === 'ocr' ? ocrPanel(b.id, f) : ''}`}
            </div>
            <button class="icon-btn" data-rm="${f.id}" aria-label="إزالة الملف ${esc(f.name)}">${icon('trash')}</button>
          </li>`).join('')}</ul>` : `<p class="muted small" style="margin-top:12px">لم تتم إضافة أي ملف لهذا الكتاب بعد.</p>`}
      </div>`;

    const fileIn = $('#fileIn'), dz = $('#dz');
    const pick = () => fileIn.click();
    $('#addFileBtn').addEventListener('click', pick);
    dz.addEventListener('click', pick);
    dz.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); pick(); } });
    ['dragenter', 'dragover'].forEach(ev => dz.addEventListener(ev, e => { e.preventDefault(); dz.classList.add('drag'); }));
    ['dragleave', 'drop'].forEach(ev => dz.addEventListener(ev, e => { e.preventDefault(); dz.classList.remove('drag'); }));
    dz.addEventListener('drop', e => handleFiles(b.id, e.dataTransfer.files));
    fileIn.addEventListener('change', () => handleFiles(b.id, fileIn.files));
    $('#driveBtn').addEventListener('click', driveInfo);
    /* أدوات الغلاف */
    const cvImgIn = $('#cvImgIn'), cvPdfIn = $('#cvPdfIn');
    $('#cvImg').addEventListener('click', () => cvImgIn.click());
    cvImgIn.addEventListener('change', async () => {
      const f = cvImgIn.files[0]; if (!f) return;
      try { await Covers.set(b.id, await imageToCover(f), { from: 'image', file: f.name }); toast('حُفظ الغلاف', 'success'); Views.book(b.id); }
      catch (e) { toast(e.message || 'تعذّر حفظ الغلاف', 'error'); }
    });
    const cvDel = $('#cvDel');
    if (cvDel) cvDel.addEventListener('click', async () => { await Covers.remove(b.id); toast('أُعيد الغلاف المصمَّم'); Views.book(b.id); });
    const cvPage = $('#cvPage');
    const coverFromPage = async (file) => {
      const meta = Covers.meta(b.id);
      modal({
        title: 'صفحة الغلاف',
        body: `<p>اختر رقم الصفحة في الملف <strong>${esc(file.name)}</strong> التي تُعرض غلافاً للكتاب (الأولى غالباً، وقد يكون الغلاف في الثانية إن كانت الأولى بيضاء).</p>
               <div class="field" style="max-width:160px;margin-top:10px"><label class="field-label" for="cvN">رقم الصفحة</label><input class="input" id="cvN" type="number" min="1" value="${meta && meta.page ? meta.page : 1}"></div>`,
        actions: [{ label: 'اعتماد', cls: 'btn-primary', onClick: async () => {
          const n = parseInt(($('#cvN') || {}).value, 10) || 1;
          toast('جارٍ إعداد الغلاف…');
          if (await autoCover(b.id, file, { force: true, page: n })) { toast('حُفظ الغلاف', 'success'); const [rn, rp] = currentRoute(); if (rn === 'book' && rp === b.id) Views.book(b.id); }
          else toast('تعذّر صنع الغلاف من هذه الصفحة', 'error');
        } }, { label: 'إلغاء' }]
      });
    };
    if (cvPage) cvPage.addEventListener('click', () => {
      // ملف PDF ما زال في ذاكرة الجلسة؟ وإلا يُطلب من الباحث اختياره (لا تُحفظ ملفات PDF نفسها في المتصفح)
      const pdf = files.filter(f => f.ext === 'pdf').map(f => Extractor.getFile(f.id)).find(Boolean);
      if (pdf) coverFromPage(pdf);
      else { toast('اختر ملف PDF للكتاب من جهازك لعرض صفحاته'); cvPdfIn.click(); }
    });
    cvPdfIn.addEventListener('change', () => { const f = cvPdfIn.files[0]; if (f) coverFromPage(f); });
    $$('[data-rm]', view).forEach(btn => btn.addEventListener('click', () => {
      const f = files.find(x => x.id === btn.dataset.rm);
      modal({
        title: 'إزالة الملف',
        body: `<p>هل تريد إزالة الملف <strong>${esc(f.name)}</strong> من هذا الكتاب؟ سيُحذف من تخزين المتصفح المحلي فقط، ولن يتأثر الملف الأصلي على جهازك.</p>`,
        actions: [{ label: 'إزالة', cls: 'btn-danger', onClick: () => { Library.removeFile(b.id, f.id); toast('أُزيل الملف'); Views.book(b.id); } }, { label: 'إلغاء' }]
      });
    }));
    const otiGo = $('#otiGo');
    if (otiGo) otiGo.addEventListener('click', async () => {
      const uri = ($('input[name=otiVer]:checked', view) || {}).value;
      if (!uri) return;
      otiGo.disabled = true; busyImports.add(b.id);
      const st = html => { if ($('#otiStatus')) $('#otiStatus').innerHTML = html; };
      try {
        const r = await OpenITI.importVersion(b.id, uri, (p, stage) =>
          st(`<span class="spin" aria-hidden="true"></span> ${esc(stage)} <strong>${pct(p)}</strong>`));
        toast(`استُورد «${b.title}» من OpenITI — ${fmt(r.pages)} صفحة قابلة للبحث`, 'success');
        busyImports.delete(b.id);
        const [rn, rp] = currentRoute();
        if (rn === 'book' && rp === b.id) Views.book(b.id);
        updateNavBadges();
      } catch (e) {
        console.error(e); busyImports.delete(b.id);
        st(`<span class="status status-failed">تعذّر الاستيراد: ${esc(e.message || e)}</span> تحقّق من اتصال الإنترنت ثم أعد المحاولة.`);
        if ($('#otiGo')) $('#otiGo').disabled = false;
      }
    });
    $$('[data-ocrbox]', view).forEach(box => {
      const n = Number($('[data-ocr-to]', box).max);
      $$('[data-ocr-preset]', box).forEach(btn => btn.addEventListener('click', () => {
        $('[data-ocr-from]', box).value = 1;
        $('[data-ocr-to]', box).value = btn.dataset.ocrPreset === 'test' ? Math.min(10, n) : n;
      }));
      const start = $('[data-ocr-start]', box);
      if (start) start.addEventListener('click', () => {
        let from = parseInt($('[data-ocr-from]', box).value, 10) || 1;
        let to = parseInt($('[data-ocr-to]', box).value, 10) || n;
        from = Math.max(1, Math.min(n, from)); to = Math.max(from, Math.min(n, to));
        const r = Extractor.startOcr(b.id, start.dataset.ocrStart, { from, to });
        if (!r.ok) { toast(r.reason, 'error'); return; }
        toast(`بدأ التعرّف الضوئي على الصفحات ${fmt(from)}–${fmt(to)}`, 'success');
        Views.book(b.id);
      });
    });
    const del = $('#delBook');
    if (del) del.addEventListener('click', () => modal({
      title: 'حذف الكتاب',
      body: `<p>سيُحذف كتاب <strong>${esc(b.title)}</strong> وملفاته من مكتبتك المحلية. لا يمكن التراجع عن ذلك.</p>`,
      actions: [{ label: 'حذف', cls: 'btn-danger', onClick: () => { Library.removeBook(b.id); toast('حُذف الكتاب'); location.hash = '#/library'; } }, { label: 'إلغاء' }]
    }));
    const ts = $('#toSearch');
    if (ts) ts.addEventListener('click', () => { $('#inBook').scrollIntoView({ behavior: 'smooth' }); $('#ibForm').q.focus(); });
    const ib = $('#ibForm');
    if (ib) ib.addEventListener('submit', async e => {
      e.preventDefault();
      const q = ib.q.value.trim(); if (!q) return;
      const mode = ib.mode.value;
      const out = $('#ibResults'); out.innerHTML = skeleton(2);
      const res = await P.private.search({ q, mode, filters: { bookId: b.id } });
      res.notice = null;
      renderResults(out, res, { source: 'private', mode, q });
    });
  };

  async function handleFiles(bookId, fileList) {
    const files = Array.from(fileList || []);
    if (!files.length) return;
    const { added, indexed, queued } = await addFilesToBook(bookId, files);
    if (queued) toast(`بدأ استخراج النص (${fmt(queued)} ملف) — تابع التقدم في صفحة الكتاب`, 'success');
    else if (indexed) toast(`أُضيف ${fmt(added)} ملف وفُهرس للبحث`, 'success');
    Views.book(bookId);
  }

  // إضافة ملفات إلى كتاب دون تغيير الصفحة المعروضة (تُستعمل أيضاً في إضافة المجلد)
  async function addFilesToBook(bookId, files, { quiet = false } = {}) {
    let added = 0, indexed = 0, queued = 0, failed = 0;
    for (const f of files) {
      // الملف نفسه أُضيف سابقاً وهو مصوَّر؟ نربطه بسجله لاستئناف التعرّف الضوئي بدل تكراره
      const same = Library.findSame(bookId, f.name, f.size);
      // غلاف الكتاب من أول صفحة في PDF (إن لم يكن له غلاف بعد) — في الخلفية دون تعطيل الإضافة
      if (!Covers.get(bookId)) autoCover(bookId, f).then(ok => {
        if (!ok) return;
        const [rn, rp] = currentRoute();
        if (rn === 'book' && rp === bookId && !$('.modal-backdrop, .modal')) Views.book(bookId);
        else if (rn === 'library') Views.library();
      });
      if (same) {
        Extractor.attach(same.id, f);
        const wasRunning = same.phase === 'ocr' && (same.ocrDone || 0) > 0 && (same.ocrDone || 0) < (same.pagesTotal || 0);
        if (wasRunning) {
          Extractor.startOcr(bookId, same.id, { from: same.ocrFrom || 1, to: same.ocrTo || same.pagesTotal });
          if (!quiet) toast(`استُؤنف التعرّف الضوئي من حيث توقف (${fmt(same.ocrDone)} صفحة منجزة)`, 'success');
        } else {
          if (!same.scanned) Library.updateFile(bookId, same.id, { scanned: true, state: 'needs-ocr' });
          if (!quiet) toast('رُبط الملف بسجله — اختر الصفحات ثم اضغط «بدء التعرّف الضوئي»', 'success');
        }
        added++;
        continue;
      }
      const r = await Library.addFile(bookId, f);
      if (!r.ok) { failed++; if (!quiet) toast(r.reason, 'error'); continue; }
      added++;
      if (r.meta.indexed) indexed++;
      if (r.needsExtraction) { Extractor.enqueue(bookId, r.meta.id, f); queued++; }
    }
    return { added, indexed, queued, failed };
  }

  /* ---------- مقارنة الأقوال ---------- */
  Views.compare = () => {
    const c = getCompare();
    const sorters = {
      added: (a, b) => a.addedAt - b.addedAt,
      author: (a, b) => N(a.author).localeCompare(N(b.author), 'ar'),
      book: (a, b) => N(a.book).localeCompare(N(b.book), 'ar')
    };
    const items = c.items.slice().sort(sorters[c.sort] || sorters.added);
    const anyDemo = items.some(x => x.demo);
    view.innerHTML = `${pageHead('مقارنة الأقوال والمصادر', 'اعرض نصوص عدة مؤلفين في موضوع واحد جنباً إلى جنب. النص المنقول منفصل بصرياً عن أي تحليل آلي.',
      `<button class="btn btn-primary" id="addManual">${icon('plus')} إضافة نص يدوياً</button>
       <a class="btn btn-outline" href="#/shamela">${icon('search')} البحث عن نصوص</a>`)}
      <div class="card">
        <div class="compare-bar">
          <div class="field"><label class="field-label" for="cTopic">موضوع المقارنة</label><input class="input" id="cTopic" placeholder="مثال: تعريف الحديث الحسن" value="${esc(c.topic)}"></div>
          <div class="field" style="flex:0 1 240px"><label class="field-label" for="cSort">ترتيب الأعمدة</label>
            <select class="select" id="cSort">
              <option value="added">حسب ترتيب الإضافة</option>
              <option value="author">أبجدياً حسب المؤلف</option>
              <option value="book">أبجدياً حسب الكتاب</option>
            </select></div>
          ${items.length ? `<button class="btn btn-ghost" id="cClear">${icon('trash')} تفريغ المقارنة</button>` : ''}
        </div>
        <p class="hint">${icon('scale', 'ic-sm')} ترتيب الأعمدة يتبع اختيارك المعلن فقط؛ لا يوجد أي ترتيب خفي أو تفضيل مذهبي.</p>
      </div>
      ${anyDemo ? `<div class="notice notice-warn" style="margin-top:18px">${icon('info')}<div>بعض النصوص المعروضة <strong>بيانات توضيحية</strong> من واجهة المكتبة الشاملة التجريبية، وليست أقوالاً حقيقية.</div></div>` : ''}
      ${items.length ? `<div class="compare-cols">${items.map((x, i) => `
        <section class="compare-col ${x.demo ? 'is-demo' : ''}">
          <div class="col-head"><div style="display:flex;gap:10px;align-items:flex-start"><span class="col-num">${fmt(i + 1)}</span><div><strong>${esc(x.author)}</strong><span>${esc(x.book)}</span></div></div>
            <button class="icon-btn" data-rmc="${x.id}" aria-label="إزالة من المقارنة">${icon('x')}</button></div>
          <div class="col-body">${x.demo ? '<span class="demo-tag" style="position:static;display:inline-block;margin-bottom:8px">بيانات توضيحية</span>' : ''}
            <div class="label-orig">النص الأصلي المنقول</div><blockquote class="quote">${esc(x.text)}</blockquote></div>
          <div class="col-cite">
            <span>الكتاب: ${esc(x.book)}</span>
            <span>الجزء والصفحة: ${esc(x.location || 'غير متوفر')}</span>
            <span>الطبعة: ${esc(x.edition || 'غير متوفرة')}</span>
          </div>
        </section>`).join('')}</div>`
      : `<div style="margin-top:18px">${empty('لا توجد نصوص للمقارنة بعد', 'أضف نصوصاً من نتائج البحث بزر «أضف إلى المقارنة»، أو أضف نصاً يدوياً مع بيانات مصدره.', 'compare')}</div>`}

      <section class="ai-panel" aria-label="التحليل الآلي">
        <span class="ai-label">${icon('sparkle')} تحليل آلي — ليس من نصوص المؤلفين</span>
        <h3>التحليل بالذكاء الاصطناعي</h3>
        <p class="muted small">غير مفعّل في النموذج الأولي. عند تفعيله سيظهر التحليل هنا فقط، منفصلاً تماماً عن النصوص المنقولة أعلاه.</p>
        <div class="ai-grid">
          <div class="ai-slot"><strong>نقاط الاتفاق</strong><span>ما تتفق عليه النصوص المعروضة، مع الإحالة إلى رقم العمود.</span></div>
          <div class="ai-slot"><strong>نقاط الاختلاف</strong><span>مواضع التباين بين الأقوال كما وردت بألفاظها.</span></div>
          <div class="ai-slot"><strong>الأدلة المذكورة</strong><span>الأدلة التي استند إليها كل قائل، منقولة من نصه.</span></div>
          <div class="ai-slot"><strong>معايير التقييم المعلنة</strong><span>المعايير المستخدمة في أي موازنة، معروضة صراحة للباحث.</span></div>
        </div>
        <strong class="small">ضوابط التحليل:</strong>
        <ul class="rules">
          <li>لا يُصدر حكماً بصحة قول أو ترجيحه دون عرض الأدلة ومعايير التقييم.</li>
          <li>يعتمد فقط على النصوص المنقولة المعروضة، ويحيل إلى موضعها.</li>
          <li>لا يرتّب المصادر بناءً على تفضيل مذهبي أو فكري.</li>
          <li>يُعلَّم دائماً بأنه ناتج آلي قابل للخطأ ويحتاج إلى مراجعة الباحث.</li>
        </ul>
        <div style="margin-top:14px"><button class="btn btn-outline" disabled title="غير مفعّل في النموذج الأولي">${icon('sparkle')} توليد التحليل (مستقبلاً)</button></div>
      </section>`;

    $('#cSort').value = c.sort || 'added';
    $('#cSort').addEventListener('change', e => { const cc = getCompare(); cc.sort = e.target.value; setCompare(cc); Views.compare(); });
    $('#cTopic').addEventListener('input', e => { const cc = getCompare(); cc.topic = e.target.value; setCompare(cc); });
    $$('[data-rmc]', view).forEach(b => b.addEventListener('click', () => {
      const cc = getCompare(); cc.items = cc.items.filter(x => x.id !== b.dataset.rmc); setCompare(cc); updateNavBadges(); Views.compare();
    }));
    const clr = $('#cClear');
    if (clr) clr.addEventListener('click', () => modal({
      title: 'تفريغ المقارنة', body: '<p>هل تريد إزالة جميع النصوص من المقارنة؟</p>',
      actions: [{ label: 'تفريغ', cls: 'btn-danger', onClick: () => { const cc = getCompare(); cc.items = []; setCompare(cc); updateNavBadges(); Views.compare(); } }, { label: 'إلغاء' }]
    }));
    $('#addManual').addEventListener('click', () => modal({
      title: 'إضافة نص إلى المقارنة', wide: true,
      body: `<div class="form-grid">
          <div class="field full"><label class="field-label" for="mText">النص الأصلي (كما ورد في المصدر) *</label><textarea class="textarea" id="mText" style="font-family:var(--font-text);font-size:1.1rem"></textarea></div>
          <div class="field"><label class="field-label" for="mAuthor">المؤلف *</label><input class="input" id="mAuthor"></div>
          <div class="field"><label class="field-label" for="mBook">الكتاب *</label><input class="input" id="mBook"></div>
          <div class="field"><label class="field-label" for="mLoc">الجزء والصفحة</label><input class="input" id="mLoc" placeholder="مثال: ج ٢، ص ١٤٥"></div>
          <div class="field"><label class="field-label" for="mEd">الطبعة</label><input class="input" id="mEd" placeholder="الناشر، رقم الطبعة، السنة"></div>
        </div>`,
      actions: [
        { label: 'إضافة', cls: 'btn-primary', onClick: root => {
          const text = $('#mText', root).value.trim(), author = $('#mAuthor', root).value.trim(), book = $('#mBook', root).value.trim();
          if (!text || !author || !book) { toast('النص والمؤلف والكتاب حقول مطلوبة', 'error'); return false; }
          addToCompare({ text, author, book, location: $('#mLoc', root).value.trim(), edition: $('#mEd', root).value.trim(), source: 'manual', demo: false });
          Views.compare();
        } },
        { label: 'إلغاء' }
      ]
    }));
  };

  /* ---------- تحويل الكتابة اليدوية ---------- */
  const ocrState = { url: null, name: '', type: '', mode: 'literal', zoom: 1, rot: 0, pages: 0, from: 1, to: 1 };
  let ocrAbort = null;

  // صورة (JPG/PNG) مصغّرة إلى حد أقصى قبل إرسالها
  async function imageFileToCanvas(file, maxSide = 2400) {
    const url = URL.createObjectURL(file);
    try {
      const img = await new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => no(new Error('تعذّر فتح الصورة')); i.src = url; });
      const s = Math.min(1, maxSide / Math.max(img.naturalWidth, img.naturalHeight));
      const c = document.createElement('canvas'); c.width = Math.round(img.naturalWidth * s); c.height = Math.round(img.naturalHeight * s);
      const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(img, 0, 0, c.width, c.height);
      return c;
    } finally { URL.revokeObjectURL(url); }
  }
  // صور الصفحة الجاهزة للإرسال: الصورة كاملة، أو [اليمنى، اليسرى] إن كانت صفحتين متقابلتين والتقسيم مفعّل
  async function ocrPageImages(file, pageNo, split) {
    const side = split ? 3600 : 2400;   // عند التقسيم نرسم بدقة أعلى حتى يبقى كل نصف واضحاً
    const c = pageNo ? await Extractor.pdfPageCanvas(file, pageNo, side) : await imageFileToCanvas(file, side);
    try {
      if (split && Extractor.looksLikeSpread(c)) return { halves: true, images: Extractor.splitSpread(c) };
      let out = c;
      if (split) {   // صفحة مفردة: نعيدها إلى الحجم المعتاد
        const s = Math.min(1, 2400 / Math.max(c.width, c.height));
        if (s < 1) { out = document.createElement('canvas'); out.width = Math.round(c.width * s); out.height = Math.round(c.height * s); out.getContext('2d').drawImage(c, 0, 0, out.width, out.height); }
      }
      const url = out.toDataURL('image/jpeg', 0.9); if (out !== c) out.width = 0;
      return { halves: false, images: [url] };
    } finally { c.width = 0; }
  }

  Views.ocr = () => {
    const drafts = Store.get('ocrDraft', { literal: '', revised: '' });
    const engine = () => Store.get('ocrEngine', 'gemini');
    view.innerHTML = `${pageHead('تحويل الكتابة اليدوية إلى نص إلكتروني', 'ارفع صورة أو ملف PDF لمخطوطة أو صفحة مكتوبة بخط اليد، ثم استخرج النص بوضع «نقل حرفي» أو «نص منقّح». الأولوية للغة العربية.')}
      <div class="card ocr-engine">
        <span class="field-label">محرك القراءة</span>
        <div class="seg" role="radiogroup" aria-label="محرك القراءة">
          <label><input type="radio" name="oEng" value="gemini" ${engine() === 'gemini' ? 'checked' : ''}><span>Gemini — للمخطوطات والخط اليدوي</span></label>
          <label><input type="radio" name="oEng" value="local" ${engine() === 'local' ? 'checked' : ''}><span>محلي — للنص المطبوع</span></label>
        </div>
        <div id="oEngNote"></div>
        <label class="fold-all" id="oSplitWrap"><input type="checkbox" id="oSplit" ${Store.get('ocrSplit', true) ? 'checked' : ''}>
          تقسيم الصورة التي فيها صفحتان متقابلتان وقراءة كل صفحة وحدها (اليمنى ثم اليسرى) — أدق، ويستهلك طلبين لكل صورة</label>
      </div>
      <div class="ocr-grid">
        <div class="card">
          <h3 class="card-title">${icon('image')} الصفحة الأصلية</h3>
          <div class="dropzone" id="oDz" tabindex="0" role="button" aria-label="اختر صورة أو ملف PDF">
            ${icon('upload')}
            <p><strong>اسحب الصورة أو الملف هنا</strong> أو اضغط للاختيار</p>
            <div class="formats"><span class="chip">JPG</span><span class="chip">PNG</span><span class="chip">PDF</span></div>
          </div>
          <input type="file" id="oIn" accept=".jpg,.jpeg,.png,.pdf,image/jpeg,image/png,application/pdf" hidden>
          <div id="oPreview"></div>
        </div>
        <div class="card">
          <h3 class="card-title">${icon('file')} النص المستخرج</h3>
          <div class="tabs" role="tablist" aria-label="وضع الاستخراج">
            <button class="tab" role="tab" data-omode="literal">نقل حرفي</button>
            <button class="tab" role="tab" data-omode="revised">نص منقّح</button>
          </div>
          <p class="mode-desc" id="oModeDesc"></p>
          <div class="ocr-range" id="oRange" hidden>
            <label>من صفحة <input class="input" type="number" id="oFrom" min="1" value="1"></label>
            <label>إلى <input class="input" type="number" id="oTo" min="1" value="1"></label>
            <span class="small muted" id="oPagesInfo"></span>
          </div>
          <div style="display:flex;gap:8px;flex-wrap:wrap">
            <button class="btn btn-primary" id="oExtract">${icon('sparkle')} استخراج النص</button>
            <button class="btn btn-outline" id="oRevise" hidden>${icon('sparkle')} تنقيح النقل الحرفي</button>
            <button class="btn btn-ghost" id="oStop" hidden>إيقاف</button>
          </div>
          <div class="ocr-status" id="oStatus">${icon('info', 'ic-sm')} <span>لم يُرفع ملف بعد.</span></div>
          <textarea class="textarea ocr-text" id="oText" aria-label="النص المستخرج"></textarea>
          <div class="ocr-status"><span id="oCount"></span></div>
          <div class="ocr-actions">
            <button class="btn btn-primary btn-sm" id="oToLib">${icon('books')} إضافة إلى مكتبتي</button>
            <button class="btn btn-outline btn-sm" id="oCopy">${icon('copy')} نسخ النص</button>
            <button class="btn btn-outline btn-sm" id="oWord">${icon('download')} تصدير Word</button>
            <button class="btn btn-outline btn-sm" id="oPdf">${icon('download')} تصدير PDF</button>
            <button class="btn btn-ghost btn-sm" id="oClear">${icon('trash')} مسح</button>
          </div>
        </div>
      </div>`;

    const ta = $('#oText');
    const descs = {
      literal: 'نقل حرفي: يحافظ على النص كما هو في الأصل، بأخطائه الإملائية ورسمه القديم، دون أي تعديل.',
      revised: 'نص منقّح: يصحح الأخطاء الإملائية ويوحّد الرسم مع الحفاظ التام على المعنى. يُحفظ منفصلاً عن النقل الحرفي.'
    };
    const placeholders = {
      literal: 'سيظهر هنا النقل الحرفي بعد «استخراج النص». يمكنك أيضاً كتابة النص أو لصقه وتعديله…',
      revised: 'سيظهر هنا النص المنقّح بعد «تنقيح النقل الحرفي» (يتطلب Gemini)، أو اكتبه يدوياً…'
    };
    function setMode(m) {
      ocrState.mode = m;
      $$('[data-omode]', view).forEach(t => { t.classList.toggle('active', t.dataset.omode === m); t.setAttribute('aria-selected', t.dataset.omode === m); });
      $('#oModeDesc').textContent = descs[m];
      ta.placeholder = placeholders[m];
      ta.value = Store.get('ocrDraft', { literal: '', revised: '' })[m] || '';
      $('#oRevise').hidden = m !== 'revised';
      count();
    }

    function renderEngineNote() {
      const host = $('#oEngNote'); if (!host) return;
      if (engine() === 'gemini') {
        host.innerHTML = Gemini.ready()
          ? `<div class="notice notice-green">${icon('info')}<div><strong>Gemini مفعّل</strong> (النموذج: <bdi>${esc(Gemini.getModel())}</bdi>). تُرسل صور الصفحات إلى Google للقراءة، وفي المستوى المجاني <strong>قد تستخدم Google المحتوى لتحسين منتجاتها</strong> — لا ترفع ما لا تريد مشاركته. الناتج مسودة آلية: الكلمات غير المقروءة تظهر [؟]، فراجعه دائماً على الصورة.</div></div>`
          : `<div class="notice notice-warn">${icon('info')}<div><strong>Gemini غير مفعّل بعد.</strong> يحتاج مفتاح API مجاني من Google (دقيقة واحدة): افتح <a href="#/settings">الإعدادات</a> ← «قراءة المخطوطات بالذكاء الاصطناعي» وألصق المفتاح.</div></div>`;
      } else {
        host.innerHTML = `<div class="notice notice-warn">${icon('info')}<div><strong>المحرك المحلي (Tesseract)</strong> يعمل على جهازك مجاناً ولا يُرفع الملف إلى أي جهة. دقته جيدة مع <strong>النص العربي المطبوع</strong>، لكنه <strong>لا يقرأ الخط اليدوي والمخطوطات</strong> — استخدم Gemini لها.</div></div>`;
      }
    }
    const syncSplit = () => { $('#oSplitWrap').hidden = engine() !== 'gemini'; };
    $$('input[name="oEng"]', view).forEach(r => r.addEventListener('change', () => { Store.set('ocrEngine', r.value); renderEngineNote(); renderRange(); syncSplit(); }));
    $('#oSplit').addEventListener('change', e => Store.set('ocrSplit', e.target.checked));
    renderEngineNote(); syncSplit();

    function renderRange() {
      const box = $('#oRange'); if (!box) return;
      const isPdf = ocrState.file && /\.pdf$/i.test(ocrState.name);
      box.hidden = !(isPdf && ocrState.pages > 1);
      if (box.hidden) return;
      $('#oFrom').max = $('#oTo').max = ocrState.pages;
      $('#oFrom').value = ocrState.from; $('#oTo').value = ocrState.to;
      $('#oPagesInfo').textContent = `عدد صفحات الملف: ${fmt(ocrState.pages)}` + (engine() === 'local' ? ' — المحرك المحلي يقرأ ٢٠ صفحة كحد أقصى هنا' : '');
    }
    ['oFrom', 'oTo'].forEach(id => $('#' + id).addEventListener('change', () => {
      const n = ocrState.pages || 1;
      let a = Math.max(1, Math.min(n, +$('#oFrom').value || 1)), b = Math.max(1, Math.min(n, +$('#oTo').value || n));
      if (b < a) [a, b] = [b, a];
      ocrState.from = a; ocrState.to = b; renderRange();
    }));
    function count() {
      const t = ta.value.trim();
      $('#oCount').textContent = t ? `عدد الكلمات: ${fmt(t.split(/\s+/).length)} · عدد الأحرف: ${fmt(t.length)}` : '';
    }
    $$('[data-omode]', view).forEach(t => t.addEventListener('click', () => setMode(t.dataset.omode)));
    ta.addEventListener('input', () => {
      const d = Store.get('ocrDraft', { literal: '', revised: '' }); d[ocrState.mode] = ta.value; Store.set('ocrDraft', d); count();
    });
    setMode(ocrState.mode);

    const setStatus = (html) => { $('#oStatus').innerHTML = html; };
    function renderPreview() {
      const host = $('#oPreview');
      if (!ocrState.url) { host.innerHTML = ''; return; }
      const isPdf = ocrState.type === 'application/pdf' || /\.pdf$/i.test(ocrState.name);
      host.innerHTML = `
        <div class="preview-tools"><span class="small muted" title="${esc(ocrState.name)}">${icon('file', 'ic-sm')} ${esc(ocrState.name)}</span>
          <span>${isPdf ? '' : `<button class="icon-btn" id="zIn" aria-label="تكبير">${icon('zoomIn')}</button><button class="icon-btn" id="zOut" aria-label="تصغير">${icon('zoomOut')}</button><button class="icon-btn" id="zRot" aria-label="تدوير">${icon('rotate')}</button>`}
          <button class="icon-btn" id="zRm" aria-label="إزالة الملف">${icon('trash')}</button></span></div>
        <div class="preview">${isPdf ? `<iframe src="${ocrState.url}" title="معاينة ملف PDF"></iframe>` : `<img id="oImg" src="${ocrState.url}" alt="معاينة الصفحة المرفوعة">`}</div>`;
      const img = $('#oImg');
      const apply = () => { if (img) img.style.transform = `scale(${ocrState.zoom}) rotate(${ocrState.rot}deg)`; };
      apply();
      if (!isPdf) {
        $('#zIn').addEventListener('click', () => { ocrState.zoom = Math.min(3, ocrState.zoom + .25); apply(); });
        $('#zOut').addEventListener('click', () => { ocrState.zoom = Math.max(.5, ocrState.zoom - .25); apply(); });
        $('#zRot').addEventListener('click', () => { ocrState.rot = (ocrState.rot + 90) % 360; apply(); });
      }
      $('#zRm').addEventListener('click', () => {
        URL.revokeObjectURL(ocrState.url); Object.assign(ocrState, { url: null, name: '', type: '', zoom: 1, rot: 0, file: null });
        renderPreview(); setStatus(`${icon('info', 'ic-sm')} <span>لم يُرفع ملف بعد.</span>`);
      });
    }
    function loadFile(f) {
      if (!f) return;
      const ok = /\.(jpe?g|png|pdf)$/i.test(f.name);
      if (!ok) { toast('الصيغ المدعومة: JPG، PNG، PDF', 'error'); return; }
      if (ocrState.url) URL.revokeObjectURL(ocrState.url);
      Object.assign(ocrState, { url: URL.createObjectURL(f), name: f.name, type: f.type, zoom: 1, rot: 0, file: f, pages: 0, from: 1, to: 1, appendNext: false });
      renderPreview();
      setStatus(`<span class="status status-pending">جاهز للاستخراج</span> <span>${esc(f.name)} · ${fmtBytes(f.size)}</span>`);
      renderRange();
      if (/\.pdf$/i.test(f.name)) Extractor.pdfPageCount(f).then(n => {
        if (ocrState.file !== f) return;
        Object.assign(ocrState, { pages: n, from: 1, to: n });
        renderRange();
      }).catch(e => console.warn(e));
    }
    const oIn = $('#oIn'), oDz = $('#oDz');
    oDz.addEventListener('click', () => oIn.click());
    oDz.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); oIn.click(); } });
    ['dragenter', 'dragover'].forEach(ev => oDz.addEventListener(ev, e => { e.preventDefault(); oDz.classList.add('drag'); }));
    ['dragleave', 'drop'].forEach(ev => oDz.addEventListener(ev, e => { e.preventDefault(); oDz.classList.remove('drag'); }));
    oDz.addEventListener('drop', e => loadFile(e.dataTransfer.files[0]));
    oIn.addEventListener('change', () => { loadFile(oIn.files[0]); oIn.value = ''; });
    if (ocrState.url) { renderPreview(); setStatus(`<span class="status status-pending">جاهز للاستخراج</span> <span>${esc(ocrState.name)}</span>`); renderRange(); }

    $('#oExtract').addEventListener('click', () => {
      if (!ocrState.file) { toast('ارفع صورة أو ملف PDF أولاً'); return; }
      if (ocrState.busy) return;
      if (engine() === 'gemini') {
        if (!Gemini.ready()) { toast('أضف مفتاح Gemini من الإعدادات أولاً', 'error'); location.hash = '#/settings'; return; }
        const isPdf = /\.pdf$/i.test(ocrState.name);
        const n = isPdf ? (ocrState.to - ocrState.from + 1) : 1;
        // موافقة صريحة قبل كل إرسال إلى جهة خارجية
        modal({
          title: 'إرسال الصفحات إلى Google Gemini',
          body: `<p>سيُرسَل <strong>${fmt(n)}</strong> ${n === 1 ? 'صورة' : (n <= 10 ? 'صفحات' : 'صفحة')} من «${esc(ocrState.name)}» إلى خدمة Google Gemini لقراءتها، باستخدام مفتاحك.</p>
            <ul class="rules"><li>في المستوى المجاني قد تستخدم Google المحتوى المرسل لتحسين منتجاتها.</li>
            <li>للمستوى المجاني حد يومي؛ إن تجاوزته تنتظر المنصة ثم تكمل، أو تتوقف وتحفظ ما أُنجز.</li>
            <li>الناتج مسودة آلية تحتاج مراجعة على الصورة.</li></ul>`,
          actions: [{ label: 'موافق، ابدأ', cls: 'btn-primary', onClick: () => { runGemini(); } }, { label: 'إلغاء' }]
        });
        return;
      }
      runPageOcr();
    });

    $('#oStop').addEventListener('click', () => { if (ocrAbort) ocrAbort.abort(); });

    const saveDraft = (k, v) => { const d = Store.get('ocrDraft', { literal: '', revised: '' }); d[k] = v; Store.set('ocrDraft', d); };
    function busyUi(on) {
      ocrState.busy = on;
      if ($('#oExtract')) $('#oExtract').disabled = on;
      if ($('#oRevise')) $('#oRevise').disabled = on;
      if ($('#oStop')) $('#oStop').hidden = !on;
    }

    async function runGemini() {
      const f = ocrState.file;
      const isPdf = /\.pdf$/i.test(f.name);
      const pages = isPdf ? Array.from({ length: ocrState.to - ocrState.from + 1 }, (_, i) => ocrState.from + i) : [null];
      const multi = pages.length > 1 || (isPdf && ocrState.pages > 1);
      const split = Store.get('ocrSplit', true);
      const t0 = performance.now();
      ocrAbort = new AbortController();
      busyUi(true);
      const say = (txt, p) => { if ($('#oStatus')) $('#oStatus').innerHTML = `<span class="spin" aria-hidden="true"></span> <span>${esc(txt)}</span>${p != null ? ` <strong>${pct(p)}</strong>` : ''}`; };
      // متابعة بعد توقف سابق لنفس الملف: يُلحق الناتج الجديد بالنص الموجود
      const prior = ocrState.appendNext ? (Store.get('ocrDraft', { literal: '' }).literal || '').trim() : '';
      ocrState.appendNext = false;
      const out = prior ? [prior] : [];
      let failedAt = null, errMsg = '';
      setMode('literal');
      for (let i = 0; i < pages.length; i++) {
        const pg = pages[i];
        const label = pg ? `الصفحة ${fmt(pg)} (${fmt(i + 1)} من ${fmt(pages.length)})` : 'الصورة';
        try {
          say(`تجهيز ${label}…`, i / pages.length);
          const { halves, images } = await ocrPageImages(f, pg, split);
          const parts = [];
          for (let h = 0; h < images.length; h++) {
            const side = h === 0 ? 'الصفحة اليمنى' : 'الصفحة اليسرى';
            const sub = halves ? `${label} — ${side}` : label;
            const p = (i + (h + 0.3) / images.length) / pages.length;
            say(`Gemini يقرأ ${sub}…`, p);
            const txt = await Gemini.transcribe(images[h], {
              signal: ocrAbort.signal, single: halves,
              onWait: (s) => say(`Gemini مزدحم أو بلغت الحد المؤقت — انتظار ${fmt(Math.round(s))} ثانية ثم المتابعة (${sub})`, p),
              onModel: (m) => say(m ? `المتابعة بنموذج بديل (${m}) لـ ${sub}…` : `النموذج مزدحم لدى Google — البحث عن نموذج Gemini متاح الآن…`, p)
            });
            parts.push(halves ? `[${side}]\n${txt.trim()}` : txt);
          }
          out.push((multi ? `[صفحة ${pg}]\n` : '') + parts.join('\n\n'));
          saveDraft('literal', out.join('\n\n'));
          if ($('#oText') && ocrState.mode === 'literal') { ta.value = out.join('\n\n'); ta.scrollTop = ta.scrollHeight; count(); }
        } catch (e) {
          failedAt = pg || 1;
          errMsg = e.name === 'AbortError' ? 'أُوقف بطلبك' : (e.message || String(e));
          if (e.name !== 'AbortError') console.error(e);
          break;
        }
      }
      busyUi(false); ocrAbort = null;
      if (!$('#oStatus')) return;
      const dur = fmtDur((performance.now() - t0) / 1000);
      if (failedAt == null) {
        $('#oStatus').innerHTML = `<span class="status status-ready">اكتمل في ${dur}</span> <span>— قراءة آلية بـ Gemini، راجعها على الصورة. يمكنك الآن «إضافة إلى مكتبتي».</span>`;
        toast('اكتملت القراءة — النص في تبويب «نقل حرفي»', 'success');
      } else {
        const done = out.length - (prior ? 1 : 0);
        $('#oStatus').innerHTML = `<span class="status status-failed">توقف عند ${pages[0] ? 'الصفحة ' + fmt(failedAt) : 'الصورة'}: ${esc(errMsg)}</span>${done ? ` <span>— حُفظ ما أُنجز (${fmt(done)} ${done === 1 ? 'صفحة' : 'صفحات'}). للمتابعة اجعل «من صفحة» = ${fmt(failedAt)} ثم استخرج، وسيُضاف الناتج الجديد بعد الموجود.</span>` : ''}`;
        if (pages[0] && out.length) { ocrState.from = failedAt; renderRange(); ocrState.appendNext = true; }
      }
    }

    $('#oRevise').addEventListener('click', async () => {
      if (ocrState.busy) return;
      if (!Gemini.ready()) { toast('التنقيح يحتاج مفتاح Gemini — أضفه من الإعدادات', 'error'); return; }
      const lit = (Store.get('ocrDraft', { literal: '' }).literal || '').trim();
      if (!lit) { toast('لا يوجد نقل حرفي لتنقيحه بعد'); return; }
      // نقسم النص حسب علامات الصفحات حتى لا يطول الطلب الواحد
      const chunks = lit.split(/\n\n(?=\[صفحة \d+\])/);
      ocrAbort = new AbortController(); busyUi(true);
      const out = [];
      try {
        for (let i = 0; i < chunks.length; i++) {
          if ($('#oStatus')) $('#oStatus').innerHTML = `<span class="spin" aria-hidden="true"></span> <span>Gemini ينقّح النص (${fmt(i + 1)} من ${fmt(chunks.length)})…</span>`;
          out.push(await Gemini.revise(chunks[i], { signal: ocrAbort.signal }));
          saveDraft('revised', out.join('\n\n'));
          if ($('#oText') && ocrState.mode === 'revised') { ta.value = out.join('\n\n'); count(); }
        }
        if ($('#oStatus')) $('#oStatus').innerHTML = `<span class="status status-ready">اكتمل التنقيح</span> <span>— النقل الحرفي محفوظ كما هو في تبويبه.</span>`;
      } catch (e) {
        if ($('#oStatus')) $('#oStatus').innerHTML = `<span class="status status-failed">توقف التنقيح: ${esc(e.name === 'AbortError' ? 'أُوقف بطلبك' : (e.message || e))}</span>`;
      } finally { busyUi(false); ocrAbort = null; }
    });

    // ربط الناتج بالمكتبة: كتاب جديد أو كتاب موجود، كملف نصي قابل للبحث
    $('#oToLib').addEventListener('click', () => {
      const text = ta.value.trim();
      if (!text) { toast('لا يوجد نص لإضافته'); return; }
      const base = ocrState.name ? titleFromFile(ocrState.name) : 'مخطوطة';
      const books = Library.all().slice().sort((a, b) => N(a.title).localeCompare(N(b.title), 'ar'));
      modal({
        title: 'إضافة النص إلى مكتبتي',
        body: `<p class="hint">يُحفظ ${ocrState.mode === 'literal' ? 'النقل الحرفي' : 'النص المنقّح'} كملف نصي في الكتاب، فيصبح قابلاً للبحث في «محرك البحث العلمي».</p>
          <div class="form-grid">
            <div class="field full"><label class="field-label" for="olBook">الكتاب</label>
              <select class="select" id="olBook"><option value="">كتاب جديد</option>${books.map(b => `<option value="${esc(b.id)}">${esc(b.title)} — ${esc(b.author)}</option>`).join('')}</select></div>
            <div class="field full ol-new"><label class="field-label" for="olTitle">اسم الكتاب *</label><input class="input" id="olTitle" value="${esc(base)}"></div>
            <div class="field ol-new"><label class="field-label" for="olAuthor">المؤلف</label><input class="input" id="olAuthor" placeholder="اختياري"></div>
            <div class="field ol-new"><label class="field-label" for="olSubject">الموضوع</label><input class="input" id="olSubject" placeholder="مثال: مخطوطات"></div>
          </div>`,
        onOpen: root => {
          const sel = $('#olBook', root);
          const m = matchBook(ocrState.name || base, books);
          if (m) sel.value = m.id;
          const sync = () => $$('.ol-new', root).forEach(el => el.hidden = !!sel.value);
          sel.addEventListener('change', sync); sync();
        },
        actions: [
          { label: 'إضافة', cls: 'btn-primary', onClick: root => {
            let bookId = $('#olBook', root).value;
            if (!bookId) {
              const title = $('#olTitle', root).value.trim();
              if (!title) { toast('اسم الكتاب مطلوب', 'error'); return false; }
              bookId = Library.addBook({ title, author: $('#olAuthor', root).value.trim() || 'غير محدد', subject: $('#olSubject', root).value.trim() }).id;
            }
            const kind = ocrState.mode === 'literal' ? 'نقل حرفي' : 'نص منقح';
            const fname = `${kind} - ${base}${engine() === 'gemini' ? ' (Gemini)' : ''}.txt`;
            const file = new File([text], fname, { type: 'text/plain' });
            location.hash = '#/book/' + encodeURIComponent(bookId);
            setTimeout(() => handleFiles(bookId, [file]), 0);
          } },
          { label: 'إلغاء' }
        ]
      });
    });

    async function runPageOcr() {
      const btn = $('#oExtract');
      const f = ocrState.file;
      const isPdf = /\.pdf$/i.test(f.name);
      ocrState.busy = true; btn.disabled = true;
      const t0 = performance.now();
      const say = (txt, p) => {
        if (!$('#oStatus')) return;
        $('#oStatus').innerHTML = `<span class="spin" aria-hidden="true"></span> <span>${esc(txt)}</span>${p != null ? ` <strong>${pct(p)}</strong>` : ''}`;
      };
      try {
        say('تحميل أداة التعرّف ونموذج العربية (أول مرة فقط)…');
        let sources = [f], totalPages = 1;
        if (isPdf) {
          say('تجهيز صفحات الملف…');
          const r = await Extractor.pdfPagesToCanvases(f, 20, (i, n) => say(`تجهيز الصفحة ${fmt(i)} من ${fmt(n)}`, i / n * 0.1));
          sources = r.canvases; totalPages = r.total;
        }
        const out = [];
        for (let i = 0; i < sources.length; i++) {
          const r = await Extractor.ocrImage(sources[i], m => {
            if (m.status === 'recognizing text') say(`التعرّف على ${isPdf ? 'الصفحة ' + fmt(i + 1) + ' من ' + fmt(totalPages) : 'الصورة'}`, (i + m.progress) / sources.length);
            else if (/load|initializ/i.test(m.status)) say('تجهيز نموذج العربية…');
          });
          out.push((isPdf && sources.length > 1 ? `[صفحة ${i + 1}]\n` : '') + r.text);
          if (sources[i].width) sources[i].width = 0;
        }
        const text = out.join('\n\n');
        const d = Store.get('ocrDraft', { literal: '', revised: '' });
        d.literal = text; Store.set('ocrDraft', d);
        if ($('#oText')) {
          setMode('literal');
          $('#oStatus').innerHTML = `<span class="status status-ready">اكتمل في ${fmtDur((performance.now() - t0) / 1000)}</span> <span>— نص آلي، راجعه على الصورة${isPdf && totalPages === 20 ? ' (أول ٢٠ صفحة فقط في هذا القسم؛ للكتب استخدم المكتبة الخاصة)' : ''}.</span>`;
        }
        toast('اكتمل التعرّف الضوئي — النص في تبويب «نقل حرفي»', 'success');
      } catch (e) {
        console.error(e);
        if ($('#oStatus')) $('#oStatus').innerHTML = `<span class="status status-failed">تعذّر التعرّف: ${esc(e.message || e)}</span>`;
      } finally {
        ocrState.busy = false;
        if ($('#oExtract')) $('#oExtract').disabled = false;
      }
    }
    $('#oCopy').addEventListener('click', async () => {
      if (!ta.value.trim()) { toast('لا يوجد نص لنسخه'); return; }
      const ok = await copyText(ta.value); toast(ok ? 'تم نسخ النص' : 'تعذّر النسخ', ok ? 'success' : 'error');
    });
    const docTitle = () => (ocrState.mode === 'literal' ? 'نقل حرفي' : 'نص منقح') + (ocrState.name ? ' - ' + ocrState.name.replace(/\.[^.]+$/, '') : '');
    const docHtml = (t, title) => `<!DOCTYPE html><html lang="ar" dir="rtl"><head><meta charset="utf-8"><title>${esc(title)}</title>
      <style>body{font-family:'Traditional Arabic','Amiri','Times New Roman',serif;font-size:16pt;direction:rtl;text-align:right;line-height:1.9;margin:2cm}h1{font-size:14pt;color:#555;border-bottom:1px solid #ccc;padding-bottom:6px}p{margin:0 0 8pt}</style></head>
      <body><h1>${esc(title)}</h1>${t.split(/\r?\n/).map(l => `<p>${esc(l) || '&nbsp;'}</p>`).join('')}</body></html>`;
    $('#oWord').addEventListener('click', () => {
      if (!ta.value.trim()) { toast('لا يوجد نص لتصديره'); return; }
      download(new Blob(['﻿', docHtml(ta.value, docTitle())], { type: 'application/msword' }), docTitle() + '.doc');
      toast('تم تصدير ملف Word', 'success');
    });
    $('#oPdf').addEventListener('click', () => {
      if (!ta.value.trim()) { toast('لا يوجد نص لتصديره'); return; }
      const fr = document.createElement('iframe');
      fr.style.cssText = 'position:fixed;width:0;height:0;border:0;left:-9999px';
      document.body.appendChild(fr);
      fr.contentDocument.open(); fr.contentDocument.write(docHtml(ta.value, docTitle())); fr.contentDocument.close();
      setTimeout(() => { fr.contentWindow.focus(); fr.contentWindow.print(); setTimeout(() => fr.remove(), 1500); }, 300);
      toast('اختر «حفظ بتنسيق PDF» من نافذة الطباعة');
    });
    $('#oClear').addEventListener('click', () => {
      ta.value = ''; const d = Store.get('ocrDraft', { literal: '', revised: '' }); d[ocrState.mode] = ''; Store.set('ocrDraft', d); count();
    });
  };

  /* ---------- الإعدادات والخصوصية ---------- */
  Views.settings = () => {
    const radio = (name, val, label, desc, checked) => `<label class="radio-card"><input type="radio" name="${name}" value="${val}" ${checked ? 'checked' : ''}><span><strong>${label}</strong>${desc ? `<small>${desc}</small>` : ''}</span></label>`;
    view.innerHTML = `${pageHead('الإعدادات والخصوصية', 'تُحفظ الإعدادات على هذا الجهاز فقط (LocalStorage).')}
      <div class="settings-grid">
        <div class="card">
          <h3 class="card-title">${icon('moon')} المظهر</h3>
          <div class="radio-cards">
            ${radio('theme', 'light', 'نهاري', 'خلفية فاتحة هادئة', settings.theme === 'light')}
            ${radio('theme', 'dark', 'ليلي', 'مريح للقراءة الطويلة ليلاً', settings.theme === 'dark')}
            ${radio('theme', 'auto', 'تلقائي', 'يتبع إعداد نظام التشغيل', settings.theme === 'auto')}
          </div>
          <div class="field" style="margin-top:16px"><span class="field-label">حجم الخط</span>
            <div class="seg" role="radiogroup" aria-label="حجم الخط">
              <label><input type="radio" name="fs" value="sm" ${settings.fontSize === 'sm' ? 'checked' : ''}><span>صغير</span></label>
              <label><input type="radio" name="fs" value="md" ${settings.fontSize === 'md' ? 'checked' : ''}><span>متوسط</span></label>
              <label><input type="radio" name="fs" value="lg" ${settings.fontSize === 'lg' ? 'checked' : ''}><span>كبير</span></label>
            </div></div>
        </div>

        <div class="card">
          <h3 class="card-title">${icon('globe')} اللغة</h3>
          <div class="field"><label class="field-label" for="lang">لغة الواجهة</label>
            <select class="select" id="lang"><option value="ar" selected>العربية</option><option disabled>English — قريباً</option></select></div>
          <p class="hint">الواجهة عربية بالكامل واتجاهها من اليمين إلى اليسار. ستُضاف لغات أخرى لاحقاً دون المساس بأولوية العربية.</p>
        </div>

        <div class="card span-2">
          <h3 class="card-title">${icon('shield')} الخصوصية</h3>
          <div class="notice notice-green">${icon('lock')}<div><strong>مبدأ الخصوصية:</strong> ملفاتك الخاصة تبقى على جهازك وتُعالج داخل المتصفح. أي رفع سحابي مستقبلي (للبحث الدلالي أو OCR أو التحليل) لن يتم إلا بموافقتك الصريحة، وسيُطلب الإذن عند كل عملية.</div></div>
          <div class="switch-row"><div><h4>حفظ سجل البحث على هذا الجهاز</h4><p>يعرض عمليات البحث الأخيرة لتسهيل الرجوع إليها. لا يُرسل إلى أي جهة.</p></div>
            <label class="switch"><input type="checkbox" id="swHistory" ${settings.saveHistory ? 'checked' : ''} aria-label="حفظ سجل البحث"><span></span></label></div>
          <div class="switch-row"><div><h4>السماح برفع الملفات إلى السحابة</h4><p>لا يُرفع أي ملف تلقائياً. الاستثناء الوحيد: قراءة المخطوطات عبر Gemini (إن فعّلته بمفتاحك أدناه)، وتظهر قبلها نافذة موافقة في كل مرة توضّح الجهة المستقبلة والغرض.</p></div>
            <label class="switch"><input type="checkbox" disabled aria-label="السماح بالرفع السحابي (غير متاح)"><span></span></label></div>
          <div class="switch-row"><div><h4>إرسال بيانات استخدام مجهولة</h4><p>معطّل دائماً في النموذج الأولي — لا توجد أي أدوات تتبع.</p></div>
            <label class="switch"><input type="checkbox" disabled aria-label="بيانات الاستخدام (معطل)"><span></span></label></div>
          <div class="storage-box">
            <div class="storage-head"><strong>${icon('books', 'ic-sm')} تخزين نصوص الكتب (IndexedDB)</strong><span id="persist" class="chip"></span></div>
            <div id="quotaBar"></div>
            <p class="hint" id="quotaText">جارٍ حساب المساحة…</p>
          </div>
          <div class="usage"><span>الإعدادات والبيانات الصغيرة (LocalStorage): <strong id="usage"></strong></span><span>
            <button class="btn btn-ghost btn-sm" id="clrHist">مسح سجل البحث</button>
            <button class="btn btn-danger btn-sm" id="clrAll">${icon('trash')} مسح جميع البيانات المحلية</button></span></div>
        </div>

        <div class="card span-2">
          <h3 class="card-title">${icon('upload')} نقل المكتبة إلى متصفح أو جهاز آخر</h3>
          <p class="muted small">كل متصفح يحفظ مكتبته منفصلة. صدّر مكتبتك هنا إلى ملف واحد، ثم افتح المنصة في المتصفح الآخر واستورده، فتنتقل النصوص المستخرجة والمحوَّلة ضوئياً دون إعادة التحويل. الملف يُحفظ على جهازك ولا يُرسل إلى أي جهة.</p>
          <div class="transfer-row">
            <button class="btn btn-primary" id="expLib">${icon('download')} تصدير المكتبة</button>
            <button class="btn btn-outline" id="impLib">${icon('upload')} استيراد مكتبة</button>
            <input type="file" id="impIn" accept=".json,application/json" hidden>
          </div>
          <p class="hint" id="xferStatus">يشمل: الكتب التي أضفتها، وسجلات الملفات، ونصوصها. ملفات PDF الأصلية لا تُضمَّن — احتفظ بها لديك. عند الاستيراد لا يُستبدل ملف موجود إلا إذا كانت النسخة المستوردة أكمل منه.</p>
        </div>

        <div class="card span-2" id="gemCard">
          <h3 class="card-title">${icon('pen')} قراءة المخطوطات بالذكاء الاصطناعي (Google Gemini) <span class="chip ${Gemini.ready() ? 'chip-green' : 'chip-gold'}" id="gemChip">${Gemini.ready() ? 'مفعّل' : 'غير مفعّل'}</span></h3>
          <p class="muted small">يقرأ المخطوطات والخط اليدوي العربي في قسم «تحويل الكتابة اليدوية». يحتاج <strong>مفتاح API مجاني</strong> من Google:</p>
          <ol class="rules small">
            <li>افتح <a href="https://aistudio.google.com/apikey" target="_blank" rel="noopener">aistudio.google.com/apikey</a> وسجّل الدخول بحساب Google.</li>
            <li>اضغط «Create API key» وانسخ المفتاح.</li>
            <li>ألصقه هنا واضغط «حفظ واختبار».</li>
          </ol>
          ${Gemini.usingBuiltIn() ? `<div class="notice notice-green" id="gemBuiltIn">${icon('info')}<div><strong>مفعّل جاهزاً في هذه النسخة</strong> — جُهّزت لك بمفتاح مضمّن، فلا تحتاج أي إعداد: افتح «تحويل الكتابة اليدوية» وارفع المخطوطة مباشرة. (إن أردت استخدام مفتاحك الخاص لاحقاً فألصقه في الخانة أدناه.)</div></div>` : ''}
          <div class="gem-row">
            <input class="input" id="gemKey" type="password" autocomplete="off" spellcheck="false" placeholder="${Gemini.usingBuiltIn() ? 'اختياري: مفتاحك الخاص' : 'ألصق مفتاح Gemini API هنا'}" value="${esc(Gemini.ownKey())}" aria-label="مفتاح Gemini API" dir="ltr">
            <button class="btn btn-primary" id="gemSave">حفظ واختبار</button>
            <button class="btn btn-ghost" id="gemDel" ${Gemini.ownKey() ? '' : 'hidden'}>حذف المفتاح</button>
          </div>
          <div class="field gem-model" ${Gemini.ready() ? '' : 'hidden'}><label class="field-label" for="gemModel">النموذج</label>
            <select class="select" id="gemModel" dir="ltr">${(Gemini.cachedModels().length ? Gemini.cachedModels() : [Gemini.getModel()]).map(m => `<option ${m === Gemini.getModel() ? 'selected' : ''}>${esc(m)}</option>`).join('')}</select>
            <span class="small muted">اختير الأنسب تلقائياً؛ النماذج الأحدث من فئة Flash مناسبة ومجانية ضمن حدود يومية.</span></div>
          <p class="hint" id="gemStatus"></p>
          <div class="notice notice-warn">${icon('info')}<div><strong>قبل الاستخدام:</strong> المفتاح يُحفظ في هذا المتصفح فقط ولا يُضمَّن في «تصدير المكتبة». الصور تُرسل مباشرة من جهازك إلى Google، وفي <strong>المستوى المجاني قد تستخدم Google المحتوى لتحسين منتجاتها</strong>. للمستوى المجاني حدود يومية لعدد الطلبات. لا تشارك مفتاحك مع أحد.</div></div>
        </div>

        <div class="card span-2">
          <h3 class="card-title">${icon('cpu')} مزود الذكاء الاصطناعي <span class="chip chip-gold">مستقبلاً</span></h3>
          <p class="muted small" style="margin-bottom:14px">اختر المزوّد الذي سيُستخدم لاحقاً في البحث الدلالي والتحليل. لا يوجد أي اتصال حالياً ولا تُرسل أي بيانات.</p>
          <div class="radio-cards">
            ${radio('ai', 'none', 'بدون ذكاء اصطناعي', 'البحث النصي فقط', settings.aiProvider === 'none')}
            ${radio('ai', 'openai', 'OpenAI', 'سحابي — يتطلب مفتاح API وموافقتك', settings.aiProvider === 'openai')}
            ${radio('ai', 'claude', 'Claude', 'سحابي — يتطلب مفتاح API وموافقتك', settings.aiProvider === 'claude')}
            ${radio('ai', 'local', 'نموذج محلي', 'يعمل على جهازك دون إرسال بيانات', settings.aiProvider === 'local')}
          </div>
        </div>
      </div>`;

    const usage = async () => {
      $('#usage').textContent = fmtBytes(Store.usageBytes());
      const e = await TextDB.estimate().catch(() => null);
      if (!$('#quotaText')) return;
      if (!e || !e.quota) { $('#quotaText').textContent = 'لا يتيح هذا المتصفح معرفة المساحة المتاحة.'; return; }
      const ratio = e.usage / e.quota;
      $('#quotaBar').innerHTML = progressBar(Math.max(ratio, 0.005)).replace('class="progress', 'class="progress is-static');
      $('#quotaText').textContent = `مستخدم ${fmtBytes(e.usage)} من أصل ${fmtBytes(e.quota)} متاحة لهذا الموقع على جهازك (${fmt((ratio * 100).toFixed(ratio < 0.01 ? 2 : 1))}٪).`;
      const p = $('#persist');
      p.textContent = e.persisted ? 'تخزين دائم' : 'تخزين عادي';
      p.className = 'chip ' + (e.persisted ? 'chip-green' : 'chip-warn');
      p.title = e.persisted ? 'لن يحذف المتصفح هذه البيانات تلقائياً' : 'قد يحذف المتصفح البيانات إذا امتلأ القرص بشدة';
    };
    usage();
    $$('[name=theme]', view).forEach(r => r.addEventListener('change', () => { settings.theme = r.value; saveSettings(); toast('تم تحديث المظهر', 'success'); }));
    $$('[name=fs]', view).forEach(r => r.addEventListener('change', () => { settings.fontSize = r.value; saveSettings(); }));
    $$('[name=ai]', view).forEach(r => r.addEventListener('change', () => { settings.aiProvider = r.value; saveSettings(); toast('حُفظ الاختيار — سيُستخدم عند تفعيل التكامل'); }));
    $('#swHistory').addEventListener('change', e => { settings.saveHistory = e.target.checked; saveSettings(); if (!e.target.checked) Store.del('history'); usage(); });
    $('#clrHist').addEventListener('click', () => { Store.del('history'); usage(); toast('مُسح سجل البحث', 'success'); });
    const xs = html => { if ($('#xferStatus')) $('#xferStatus').innerHTML = html; };
    $('#expLib').addEventListener('click', async () => {
      const btn = $('#expLib'); btn.disabled = true;
      try {
        xs(`<span class="spin" aria-hidden="true"></span> جارٍ تجهيز ملف التصدير…`);
        const data = await Library.exportData((i, n) => xs(`<span class="spin" aria-hidden="true"></span> تجهيز الملف ${fmt(i)} من ${fmt(n)}…`));
        const nFiles = Object.values(data.files).reduce((s, a) => s + a.length, 0);
        if (!nFiles && !data.customBooks.length) { xs('لا توجد ملفات أو كتب مضافة لتصديرها.'); return; }
        const blob = new Blob([JSON.stringify(data)], { type: 'application/json' });
        const a = document.createElement('a');
        a.href = URL.createObjectURL(blob);
        a.download = `مكتبة-الباحث-${new Date().toISOString().slice(0, 10)}.json`;
        document.body.appendChild(a); a.click(); a.remove();
        setTimeout(() => URL.revokeObjectURL(a.href), 60000);
        const busy = Extractor.isBusy() ? ' تنبيه: يوجد تحويل جارٍ، فصُدِّر ما أُنجز منه حتى الآن فقط.' : '';
        xs(`<span class="status status-ready">صُدِّرت المكتبة</span> ${fmt(nFiles)} ملف، حجم الملف ${fmtBytes(blob.size)} — تجده في مجلد التنزيلات.${busy}`);
        toast('تم تصدير المكتبة', 'success');
      } catch (e) {
        console.error(e); xs(`<span class="status status-failed">تعذّر التصدير: ${esc(e.message || e)}</span>`);
      } finally { btn.disabled = false; }
    });
    $('#impLib').addEventListener('click', () => {
      if (Extractor.isBusy()) { toast('انتظر انتهاء الاستخراج أو التعرّف الجاري، أو أوقفه مؤقتاً، ثم استورد', 'error'); return; }
      $('#impIn').click();
    });
    $('#impIn').addEventListener('change', async e => {
      const file = e.target.files[0]; e.target.value = '';
      if (!file) return;
      try {
        xs(`<span class="spin" aria-hidden="true"></span> قراءة الملف…`);
        let data;
        try { data = JSON.parse(await file.text()); } catch (err) { throw new Error('الملف تالف أو ليس ملف تصدير صالحاً.'); }
        const r = await Library.importData(data, (i, n) => xs(`<span class="spin" aria-hidden="true"></span> استيراد الملف ${fmt(i)} من ${fmt(n)}…`));
        const parts = [];
        if (r.added) parts.push(`أُضيف ${fmt(r.added)} ملف`);
        if (r.updated) parts.push(`حُدِّث ${fmt(r.updated)} ملف بنسخة أكمل`);
        if (r.books) parts.push(`${fmt(r.books)} كتاب مضاف`);
        if (r.skipped) parts.push(`تُرك ${fmt(r.skipped)} ملف لأن الموجود مساوٍ أو أكمل`);
        xs(`<span class="status status-ready">اكتمل الاستيراد</span> ${parts.join('، ') || 'لا جديد في الملف'}.`);
        updateNavBadges(); usage();
        toast('اكتمل الاستيراد', 'success');
      } catch (err) {
        console.error(err); xs(`<span class="status status-failed">تعذّر الاستيراد: ${esc(err.message || err)}</span>`);
      }
    });
    // Gemini: حفظ المفتاح واختباره، واختيار النموذج
    const gs = html => { const el = $('#gemStatus'); if (el) el.innerHTML = html; };
    $('#gemSave').addEventListener('click', async () => {
      const key = $('#gemKey').value.trim();
      if (!key) { toast('ألصق المفتاح أولاً', 'error'); return; }
      $('#gemSave').disabled = true;
      gs(`<span class="spin" aria-hidden="true"></span> اختبار المفتاح مع Google…`);
      try {
        const r = await Gemini.connect(key);
        gs(`<span class="status status-ready">المفتاح يعمل</span> ${fmt(r.models.length)} نموذج متاح — المختار: <bdi>${esc(r.model)}</bdi>`);
        $('#gemModel').innerHTML = r.models.map(m => `<option ${m === r.model ? 'selected' : ''}>${esc(m)}</option>`).join('');
        $('.gem-model').hidden = false; $('#gemDel').hidden = false;
        $('#gemChip').textContent = 'مفعّل'; $('#gemChip').className = 'chip chip-green';
        toast('تم تفعيل Gemini', 'success');
      } catch (e) {
        gs(`<span class="status status-failed">${esc(e.message || e)}</span>`);
      } finally { $('#gemSave').disabled = false; }
    });
    $('#gemModel').addEventListener('change', e => { Gemini.setModel(e.target.value); toast('تم اختيار النموذج ' + e.target.value, 'success'); });
    $('#gemDel').addEventListener('click', () => {
      Gemini.setKey(''); $('#gemKey').value = ''; $('#gemDel').hidden = true;
      if (Gemini.usingBuiltIn()) { gs('حُذف مفتاحك الخاص — تعود المنصة إلى المفتاح المضمّن في هذه النسخة.'); return; }
      $('.gem-model').hidden = true;
      $('#gemChip').textContent = 'غير مفعّل'; $('#gemChip').className = 'chip chip-gold';
      gs('حُذف المفتاح من هذا المتصفح.');
    });

    $('#clrAll').addEventListener('click', () => modal({
      title: 'مسح جميع البيانات المحلية',
      body: '<p>سيُحذف من هذا المتصفح: الإعدادات، وسجل البحث، والملفات المضافة ونصوصها، والكتب التي أضفتها، ونصوص المقارنة، ومسودات النص المستخرج. <strong>لا يمكن التراجع عن ذلك.</strong> الملفات الأصلية على جهازك لن تتأثر.</p>',
      actions: [{ label: 'مسح الكل', cls: 'btn-danger', onClick: async () => { await Store.clearAll(); Object.assign(settings, { theme: 'auto', fontSize: 'md', saveHistory: true, aiProvider: 'none' }); applySettings(); updateNavBadges(); toast('مُسحت جميع البيانات المحلية', 'success'); Views.settings(); } }, { label: 'إلغاء' }]
    }));
  };

  /* ==========================================================
     القائمة والتوجيه
     ========================================================== */
  const NAV = [
    { r: 'home', t: 'الرئيسية', i: 'home' },
    { r: 'search', t: 'محرك البحث العلمي', i: 'search' },
    { sep: 'الأقسام الرئيسية' },
    { r: 'shamela', t: 'المكتبة الشاملة السحابية', i: 'cloud' },
    { r: 'library', t: 'المكتبة الخاصة', i: 'books' },
    { r: 'ocr', t: 'تحويل الكتابة اليدوية', i: 'pen' },
    { sep: 'أدوات' },
    { r: 'compare', t: 'مقارنة الأقوال والمصادر', i: 'compare' },
    { r: 'settings', t: 'الإعدادات والخصوصية', i: 'settings' }
  ];
  const TITLES = Object.fromEntries(NAV.filter(n => n.r).map(n => [n.r, n.t]));

  function setTitle(t) {
    $('#pageTitle').textContent = t;
    document.title = t + ' — الباحث العلمي';
  }

  function updateNavBadges() {
    const n = getCompare().items.length;
    const link = $('.nav-link[data-route="compare"]');
    if (!link) return;
    let b = link.querySelector('.chip');
    if (n) { if (!b) { b = document.createElement('span'); b.className = 'chip chip-gold'; b.style.marginInlineStart = 'auto'; link.appendChild(b); } b.textContent = fmt(n); }
    else if (b) b.remove();
  }

  function currentRoute() {
    const h = location.hash.replace(/^#\/?/, '') || 'home';
    const [name, ...rest] = h.split('/');
    return [name, rest.length ? decodeURIComponent(rest.join('/')) : ''];
  }

  /* شارة الاستخراج في الشريط العلوي — تظهر من أي صفحة */
  function updateJobPill() {
    const jobs = Library.activeJobs();
    const pill = $('#jobPill');
    if (!jobs.length) { pill.hidden = true; return; }
    const cur = jobs.find(j => j.state === 'extracting') || jobs[0];
    const b = Library.byId(cur.bookId);
    pill.hidden = false;
    pill.href = '#/book/' + encodeURIComponent(cur.bookId);
    pill.title = `استخراج نص «${b ? b.title : ''}» — اضغط لمتابعة التفاصيل`;
    pill.innerHTML = `<span class="spin" aria-hidden="true"></span><span>${cur.phase === 'ocr' ? 'تعرّف ضوئي' : 'استخراج النص'} ${cur.state === 'queued' ? '' : pct(cur.progress)}</span>${jobs.length > 1 ? `<small>+${fmt(jobs.length - 1)}</small>` : ''}`;
  }

  let libTimer = null;
  function onExtractEvent(evt) {
    updateJobPill();
    const [name, param] = currentRoute();
    const onThisBook = name === 'book' && param === evt.bookId;
    if (evt.done) {
      const b = Library.byId(evt.bookId);
      if (evt.needsOcr || evt.paused) {
        toast(evt.paused ? `أُوقف التعرّف الضوئي على «${b ? b.title : ''}» — المنجز محفوظ وقابل للبحث`
                         : `«${b ? b.title : ''}» ملف مصوَّر — يمكنك بدء التعرّف الضوئي من صفحة الكتاب`);
        if (onThisBook) Views.book(evt.bookId);
        if (name === 'library') renderLib();
        return;
      }
      toast(evt.ok ? `اكتمل استخراج نص «${b ? b.title : ''}» وأصبح قابلاً للبحث` : `تعذّر استخراج نص «${b ? b.title : ''}» — راجع التفاصيل`, evt.ok ? 'success' : 'error');
      if (onThisBook) Views.book(evt.bookId);
      if (name === 'library') renderLib();
      return;
    }
    if (onThisBook) {
      const el = document.querySelector(`[data-job="${evt.fileId}"]`);
      if (el && evt.file) {
        const pausing = el.querySelector('[data-ocr-pause][disabled]');
        el.innerHTML = jobInner(evt.file);
        if (pausing) { const nb = el.querySelector('[data-ocr-pause]'); if (nb) { nb.disabled = true; nb.textContent = pausing.textContent; } }
      } else if (!el && evt.file && (evt.file.state === 'extracting' || evt.file.state === 'queued')) Views.book(evt.bookId);
      const bs = $('#bookStatus');
      if (bs) bs.innerHTML = statusHtml(Library.status(evt.bookId));
    }
    if (name === 'library' && !libTimer) {
      libTimer = setTimeout(() => { libTimer = null; if (currentRoute()[0] === 'library') renderLib(); }, 400);
    }
  }

  /* نبضة «هل ما زال يعمل؟» — تُحدَّث كل ثانية من وقت آخر تقدم فعلي */
  function tickBeats() {
    $$('[data-beat]').forEach(el => {
      const s = Math.round((Date.now() - Number(el.dataset.beat)) / 1000);
      el.classList.toggle('stalled', s > 30);
      el.textContent = s < 3 ? 'نشط الآن'
        : s > 30 ? `لم يُسجَّل تقدم منذ ${fmtDur(s)} — قد تكون الصفحة الحالية كبيرة، يُرجى الانتظار`
        : `آخر تقدم قبل ${fmtDur(s)}`;
    });
  }

  function toggleSidebar(open) {
    $('#sidebar').classList.toggle('open', open);
    $('#scrim').hidden = !open;
    $('#menuBtn').setAttribute('aria-expanded', String(open));
  }

  function route() {
    const h = location.hash.replace(/^#\/?/, '') || 'home';
    const [name, ...rest] = h.split('/');
    const param = rest.length ? decodeURIComponent(rest.join('/')) : '';
    const key = Views[name] ? name : 'home';
    setTitle(TITLES[key] || 'الباحث العلمي');
    $('#modal-root').innerHTML = '';
    try { Views[key](param); }
    catch (err) {
      console.error(err);
      view.innerHTML = `<div class="notice notice-warn">${icon('info')}<div>حدث خطأ أثناء عرض الصفحة: ${esc(err.message)}</div></div>`;
    }
    const active = key === 'book' ? 'library' : key;
    $$('.nav-link').forEach(a => a.classList.toggle('active', a.dataset.route === active));
    $$('.nav-link').forEach(a => a.dataset.route === active ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'));
    toggleSidebar(false);
    window.scrollTo(0, 0);
  }

  function init() {
    $('#nav').innerHTML = NAV.map(n => n.sep
      ? `<div class="nav-sep">${esc(n.sep)}</div>`
      : `<a class="nav-link" href="#/${n.r}" data-route="${n.r}">${icon(n.i)}<span>${esc(n.t)}</span></a>`).join('');
    $('#menuBtn').innerHTML = icon('menu');
    $('#menuBtn').addEventListener('click', () => toggleSidebar(!$('#sidebar').classList.contains('open')));
    $('#scrim').addEventListener('click', () => toggleSidebar(false));
    document.addEventListener('keydown', e => { if (e.key === 'Escape' && $('#sidebar').classList.contains('open')) toggleSidebar(false); });
    $('#themeBtn').addEventListener('click', () => {
      settings.theme = effectiveTheme() === 'dark' ? 'light' : 'dark';
      saveSettings();
      toast(settings.theme === 'dark' ? 'تم تفعيل الوضع الليلي' : 'تم تفعيل الوضع النهاري');
    });
    applySettings();
    updateNavBadges();
    TextDB.migrate().then(n => { if (n) toast(`نُقلت نصوص ${fmt(n)} ملف إلى التخزين الجديد`, 'success'); })
      .catch(e => { console.error(e); toast('تعذّر فتح قاعدة بيانات النصوص في هذا المتصفح', 'error'); });
    Extractor.on(onExtractEvent);
    updateJobPill();
    setInterval(tickBeats, 1000);
    // زر الإيقاف المؤقت داخل لوحة التقدم (تُعاد رسمها باستمرار، لذا نستخدم التفويض)
    document.addEventListener('click', e => {
      const btn = e.target.closest('[data-ocr-pause]');
      if (!btn) return;
      if (Extractor.pause(btn.dataset.ocrPause)) {
        btn.disabled = true; btn.textContent = 'جارٍ الإيقاف بعد الصفحات الحالية…';
        toast('سيتوقف بعد إنهاء الصفحات الجارية وحفظها');
      }
    });
    window.addEventListener('beforeunload', e => {
      if (Extractor.isBusy()) { e.preventDefault(); e.returnValue = ''; } // تنبيه قبل إغلاق الصفحة أثناء الاستخراج
    });
    window.addEventListener('hashchange', route);
    // الأغلفة محفوظة في IndexedDB: نحمّلها ثم نعرض الصفحة (ولا نعطّل العرض إن تعذّرت)
    Covers.init().catch(e => console.warn('تعذّر تحميل الأغلفة', e)).then(route);
  }

  init();
})();
