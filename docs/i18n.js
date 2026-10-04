// ---- Translations ----
// English is the source text in index.html. Elements marked data-i18n="key"
// get their innerHTML swapped from the table below; data-i18n-label="key"
// swaps aria-label. Strings used only from JS (theme label, button states)
// live under `en` / `ar` with no DOM counterpart.
const LANG_KEY = "focustube-lang";

const STRINGS = {
  en: {
    "lang.switch": "عربي",
    "lang.switchLabel": "Read this page in Arabic",
    "theme.light": "LIGHT",
    "theme.dark": "DARK",
    "dl.busy": "Downloading…",
  },
  ar: {
    "lang.switch": "EN",
    "lang.switchLabel": "Read this page in English",
    "theme.light": "فاتح",
    "theme.dark": "داكن",
    "theme.toggle": "تبديل المظهر",
    "dl.busy": "جارٍ التنزيل…",

    "meta.title": "FocusTube — شاهد يوتيوب بلا ضجيج",
    "meta.description":
      "مشغّل يوتيوب بلا إطار يبقى فوق كل النوافذ، لتشاهد وأنت تعمل. ابحث دون الصفحة الرئيسية، وشغّل قوائم التشغيل، وأضف الترجمات والنصوص، وتابع من حيث توقفت. بلا تعليقات ولا اقتراحات ولا فوضى. مجاني لويندوز وماك ولينكس.",

    "nav.label": "القائمة الرئيسية",
    "nav.tour": "جولة",
    "nav.features": "المزايا",
    "nav.why": "لماذا",
    "nav.how": "كيف يعمل",
    "nav.tips": "نصائح",
    "nav.faq": "الأسئلة الشائعة",
    "nav.download": "التنزيل",

    "tag.free": "مجاني",
    "tag.oss": "مفتوح المصدر",
    "tag.noAccount": "بلا حساب",
    "tag.privacy": "الخصوصية أولاً",

    "hero.title": 'شاهد يوتيوب<br /><em>بلا</em> أيّ<br /><span class="strike">تشتيت</span>.',
    "hero.lede":
      "مشغّل بلا إطار يبقى فوق كل النوافذ ويطفو في زاوية شاشتك بينما تعمل. ابحث أو الصق رابطًا ويبدأ الفيديو فورًا — بلا تعليقات، بلا اقتراحات، بلا واجهة متصفح.",

    "dl.windows": "التنزيل لويندوز",
    "dl.macos": "التنزيل لماك",
    "dl.linux": "التنزيل للينكس",
    "dl.note": "تم اختيار التنزيل المناسب لنظامك تلقائيًا",
    "dl.all": "عرض كل التنزيلات",

    "metric.installer": "حجم المثبّت",
    "metric.zero": "صفر",
    "metric.zeroLbl": "حسابات أو إعلانات أو تتبّع",
    "metric.search": "ابحث من أي مكان",
    "metric.platforms": "أنظمة تشغيل",

    "tick.ontop": "دائمًا في المقدمة",
    "tick.search": "بحث بلا صفحة رئيسية",
    "tick.noComments": "بلا تعليقات",
    "tick.noRecs": "بلا اقتراحات",
    "tick.playlists": "قوائم التشغيل",
    "tick.captions": "ترجمات ونصوص",
    "tick.mini": "مشغّل مصغّر",
    "tick.click": "النقر عبر النافذة",
    "tick.resume": "تابع من حيث توقفت",
    "tick.work": "اعمل وأنت تشاهد",

    "showcase.ontop": "دائمًا في المقدمة",

    "tour.title": "شاهده في 60 ثانية",
    "tour.sub":
      "دقيقة واحدة من البداية إلى النهاية: ابحث، واجعل الفيديو يطفو فوق عملك، وتابع الترجمة، ودوّن ملاحظاتك، واسأل الفيديو، ودع مؤقّت التركيز يعلن وقت الاستراحة.",
    "tour.cta": "شاهد الجولة",
    "tour.videoLabel": "جولة في FocusTube مدتها 60 ثانية",
    "tour.play": "تشغيل الجولة (60 ثانية)",

    "what.title": "ما هو FocusTube",
    "what.lead":
      "FocusTube <strong>نافذة صغيرة على سطح المكتب</strong> مبنية حول فكرة واحدة: شاهد ما جئت من أجله، ثم عُد إلى عملك. تطفو في زاوية، وتبقى فوق كل شيء، ولا تعرض لك بقية يوتيوب أبدًا.",
    "card.ontop.t": "دائمًا في المقدمة",
    "card.ontop.d":
      "يبقى فوق كل النوافذ الأخرى فيرافقك الفيديو بين التطبيقات. صغّره إلى مشغّل مصغّر في الزاوية بـ <kbd>Ctrl</kbd>+<kbd>M</kbd>.",
    "card.search.t": "بحث بلا صفحة رئيسية",
    "card.search.d":
      "ابحث عن الفيديوهات والأغاني وقوائم التشغيل من داخل التطبيق بـ <kbd>Ctrl</kbd>+<kbd>K</kbd>. بلا صفحة رئيسية، بلا اقتراحات، بلا دوّامة.",
    "card.playlists.t": "قوائم التشغيل والاستئناف",
    "card.playlists.d":
      "شغّل قوائم تشغيل كاملة، وانتقل إلى أي فيديو، وتابع من حيث توقفت بالضبط، مع قائمة بآخر ما شاهدته في شاشة البداية.",
    "card.captions.t": "الترجمات والنصوص",
    "card.captions.d":
      "ترجمات واضحة بلغتين في آن واحد، ونص كامل قابل للبحث تنقر عليه للانتقال، وملاحظات بتوقيتات يمكنك تصديرها.",
    "card.click.t": "الشفافية والنقر عبر النافذة",
    "card.click.d": "اجعل الفيديو شفافًا بشريط التعتيم، ثم دع النقرات تمرّ عبره مباشرة إلى النافذة التي خلفه.",
    "card.downloads.t": "التنزيل والمشاهدة دون اتصال",
    "card.downloads.d":
      "احفظ فيديو أو صوته فقط، أو فيديوهات تختارها من قائمة تشغيل، وشغّلها لاحقًا دون اتصال. تظهر الأحجام قبل أن تبدأ.",
    "card.timer.t": "مؤقّت التركيز",
    "card.timer.d":
      "مؤقّت مدمج بنظام 25/5 أو 50/10 يوقف الفيديو مؤقتًا عند حلول الاستراحة، مع سرعة تشغيل من 0.75× إلى 2×.",
    "card.ai.t": "ذكاء اصطناعي بمفتاحك الخاص",
    "card.ai.d":
      "اختياري: لخّص فيديو، أو اطرح عليه أسئلة، أو ترجم ترجمته النصية. اربط مفتاحك من Claude أو OpenAI أو Gemini أو نموذجًا محليًا، أو تجاهل الميزة تمامًا.",

    "why.title": "لماذا FocusTube؟",
    "why.sub": "يوتيوب في المتصفح مصمَّم ليبقيك تشاهد. أما FocusTube فمصمَّم ليساعدك على العمل.",
    "why.bad": "يوتيوب في المتصفح",
    "why.bad1": "تعليقات واقتراحات ومقاطع Shorts",
    "why.bad2": "يبدأ البحث من صفحة مصمَّمة لتشتيتك",
    "why.bad3": "تشغيل تلقائي لا ينتهي",
    "why.bad4": "يختفي خلف محرّر الأكواد",
    "why.bad5": "يحتل تبويبًا كاملًا في المتصفح",
    "why.bad6": "يتتبّع كل ما تشاهده",
    "why.bad7": "أكثر من 10 ميغابايت من الإعلانات وأدوات التتبّع",
    "why.good1": "مشغّل نظيف — ولا شيء غيره",
    "why.good2": "بحث بلا صفحة رئيسية",
    "why.good3": "أنت من يختار ما يُشغَّل",
    "why.good4": "دائمًا في المقدمة، ودائمًا ظاهر",
    "why.good5": "نافذة خفيفة بأقل من 10 ميغابايت",
    "why.good6": "بلا تتبّع وبلا حساب",
    "why.good7": "صفر إعلانات، صفر حشو",

    "how.title": "كيف يعمل",
    "how.sub": "ثلاث خطوات. بلا حساب، وبلا معالج إعداد.",
    "how.s1.t": "نزّله",
    "how.s1.d": "احصل على المثبّت المناسب لنظامك — ويندوز أو ماك أو لينكس. افتحه مرة واحدة وانتهى الأمر.",
    "how.s2.t": "ابحث أو الصق رابطًا",
    "how.s2.d":
      "اكتب ما تبحث عنه، أو الصق أي رابط يوتيوب (فيديو أو قائمة تشغيل أو youtu.be أو Shorts)، ثم اضغط <kbd>↵</kbd>. يُشغَّل مباشرة في المشغّل النظيف.",
    "how.s3.t": "اجعله يطفو",
    "how.s3.d": "يُشغَّل الفيديو في نافذة نظيفة تبقى فوق كل النوافذ. اسحبها إلى أي زاوية من شاشتك وابقَ مركّزًا.",

    "tips.title": "نصائح وحيل",
    "tips.sub": "استفد من FocusTube إلى أقصى حد مع هذه النصائح.",
    "tip1.t": "نظرة عبر الشفافية",
    "tip1.d": "اسحب شريط التعتيم في شريط العنوان لتجعل الفيديو شبه شفاف. مثالي لمتابعة دروس البرمجة وأنت تكتب.",
    "tip2.t": "وضع النقر عبر النافذة",
    "tip2.d":
      "اضغط <kbd>Ctrl</kbd>+<kbd>Alt</kbd>+<kbd>C</kbd> لتمرّ نقراتك عبر المشغّل مباشرة إلى النافذة التي خلفه. اجمعه مع تعتيم منخفض لتحصل على طبقة شفافة حقيقية، واضغط مجددًا لإيقافه.",
    "tip3.t": "المشغّل المصغّر",
    "tip3.d":
      "اضغط <kbd>Ctrl</kbd>+<kbd>M</kbd> لتصغير FocusTube إلى مشغّل صغير في زاوية شاشتك. تظهر عناصر التحكم عند تمرير المؤشر، واضغط مجددًا لاستعادته.",
    "tip4.t": "مفاتيح الوسائط تعمل",
    "tip4.d": "مفتاح التشغيل/الإيقاف في لوحة مفاتيحك يتحكم في FocusTube أيضًا — حتى عندما يكون تطبيق آخر نشطًا. دون أي إعداد إضافي.",
    "tip5.t": "ابحث من أي مكان",
    "tip5.d":
      "اضغط <kbd>Ctrl</kbd>+<kbd>K</kbd> أثناء التشغيل لتجد الفيديو أو الأغنية أو قائمة التشغيل التالية دون أن تتوقف. زر ⬇ بجانب أي نتيجة يحفظها لوقت لاحق.",
    "tip6.t": "الترجمة غير متزامنة؟",
    "tip6.d":
      "اضغط <kbd>G</kbd> أو <kbd>H</kbd> لتقديم الترجمة أو تأخيرها بخطوات ربع ثانية. تحتاج ترجمة لملف فيلم؟ استخدم «Find subtitles online» في قائمة CC.",
    "tip7.t": "ملاحظات بتوقيتات",
    "tip7.d":
      "افتح النص بـ <kbd>Shift</kbd>+<kbd>T</kbd>، وضع إشارة على الأسطر المهمة، وأضف كلماتك الخاصة، ثم صدّر كل شيء بصيغة Markdown مع روابط إلى اللحظة نفسها.",
    "tip8.t": "شريط الترجمة",
    "tip8.d":
      "اضغط <kbd>Shift</kbd>+<kbd>S</kbd> لتحويل النافذة إلى شريط رفيع من الترجمات الكبيرة المباشرة. تابع محاضرة دون أن تشغل مساحة تُذكر من الشاشة.",
    "tip9.t": "لا حاجة إلى حساب",
    "tip9.d": "لا تسجّل الدخول إلى Google أو يوتيوب أبدًا. سجل مشاهداتك وملاحظاتك ومواضع توقفك محفوظة على جهازك فقط.",

    "ctl.title": "عناصر التحكم",
    "ctl.sub": "كل شيء من لوحة المفاتيح. على ماك، استخدم <kbd>⌘</kbd> بدلًا من <kbd>Ctrl</kbd>.",
    "ctl.label": "اختصارات لوحة المفاتيح في FocusTube",
    "ctl.search": "البحث في يوتيوب",
    "ctl.search.k": "<kbd>Ctrl</kbd>+<kbd>K</kbd> · أو اكتب في مربع البداية",
    "ctl.play": "تشغيل / إيقاف مؤقت",
    "ctl.play.k": "<kbd>Space</kbd> · مفتاح الوسائط <kbd>Play/Pause</kbd> (يعمل من أي تطبيق)",
    "ctl.next": "التالي / السابق في قائمة التشغيل",
    "ctl.speed": "أسرع / أبطأ",
    "ctl.mini": "المشغّل المصغّر",
    "ctl.click": "تفعيل / إيقاف النقر عبر النافذة",
    "ctl.cc": "إظهار / إخفاء الترجمة",
    "ctl.sync": "تقديم / تأخير الترجمة",
    "ctl.sync.k": "<kbd>G</kbd> · <kbd>H</kbd> (خطوات 0.25 ث)",
    "ctl.transcript": "النص والملاحظات والذكاء الاصطناعي",
    "ctl.strip": "شريط الترجمة",
    "ctl.open": "فتح ملف محلي",
    "ctl.load": "التحميل أو البحث",
    "ctl.load.k": "<kbd>↵</kbd> بعد الكتابة أو لصق رابط",
    "ctl.pin": "التثبيت في المقدمة / إلغاؤه",
    "ctl.pin.k": "زر الدبوس في شريط العنوان",
    "ctl.new": "فيديو جديد",
    "ctl.new.k": "زر + في شريط العنوان",
    "ctl.min": "تصغير",
    "ctl.min.k": "زر — في شريط العنوان",
    "ctl.close": "إغلاق",
    "ctl.close.k": "زر ✕ في شريط العنوان · <kbd>Alt</kbd>+<kbd>F4</kbd>",

    "faq.title": "الأسئلة الشائعة",
    "faq.sub": "أسئلة متكررة حول FocusTube.",
    "faq1.q": "هل أحتاج إلى حساب يوتيوب أو مفتاح API؟",
    "faq1.a":
      "لا. المشاهدة والبحث وقوائم التشغيل لا تحتاج إلى حساب أو مفتاح أو تسجيل دخول. هناك إضافتان اختياريتان تستخدمان مفاتيحك المجانية إن أردتهما: مزايا الذكاء الاصطناعي (مفتاح من Claude أو OpenAI أو Gemini أو OpenRouter، أو نموذج محلي) والبحث عن الترجمات عبر الإنترنت (مفتاح من OpenSubtitles.com).",
    "faq2.q": "هل يعرض FocusTube إعلانات؟",
    "faq2.a":
      "لا. يعرض FocusTube الفيديوهات عبر مشغّل يوتيوب القياسي، الذي قد يعرض إعلانات قبل الفيديو أو فوقه بحسب الفيديو. لا يضيف FocusTube نفسه أي إعلانات أو محتوى مموّل أو تتبّع.",
    "faq3.q": "هل يعمل مع YouTube Music أو قوائم التشغيل؟",
    "faq3.a":
      "نعم. الصق رابط قائمة تشغيل أو ابحث في تبويب Playlists، ثم تصفّح القائمة كاملة، أو انتقل إلى أي فيديو، أو تخطَّ إلى التالي بـ <kbd>Shift</kbd>+<kbd>N</kbd>. ويبحث تبويب Music في أغاني YouTube Music، التي تُشغَّل في النافذة النظيفة نفسها.",
    "faq4.q": "كيف يعمل البحث والتنزيل؟",
    "faq4.a":
      "يعتمد كلاهما على الأداة مفتوحة المصدر yt-dlp (مع FFmpeg للفيديو عالي الدقة وملفات MP3). يجلبهما FocusTube مرة واحدة، عند أول استخدام لأيٍّ من الميزتين، ليبقى المثبّت صغيرًا. لصق الروابط يعمل بدونهما. يُرجى ألّا تنزّل إلا المحتوى الذي يحق لك تنزيله.",
    "faq5.q": "كيف تعمل مزايا الذكاء الاصطناعي، وكم تكلّف؟",
    "faq5.a":
      "هي اختيارية وتستخدم حسابك الخاص لدى مزوّد الذكاء الاصطناعي: أضف مفتاحًا من ⋯ ← AI features. عندها يرسل FocusTube عنوان الفيديو ونصّه إلى المزوّد الذي اخترته، وتُحتسب التكلفة على حسابك بأسعاره المعتادة. بدون مفتاح لا يُرسَل أي شيء، وتعمل كل الميزات الأخرى كالمعتاد.",
    "faq6.q": "هل يمكنني مشاهدة البث المباشر؟",
    "faq6.a": "نعم — روابط البث المباشر على يوتيوب تعمل تمامًا مثل الفيديوهات المسجّلة. الصق الرابط ويبدأ البث.",
    "faq7.q": "هل FocusTube مفتوح المصدر؟",
    "faq7.a": "نعم. الشيفرة المصدرية كاملة متاحة على GitHub بترخيص مفتوح المصدر. المساهمات والبلاغات وطلبات الميزات مرحَّب بها.",
    "faq8.q": "هل يجمع أي بيانات؟",
    "faq8.a":
      "لا شيء على الإطلاق. لا يحتوي FocusTube على أي تحليلات أو قياس عن بُعد أو تتبّع أو إعلانات، وليس له خادم خاص به. يتصل بيوتيوب لتشغيل الفيديوهات والبحث عنها، ويتحقق من GitHub بحثًا عن إصدارات جديدة. ولا يتصل بـ OpenSubtitles أو بمزوّد ذكاء اصطناعي إلا إذا أضفت مفتاحًا لهما. سجلّك وملاحظاتك ومفاتيحك تبقى على جهازك.",

    "cta.title": "احصل على FocusTube",
    "cta.sub": "مجاني ومفتوح المصدر. مثبّت بنقرة واحدة لويندوز، ونسخ محمولة لماك ولينكس.",

    "foot.about": "FocusTube — مشغّل يوتيوب نظيف يبقى فوق كل النوافذ. مبني باستخدام Tauri وReact.",
    "foot.made": "صُنع لمن يفضّلون أن يعملوا.",
    "foot.credit": "صُنع بـ ❤️ بواسطة",
    "foot.issue": "الإبلاغ عن مشكلة",
    "foot.discussions": "النقاشات",
    "foot.releases": "الإصدارات",
  },
};

const i18n = (() => {
  const html = document.documentElement;
  const metaDesc = document.querySelector('meta[name="description"]');
  // English originals, captured on first switch so we can switch back. Text
  // is kept in a data-i18n-en attribute rather than a Map so it survives code
  // that re-renders an element from its HTML (the download buttons do).
  const originalLabel = new Map();
  const originalMeta = { title: document.title, description: metaDesc ? metaDesc.content : "" };
  let lang = html.lang === "ar" ? "ar" : "en";

  function t(key) {
    return STRINGS[lang][key] ?? STRINGS.en[key] ?? "";
  }

  function apply() {
    const ar = lang === "ar";
    const dict = STRINGS.ar;

    document.querySelectorAll("[data-i18n]").forEach((el) => {
      if (!("i18nEn" in el.dataset)) el.dataset.i18nEn = el.innerHTML;
      const value = ar ? dict[el.dataset.i18n] : undefined;
      el.innerHTML = value ?? el.dataset.i18nEn;
    });
    document.querySelectorAll("[data-i18n-label]").forEach((el) => {
      if (!originalLabel.has(el)) originalLabel.set(el, { label: el.getAttribute("aria-label") || "", title: el.title });
      const orig = originalLabel.get(el);
      const value = ar ? dict[el.dataset.i18nLabel] : undefined;
      el.setAttribute("aria-label", value ?? orig.label);
      if (orig.title) el.title = value ?? orig.title;
    });

    document.title = ar ? dict["meta.title"] : originalMeta.title;
    if (metaDesc) metaDesc.content = ar ? dict["meta.description"] : originalMeta.description;

    const toggle = document.getElementById("lang-toggle");
    if (toggle) {
      toggle.textContent = t("lang.switch");
      toggle.setAttribute("aria-label", t("lang.switchLabel"));
      toggle.lang = ar ? "en" : "ar";
    }

    document.dispatchEvent(new CustomEvent("langchange", { detail: { lang } }));
  }

  function set(next) {
    lang = next === "ar" ? "ar" : "en";
    html.lang = lang;
    html.dir = lang === "ar" ? "rtl" : "ltr";
    try {
      localStorage.setItem(LANG_KEY, lang);
    } catch {}
    // Keep the URL shareable: ?lang=ar opens the Arabic page directly.
    const url = new URL(location.href);
    if (lang === "ar") url.searchParams.set("lang", "ar");
    else url.searchParams.delete("lang");
    history.replaceState(null, "", url);
    apply();
  }

  const toggle = document.getElementById("lang-toggle");
  if (toggle) toggle.addEventListener("click", () => set(lang === "ar" ? "en" : "ar"));

  if (lang === "ar") apply();

  return { t, get lang() { return lang; } };
})();
