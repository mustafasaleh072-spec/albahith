/* ==========================================================
   الاستيراد من OpenITI (Open Islamicate Texts Initiative)
   مدوّنة أكاديمية مفتوحة لنصوص التراث العربي، منشورة على GitHub.
   - النص يُجلب مباشرة من raw.githubusercontent.com (يسمح بالجلب من المتصفح).
   - صيغة النص: OpenITI mARkdown. علامة PageV01P023 تُغلق الصفحة ٢٣ من الجزء ١
     في الطبعة المطبوعة، فنحفظ النص صفحةً صفحة مع رقم الجزء والصفحة للتوثيق.
   - النص محرَّر رقمياً وليس ناتج تعرّف ضوئي، لكنه قد يختلف عن طبعتك؛ يُذكر المصدر دائماً.
   ========================================================== */
window.OpenITI = (function () {
  const ar = n => Number(n).toLocaleString('ar-EG');
  const versions = bookId => (window.OPENITI_CATALOG || {})[bookId] || [];
  const has = bookId => versions(bookId).length > 0;

  // تنزيل مع نسبة تقدّم حقيقية
  async function download(url, onProgress) {
    const res = await fetch(url);
    if (!res.ok) throw new Error(`تعذّر جلب النص (رمز ${res.status}).`);
    const total = Number(res.headers.get('Content-Length')) || 0;
    if (!res.body || !res.body.getReader) { const tx = await res.text(); return { text: tx, bytes: tx.length }; }
    const reader = res.body.getReader(); const chunks = []; let got = 0;
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      chunks.push(value); got += value.length;
      if (onProgress) onProgress(got, total);
    }
    const all = new Uint8Array(got); let o = 0;
    for (const c of chunks) { all.set(c, o); o += c.length; }
    return { text: new TextDecoder('utf-8').decode(all), bytes: got };
  }

  function headerMeta(head, key) {
    const m = head.match(new RegExp('#META#\\s*\\S*' + key + '\\S*\\s*::\\s*(.+)'));
    const v = m ? m[1].trim() : '';
    return /^(NODATA|NOTGIVEN)$/.test(v) ? '' : v;
  }

  function cleanPage(s) {
    return s.split('\n').map(line => line
        .replace(/^#{1,3}\s*\|*\s*/, '')      // بداية الفقرة (#) والعناوين (### |)
        .replace(/\s*\bms\d+\b\s*/g, ' ')      // علامات التقسيم الآلي
        .replace(/[ \t]+/g, ' ').trim())
      .filter(Boolean).join('\n');
  }

  // يحوّل نص mARkdown إلى صفحات + تسميات «ج١ ص٢٣»
  function parse(raw) {
    const t = raw.replace(/\r/g, '');
    const cut = t.indexOf('#META#Header#End#');
    const head = cut >= 0 ? t.slice(0, cut) : '';
    let body = cut >= 0 ? t.slice(cut + '#META#Header#End#'.length) : t;
    body = body.replace(/\n~~/g, ' ');       // أسطر الفقرة الواحدة تُضمّ في سطر واحد
    const parts = body.split(/\s*PageV(\d+)P(\d+)\s*/);
    const pages = [], tags = [];
    for (let k = 0; k + 2 < parts.length; k += 3) {
      pages.push(cleanPage(parts[k]));
      tags.push([Number(parts[k + 1]), Number(parts[k + 2])]);
    }
    const tail = cleanPage(parts[parts.length - 1] || '');
    if (tail) { if (pages.length) pages[pages.length - 1] += '\n' + tail; else { pages.push(tail); tags.push([0, 0]); } }
    const vols = new Set(tags.map(x => x[0]).filter(v => v > 0));
    const multi = vols.size > 1;
    const labels = tags.map(([v, p]) => v === 0 || p === 0 ? 'المقدمة' : (multi ? `ج${ar(v)} ص${ar(p)}` : `ص${ar(p)}`));
    // دمج صفحات فارغة تماماً مع ما بعدها لا يلزم؛ نُبقيها لتطابق الترقيم
    return {
      pages, labels, volumes: vols.size || 1,
      meta: {
        editor: headerMeta(head, 'EdEDITOR'), edition: headerMeta(head, 'EdNUMBER'),
        publisher: headerMeta(head, 'EdPUBLISHER'), title: headerMeta(head, 'BookTITLE')
      }
    };
  }

  // نص التوثيق المختصر للطبعة
  function editionText(m) {
    return [m.editor && 'تحقيق: ' + m.editor, m.edition && 'ط. ' + m.edition, m.publisher].filter(Boolean).join('، ');
  }

  // وصف مصدر النسخة من معرّفها (Shamela0012288 → نسخة المكتبة الشاملة)
  const SRC = [['Shamela', 'نسخة المكتبة الشاملة'], ['ShamAY', 'نسخة الشاملة (أ.ي)'], ['Sham', 'نسخة الشاملة'],
               ['JK', 'نسخة جامع الكتب الإسلامية'], ['Shia', 'نسخة مكتبة أهل البيت'], ['Masaha', 'نسخة المساحة'],
               ['Zaydiyya', 'نسخة المكتبة الزيدية'], ['Kraken', 'نسخة OCR آلية'], ['Rafed', 'نسخة رافد']];
  function sourceLabel(vid) { const s = SRC.find(([k]) => vid.startsWith(k)); return s ? s[1] : 'نسخة أخرى'; }
  // رابط صفحة الكتاب في موقع الشاملة الرسمي إن كانت النسخة منقولة منه
  function shamelaLink(vid) { const m = /^Shamela0*(\d+)/.exec(vid); return m ? 'https://shamela.ws/book/' + m[1] : ''; }

  // ملفات OpenITI قد تكون بلا امتداد أو بامتداد مرحلة التحرير؛ نجرّب بالترتيب
  async function resolveUrl(base) {
    for (const ext of ['', '.mARkdown', '.completed', '.inProgress']) {
      try { const r = await fetch(base + ext, { method: 'HEAD' }); if (r.ok) return base + ext; } catch (e) { throw new Error('تعذّر الاتصال بـ GitHub — تحقّق من الإنترنت.'); }
    }
    throw new Error('لم يُعثر على ملف هذه النسخة في OpenITI.');
  }

  async function importVersion(bookId, uri, onProgress, vOverride) {
    const v = vOverride || versions(bookId).find(x => x.uri === uri);
    if (!v) throw new Error('النسخة غير موجودة في الفهرس.');
    const step = (p, stage) => onProgress && onProgress(p, stage);
    step(0.01, 'الاتصال بـ OpenITI…');
    const t0 = performance.now();
    const { text, bytes } = await download(v.url, (got, total) =>
      step(total ? 0.05 + 0.8 * got / total : 0.4, `تنزيل النص… ${(got / 1048576).toLocaleString('ar-EG', { maximumFractionDigits: 1 })} م.ب`));
    step(0.88, 'تقسيم النص إلى صفحات الطبعة…');
    await new Promise(r => setTimeout(r, 0));
    const p = parse(text);
    if (!p.pages.length || !p.pages.some(Boolean)) throw new Error('لم يُعثر على نص في الملف.');
    const m = Object.assign({}, p.meta);
    ['editor', 'edition', 'publisher'].forEach(k => { if (!m[k]) m[k] = v[k] || ''; });
    step(0.94, 'الحفظ في مكتبتك…');
    const joined = p.pages.join('\f');
    const r = await window.Library.addRemoteText(bookId, {
      name: `${v.title || m.title} — OpenITI (${v.source})`,
      size: bytes, ext: 'oti', text: joined, labels: p.labels,
      extra: {
        source: 'openiti', pagesTotal: p.pages.length, volumes: p.volumes,
        openiti: { uri: v.uri, url: v.url, source: v.source, shamelaUrl: v.shamelaUrl || '', edition: editionText(m) },
        note: `نص محرَّر من مدوّنة OpenITI (${v.source})${editionText(m) ? ' — ' + editionText(m) : ''}. ${ar(p.pages.length)} صفحة بترقيم الطبعة المطبوعة. قابل للبحث.`
      }
    });
    step(1, 'اكتمل');
    return Object.assign(r, { pages: p.pages.length, secs: (performance.now() - t0) / 1000 });
  }

  return { versions, has, importVersion, parse, editionText, download, sourceLabel, shamelaLink, resolveUrl };
})();
