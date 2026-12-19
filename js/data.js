/* ==========================================================
   البيانات الأولية للنموذج
   - الكتب التسعة: قائمة الكتب المطلوبة في المكتبة الخاصة (بيانات وصفية فقط).
     لا تحتوي على أي نص من الكتب. عدد الأجزاء والصفحات غير مُدرج لأنه
     يختلف باختلاف الطبعات، ويُستكمل بعد اعتماد طبعة أو إضافة الملف.
   - كتالوج الشاملة التوضيحي: أسماء وهمية صريحة لعرض شكل النتائج فقط.
   ========================================================== */
window.APP_DATA = {
  books: [
    { id: 'jami-kabir', title: 'الجامع الكبير', author: 'جلال الدين السيوطي',
      authorFull: 'جلال الدين عبد الرحمن بن أبي بكر السيوطي', death: 911, subject: 'الحديث النبوي',
      volumes: null, pages: null, tone: 0 },
    { id: 'nukat-ibn-salah', title: 'النكت', author: 'ابن الصلاح',
      authorFull: 'أبو عمرو عثمان بن عبد الرحمن الشهرزوري (ابن الصلاح)', death: 643, subject: 'علوم الحديث',
      volumes: null, pages: null, tone: 1 },
    { id: 'nukat-ibn-hajar', title: 'النكت', author: 'ابن حجر العسقلاني',
      authorFull: 'شهاب الدين أحمد بن علي بن حجر العسقلاني', death: 852, subject: 'علوم الحديث',
      volumes: null, pages: null, tone: 2 },
    { id: 'nukat-biqai', title: 'النكت', author: 'البقاعي',
      authorFull: 'برهان الدين إبراهيم بن عمر البقاعي', death: 885, subject: 'علوم الحديث',
      volumes: null, pages: null, tone: 3 },
    { id: 'dalail-nubuwwa', title: 'دلائل النبوة', author: 'البيهقي',
      authorFull: 'أبو بكر أحمد بن الحسين البيهقي', death: 458, subject: 'السيرة النبوية',
      volumes: null, pages: null, tone: 4 },
    { id: 'istiab', title: 'الاستيعاب في معرفة الأصحاب', author: 'ابن عبد البر',
      authorFull: 'أبو عمر يوسف بن عبد الله بن عبد البر النمري القرطبي', death: 463, subject: 'تراجم الصحابة',
      volumes: null, pages: null, tone: 5 },
    { id: 'isaba', title: 'الإصابة في تمييز الصحابة', author: 'ابن حجر العسقلاني',
      authorFull: 'شهاب الدين أحمد بن علي بن حجر العسقلاني', death: 852, subject: 'تراجم الصحابة',
      volumes: null, pages: null, tone: 2 },
    { id: 'nukat-zarkashi', title: 'النكت', author: 'الزركشي',
      authorFull: 'بدر الدين محمد بن عبد الله بن بهادر الزركشي', death: 794, subject: 'علوم الحديث',
      volumes: null, pages: null, tone: 6 },
    { id: 'qawl-musaddad', title: 'القول المسدد في الذب عن مسند الإمام أحمد', author: 'ابن حجر العسقلاني',
      authorFull: 'شهاب الدين أحمد بن علي بن حجر العسقلاني', death: 852, subject: 'الحديث النبوي',
      volumes: null, pages: null, tone: 7 }
  ],

  // ألوان أغلفة هادئة (للتمييز البصري فقط)
  coverTones: [
    ['#1d355f', '#13244a'], ['#27463f', '#1a312c'], ['#3b2f4f', '#271f36'], ['#4a3726', '#332518'],
    ['#24405a', '#172b3e'], ['#3d3f2a', '#2a2b1c'], ['#4b2c32', '#331d22'], ['#2b3a52', '#1c2739']
  ],

  // كتالوج توضيحي للمكتبة الشاملة — ليس كتباً حقيقية
  demoShamelaCatalog: [
    { book: 'كتاب توضيحي (١)', author: 'مؤلف توضيحي (أ)', subject: 'علوم الحديث', volume: '٢', page: '١٤٥', edition: 'بيانات طبعة توضيحية — دار نشر افتراضية، ط١' },
    { book: 'كتاب توضيحي (٢)', author: 'مؤلف توضيحي (ب)', subject: 'التراجم', volume: '٥', page: '٣١٢', edition: 'بيانات طبعة توضيحية — ط٢' },
    { book: 'كتاب توضيحي (٣)', author: 'مؤلف توضيحي (ج)', subject: 'السيرة', volume: null, page: '٨٨', edition: null },
    { book: 'كتاب توضيحي (٤)', author: 'مؤلف توضيحي (أ)', subject: 'علوم الحديث', volume: '١', page: '٢٧', edition: 'بيانات طبعة توضيحية — ط٣' },
    { book: 'كتاب توضيحي (٥)', author: 'مؤلف توضيحي (د)', subject: 'اللغة', volume: '٣', page: '٢٠٤', edition: null },
    { book: 'كتاب توضيحي (٦)', author: 'مؤلف توضيحي (هـ)', subject: 'التراجم', volume: null, page: null, edition: null }
  ]
};
