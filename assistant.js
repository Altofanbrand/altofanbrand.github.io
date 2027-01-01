/*!
 * مساعد الطوفان — المساعد داخل الموقع (المرحلة 1)
 * كل الردود مبنية على محتوى صفحات الموقع نفسه (index.html / wallet.html / card-holder.html).
 * مفيش أي مفاتيح سرية جوه الصفحة. الاتصال الخارجي الوحيد (اختياري) هو خدمة
 * سؤال صاحب البراند ASK_OWNER_ENDPOINT، وبتشتغل بس لما الرابط يتحدد تحت.
 */
(function () {
  "use strict";

  if (window.__altofanAssistant) return;
  window.__altofanAssistant = true;

  /* ===================== 1) البيانات (من صفحات الموقع) ===================== */

  var SHOP = {
    brand: "الطوفان",
    tagline: "أناقة في جيبك، بروح مصرية",
    shipping: 40,
    warrantyMonths: 6,
    exchangeDays: 10
  };

  var P_WALLET = {
    id: "wallet",
    name: "محفظة جلد طبيعي (كلاسيك)",
    short: "المحفظة الكلاسيك",
    model: "كلاسيك",
    price: 380,
    color: "أسمر",
    page: "wallet.html",
    desc: "محفظة كلاسيك من الجلد الطبيعي، 5 جيوب: أربعة للكروت وفتحة شفافة للـ ID، وجيب للأوراق النقدية. حجمها مناسب للجيب، والجلد بيكسب لون أحلى مع الاستخدام.",
    features: [
      "جيب للأوراق النقدية",
      "5 جيوب: 4 للكروت + فتحة شفافة للـ ID",
      "جلد طبيعي وخياطة على الأطراف",
      "حجمها مناسب للجيب"
    ],
    spec: [
      ["نوع الجلد", "جلد طبيعي"],
      ["الخياطة", "خياطة ظاهرة على الأطراف"],
      ["الإغلاق", "بدون إغلاق — فتح بسيط"]
    ],
    sizeNote: "حجمها مناسب للجيب",
    dims: "الطول 11 سم، العرض 8 سم، السمك 2 سم",
    dimsEn: "11 cm long, 8 cm wide, 2 cm thick",
    nameEn: "Classic natural-leather wallet",
    shortEn: "Classic wallet",
    colorEn: "brown (أسمر)",
    descEn: "A classic wallet in natural leather, 5 slots: four for cards plus a clear ID window, and a note pocket. Pocket-sized, and the leather takes on a nicer colour with use.",
    featuresEn: ["Note pocket","5 slots: 4 for cards + a clear ID window","Natural leather with visible edge stitching","Pocket-sized"],
    specEn: [["Leather","Natural leather"],["Stitching","Visible edge stitching"],["Closure","No closure — a simple fold"]],
    sizeNoteEn: "pocket-sized"
  };

  var P_CARD = {
    id: "card",
    name: "حاملة كروت جلد طبيعي",
    short: "حاملة الكروت",
    model: "كارد هولدر",
    price: 220,
    color: "أسمر",
    page: "card-holder.html",
    desc: "حاملة كروت من الجلد الطبيعي بـ 6 جيوب (3 على كل ناحية) وجيب أوسط للفلوس والأوراق. رفيعة وبتدخل في جيب البنطلون، والخياطة على الأطراف بتخليها تفضل ماسكة شكلها.",
    features: [
      "6 جيوب للكروت (3 على كل ناحية)",
      "جيب أوسط للفلوس والأوراق",
      "جلد طبيعي وخياطة على الأطراف",
      "رفيعة وبتدخل في جيب البنطلون"
    ],
    spec: [
      ["نوع الجلد", "جلد طبيعي"],
      ["الخياطة", "خياطة ظاهرة على الأطراف"],
      ["الإغلاق", "بدون إغلاق — فتح مباشر"]
    ],
    sizeNote: "رفيعة وبتدخل في جيب البنطلون",
    dims: "الطول 10 سم، العرض 8 سم، السمك 0.5 سم",
    dimsEn: "10 cm long, 8 cm wide, 0.5 cm thick",
    nameEn: "Natural-leather card holder",
    shortEn: "Card holder",
    colorEn: "brown (أسمر)",
    descEn: "A natural-leather card holder with 6 slots (3 on each side) and a middle pocket for cash and papers. Slim, slips into a trouser pocket, and the edge stitching keeps its shape.",
    featuresEn: ["6 card slots (3 on each side)","Middle pocket for cash and papers","Natural leather with visible edge stitching","Slim, slips into a trouser pocket"],
    specEn: [["Leather","Natural leather"],["Stitching","Visible edge stitching"],["Closure","No closure — opens directly"]],
    sizeNoteEn: "slim, slips into a trouser pocket"
  };

  var PRODUCTS = [P_WALLET, P_CARD];
  var byId = { wallet: P_WALLET, card: P_CARD };

  function money(n) { return String(n) + " ج.م"; }
  function withShipping(p) { return p.price + SHOP.shipping; }

  /* ========================================================================
   *  ⬇️⬇️  رابط خدمة "اسأل صاحب البراند" — السطر الوحيد اللي بيتغير  ⬇️⬇️
   *  حط هنا رابط الخدمة لما تبقى جاهزة، مثال:
   *  "https://altofan-ask.example.workers.dev/ask"
   *  لو سايبه فاضي (""): المساعد بيقول للزبون إن الخدمة لسه مش متوصلة،
   *  ومش بيوعد برد. مفيش أي مفتاح سري هنا — الرابط بس.
   * ===================================================================== */
  var ASK_OWNER_ENDPOINT = "https://altofan-assistant.altofanbrand.workers.dev/ask";
  /* ===================================================================== */

  var ASK_TIMEOUT_MS = 15000;        /* POST timeout - keep as is */
  var ASK_ANSWER_ENDPOINT = "https://altofan-assistant.altofanbrand.workers.dev/answer";
  var CHAT_ENDPOINT = "https://altofan-assistant.altofanbrand.workers.dev/chat";
  var ASK_POLL_EVERY_MS = 2500;      /* how often we ask for the owner's answer */
  var ASK_POLL_FOR_MS = 600000;      /* how long we keep waiting while the page is open (10 minutes) */
  var PENDING_KEY = "ta_pending_asks";   /* أسئلة مستنية رد صاحب البراند، بتفضل محفوظة حتى لو الصفحة اتقفلت */
  var PENDING_TTL_MS = 172800000;        /* 48 ساعة */
  /* الأسعار اتأكدت من صاحب البراند (المحفظة 380، الحاملة 220) — نفس اللي في الصفحات */
  var PRICES_CONFIRMED = true;

  /* شخصية الموقع: تفاحة */
  var MASCOT = '<svg viewBox="4 2 56 58" aria-hidden="true"> <defs> <radialGradient id="taApBody" cx="38%" cy="30%" r="74%"> <stop offset="0" stop-color="#f8dc6c"/><stop offset="1" stop-color="#d9981a"/> </radialGradient> </defs> <circle cx="32" cy="36" r="30" fill="#c9a45c" opacity=".15"/> <path d="M32 17 C 40 10, 52 12, 55 22 C 58 32, 56 46, 48 53 C 42 58, 36 59, 32 59 C 28 59, 22 58, 16 53 C 8 46, 6 32, 9 22 C 12 12, 24 10, 32 17 Z" fill="url(#taApBody)" stroke="#a9740f" stroke-width="1.6"/> <path d="M31.6 17.5 C 31.2 12.5, 32 7.5, 34.2 4.2" fill="none" stroke="#7a5230" stroke-width="3.6" stroke-linecap="round"/> <ellipse cx="24" cy="35" rx="4.8" ry="5.6" fill="#1a1208"/> <ellipse cx="40" cy="35" rx="4.8" ry="5.6" fill="#1a1208"/> <circle cx="25.8" cy="32.4" r="1.9" fill="#fff"/> <circle cx="41.8" cy="32.4" r="1.9" fill="#fff"/> <path d="M23.5 43.5 q8.5 9 17 0" fill="none" stroke="#1a1208" stroke-width="3.4" stroke-linecap="round"/> <ellipse cx="16" cy="42" rx="3.8" ry="2.4" fill="#e8a06a" opacity=".7"/> <ellipse cx="48" cy="42" rx="3.8" ry="2.4" fill="#e8a06a" opacity=".7"/> </svg>';

  /* هل آخر سؤال وصل فعلاً للخدمة؟ (لو لأ، بنقول للزبون إننا مش عارفين نوصّله) */
  var lastAskDelivered = false;

  /* ====== المساعد الذكي: الوركر بينادي الموديل، والمفتاح مش هنا ====== */
  function chatHistory() {
    var out = [];
    for (var i = 0; i < history.length; i++) {
      var m = history[i];
      if (!m || !m.t) continue;
      out.push({ role: m.r === "u" ? "user" : "assistant", content: String(m.t).slice(0, 600) });
    }
    return out.slice(-8);
  }

  /* بيرجع {answer} أو {pending, wait} أو null لو الخدمة مش متاحة */
  function smartAnswer(question) {
    var url = String(CHAT_ENDPOINT || "").trim();
    if (!url) return Promise.resolve(null);
    var ctrl = (typeof AbortController !== "undefined") ? new AbortController() : null;
    var timer = ctrl ? setTimeout(function () { try { ctrl.abort(); } catch (e) { } }, 12000) : null;
    return fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        messages: chatHistory(),
        page: location.pathname,
        product: currentPageProduct || ""
      }),
      signal: ctrl ? ctrl.signal : undefined
    }).then(function (res) {
      if (timer) { clearTimeout(timer); timer = null; }
      if (!res.ok) throw new Error("HTTP " + res.status);
      return res.json();
    }).then(function (d) {
      var a = d && (typeof d.answer === "string" ? d.answer : "");
      a = a ? a.trim() : "";
      if (a) {
        /* رد إنساني ومعاه تحويل لصاحب البراند: لازم نتتبع السؤال عشان رده يوصل للزبون */
        if (d && d.handoff && d.id) pendingAdd(d.id, question);
        return { answer: a };
      }
      if (d && d.limited) return { limited: true };
      if (d && d.handoff && d.id) {
        pendingAdd(d.id, question);
        return { pending: true, wait: function () { return waitForAnswer(d.id); } };
      }
      return null;
    }).catch(function () {
      if (timer) { clearTimeout(timer); timer = null; }
      return null;
    });
  }

  /* ====== أسئلة مستنية رد صاحب البراند (بتفضل بعد قفل الصفحة) ====== */
  function pendingList() {
    try {
      var arr = JSON.parse(localStorage.getItem(PENDING_KEY) || "[]");
      if (!Array.isArray(arr)) return [];
      var cut = Date.now() - PENDING_TTL_MS;
      return arr.filter(function (p) { return p && p.id && (p.at || 0) > cut; });
    } catch (e) { return []; }
  }

  function pendingSave(list) {
    try { localStorage.setItem(PENDING_KEY, JSON.stringify((list || []).slice(-8))); } catch (e) { }
  }

  function pendingAdd(id, question) {
    if (!id) return;
    var list = pendingList().filter(function (p) { return p.id !== id; });
    list.push({ id: String(id), q: String(question || ""), at: Date.now() });
    pendingSave(list);
  }

  function pendingDrop(id) {
    pendingSave(pendingList().filter(function (p) { return p.id !== id; }));
  }

  /* بيرجع نص الرد لو موجود، أو null */
  function fetchOwnerAnswer(id) {
    return fetch(ASK_ANSWER_ENDPOINT + "?id=" + encodeURIComponent(id), { cache: "no-store" })
      .then(function (r) { return r.json(); })
      .then(function (d) {
        var a = d && (typeof d.answer === "string" ? d.answer : (d.answer && d.answer.text));
        a = typeof a === "string" ? a.trim() : "";
        return a || null;
      })
      .catch(function () { return null; });
  }

  /* السؤال اللي المساعد مش عارفه: بيتبعت لصاحب البراند ويرجع نص الرد أو null */
  function askOwner(question) {
    return new Promise(function (resolve) {
      lastAskDelivered = false;
      var url = String(ASK_OWNER_ENDPOINT || "").trim();
      if (!url) { resolve(null); return; }
      var payload = JSON.stringify({
        question: String(question || ""),
        page: location.pathname,
        product: currentPageProduct || "",
        at: new Date().toISOString()
      });

      function postQuestion() {
        var ctrl = (typeof AbortController !== "undefined") ? new AbortController() : null;
        var timer = ctrl ? setTimeout(function () { try { ctrl.abort(); } catch (e) { } }, ASK_TIMEOUT_MS) : null;
        return fetch(url, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: payload,
          signal: ctrl ? ctrl.signal : undefined
        }).then(function (res) {
          if (timer) { clearTimeout(timer); timer = null; }
          if (!res.ok) throw new Error("HTTP " + res.status);
          return res.json();
        });
      }

      /* بنسأل الخدمة كل شوية لحد ما صاحب البراند يرد (أو الوقت يخلص) */
      function waitForAnswer(id) {
        var deadline = Date.now() + ASK_POLL_FOR_MS;
        return new Promise(function (done) {
          (function tick() {
            if (Date.now() > deadline) { done(null); return; }
            setTimeout(function () {
              fetchOwnerAnswer(id).then(function (a) {
                if (a) { pendingDrop(id); done(a); } else { tick(); }
              });
            }, ASK_POLL_EVERY_MS);
          })();
        });
      }

      postQuestion().then(function (data) {
        lastAskDelivered = true;
        var a = data && (typeof data.answer === "string" ? data.answer : (data.answer && data.answer.text));
        a = typeof a === "string" ? a.trim() : "";
        /* إجابة جاهزة (محفوظة من قبل): بنرد بيها على طول من غير أي كلام اعتذار */
        if (a) { resolve({ answer: a }); return; }
        /* سؤال جديد: بنقول للزبون إنه وصل، وبنستنى رد صاحب البراند في الخلفية */
        if (data && data.id) {
          pendingAdd(data.id, question);
          resolve({ pending: true, wait: function () { return waitForAnswer(data.id); } });
          return;
        }
        resolve({ failed: true });
      }).catch(function () { resolve({ failed: true }); });
    });
  }

  /* ===================== 2) فهم السؤال ===================== */

  var AR_DIGITS = {
    "٠": "0", "١": "1", "٢": "2", "٣": "3", "٤": "4",
    "٥": "5", "٦": "6", "٧": "7", "٨": "8", "٩": "9",
    "۰": "0", "۱": "1", "۲": "2", "۳": "3", "۴": "4",
    "۵": "5", "۶": "6", "۷": "7", "۸": "8", "۹": "9"
  };

  function norm(s) {
    return String(s == null ? "" : s)
      .toLowerCase()
      .replace(/[٠-٩۰-۹]/g, function (d) { return AR_DIGITS[d] || d; })
      .replace(/[\u064B-\u0652\u0670\u0640\u06D6-\u06ED]/g, "")
      .replace(/[أإآٱ]/g, "ا")
      .replace(/ى/g, "ي")
      .replace(/ئ/g, "ي")
      .replace(/ؤ/g, "و")
      .replace(/ة/g, "ه")
      .replace(/[^\w\u0600-\u06FF]+/g, " ")
      .replace(/\s+/g, " ")
      .trim();
  }

  function words(list) { return list.map(norm); }

  /* هل النص فيه أي كلمة من القائمة؟ (على مستوى الكلمة، مع تحمّل السوابق واللواحق) */
  function has(text, list) {
    var toks = text.split(" ");
    for (var i = 0; i < list.length; i++) {
      var w = list[i];
      if (!w) continue;
      if (w.indexOf(" ") !== -1) {
        if (text.indexOf(w) !== -1) return true;
        continue;
      }
      for (var j = 0; j < toks.length; j++) {
        var t = toks[j];
        if (!t) continue;
        if (t === w) return true;
        if (w.length >= 3 && t.indexOf(w) !== -1) return true;
      }
    }
    return false;
  }

  /* كلمات تأكيد/مجاملة بحتة (تمام، ماشي، أوك…) — دي مش أسئلة ومش لازم تتسأل لصاحب البراند */
  var ACK_WORDS = words(["تمام", "تمم", "ماشي", "اوك", "اوكي", "اوكيه", "اوكا", "طيب", "حاضر", "خلاص", "اكيد", "كده", "ok", "okay", "okey", "sure", "fine", "good", "nice", "cool", "great", "perfect", "yes", "yep", "no", "لا", "لأ", "لاء", "مهتم", "شكرا", "تسلم"]);

  /* علامات السؤال: لو موجودة، الرسالة مش مجاملة وبتكمل للمسار العادي */
  var QUESTION_WORDS = words(["كام", "بكام", "بكم", "ايه", "فين", "امتي", "امتى", "ازاي", "ازاى", "ليه", "هل", "مين", "بتوصل", "بتوصلوا", "موجود", "موجودين", "متوفر", "متاح", "price", "cost", "how", "what", "where", "when", "why", "which", "who", "size", "shipping", "delivery", "available"]);

  var ackIdx = 0;

  function looksLikeQuestion(t) {
    if (/[?؟]/.test(String(t))) return true;
    return has(t, QUESTION_WORDS);
  }

  /* كلمات زيادة بتتقال مع التأكيد ومش بتغيّر المعنى */
  var ACK_FILLER = words(["يا", "فندم", "افندم", "استاذ", "باشا", "بيه", "حضرتك", "كده", "جدا", "خالص", "اوي", "اوى", "بس", "طب", "بقي", "بقى"]);

  function wordIn(w, list) {
    for (var i = 0; i < list.length; i++) {
      var x = list[i];
      if (!x) continue;
      if (w === x) return true;
      if (x.indexOf(" ") === -1 && x.length >= 3 && w.indexOf(x) !== -1) return true;
    }
    return false;
  }

  /* تمام / ماشي / أوك / طيب / خلاص… رسالة قصيرة كلها مجاملة مفيهاش سؤال ولا كلام عن المنتج */
  function isJustAck(t) {
    if (!t) return false;
    var toks = t.split(" ");
    if (toks.length > 4) return false;
    if (looksLikeQuestion(t)) return false;
    var hit = false;
    for (var i = 0; i < toks.length; i++) {
      var w = toks[i];
      if (!w) continue;
      if (wordIn(w, ACK_WORDS)) { hit = true; continue; }
      if (wordIn(w, ACK_FILLER)) continue;
      return false;
    }
    return hit;
  }

  function ackLine(lang) {
    var ar = [
      "تمام 👌 تحت أمرك. لو حابب تعرف حاجة عن المحافظ أو حاملة الكروت، اسألني.",
      "ماشي 🙌 أنا هنا لو حابب تسأل عن الأسعار أو الشحن أو المقاسات.",
      "أوكي 👌 قولّي بس لو تحب أعرفك أكتر عن المحفظة أو حاملة الكروت."
    ];
    var en = [
      "Sure 👌 I'm right here if you want anything about the wallets or card holders.",
      "Got it 🙌 Ask me anything about prices, shipping or sizes.",
      "Okay 👌 Tell me if you'd like to know more about the wallet or the card holder."
    ];
    var arr = lang === "en" ? en : ar;
    var out = arr[ackIdx % arr.length];
    ackIdx++;
    return out;
  }

  var K = {
    price: words(["سعر", "سعرها", "سعره", "الاسعار", "اسعار", "بكام", "بكم", "كام", "تمن", "ثمن", "price", "اجمالي", "الاجمالي", "تكلفة", "التكلفة"]),
    material: words(["جلد", "الجلد", "طبيعي", "الطبيعي", "خام", "الخام", "نوع", "صناعة", "اصلي", "leather", "خامة", "خامتها"]),
    color: words(["لون", "اللون", "لونها", "الوان", "الوانها", "درجة", "درجات", "اسمر", "اسود", "بني"]),
    pockets: words(["جيب", "جيوب", "الجيوب", "جيوبها", "بطايق", "كروت", "الكروت", "id", "فلوس", "اوراق", "نقود", "شفافة"]),
    size: words(["مقاس", "المقاس", "مقاسات", "المقاسات", "حجم", "الحجم", "حجمها", "ابعاد", "سم", "سنتيمتر", "كبير", "صغير", "رفيع", "رفيعة", "تخين", "cm"]),
    shipping: words(["شحن", "الشحن", "توصيل", "التوصيل", "شحنها", "بيوصل", "بتوصلوا", "توصلوا", "بتشحنوا", "دليفري", "delivery", "شحنتوا", "توصلكم"]),
    duration: words(["يوم", "ايام", "امتي", "امتى", "مدة", "المدة", "وقت", "متى", "هيوصل", "يوصل", "بتوصل", "تستغرق", "بياخد", "بياخدوا"]),
    payment: words(["دفع", "الدفع", "ادفع", "فيزا", "كاش", "فودافون", "انستاباي", "instapay", "اقساط", "تقسيط", "الاستلام", "استلام", "cod", "payment", "محفظة الكترونية"]),
    warranty: words(["ضمان", "الضمان", "استبدال", "الاستبدال", "ارجاع", "الارجاع", "مرتجع", "تبديل", "عيب", "عاجبني", "ضمانة"]),
    order: words(["اطلب", "طلب", "اوردر", "اشتري", "شراء", "فورم", "الفورم", "order", "احجز", "ابعت", "اشترى"]),
    bulk: words(["خصم", "الخصم", "تخفيض", "تخفضلي", "تخفض", "خفض", "نزل", "نزلي", "جملة", "عرض", "عروض", "باقة", "مجاني", "مجانا", "اتنين", "تلاتة", "discount"]),
    contact: words(["واتساب", "whatsapp", "رقم", "تليفون", "موبايل", "تواصل", "اتواصل", "كلمكم", "اكلمكم", "كلمنا", "اتصل", "تليفونكم"]),
    place: words(["المحل", "فين", "عنوان", "عنوانكم", "فرع", "فروع", "معرض", "مكان", "مكانكم", "مقر"]),
    about: words(["البراند", "براند", "عنكم", "الطوفان", "ماركة", "حكاية", "مين"]),
    stock: words(["موجود", "متوفر", "متاح", "الكمية", "ستوك", "stock", "خلص", "نفد"]),
    catalogue: words(["المنتجات", "منتجات", "عندكم", "موديلات", "انواع", "الوان", "ايه", "بتعملوا"]),
    greet: words(["اهلا", "هاي", "هلا", "سلام", "صباح", "مساء", "ازيك", "ازيكم", "اخبارك", "اخبار حضرتك", "hello", "hi", "hey"]),
    thanks: words(["شكرا", "متشكر", "تسلم", "تسلمي", "thanks", "thank"]),
    help: words(["مساعدة", "ساعدني", "help", "بتعرف", "تعمل"]),
    show: words(["شوفي", "شوف", "شوفلي", "وريني", "ورينيها", "ورينى", "افتحلي", "افتح", "فتحلي",
      "اشوف", "أشوف", "عايز اشوف", "عايز أشوف", "عايزه اشوف", "صفحه", "الصفحة", "صفحتها", "لينك", "رابط",
      "show", "see", "open", "link"]),
    metaAsk: words(["روحت لصاحب البراند ايه", "روحت لصاحب البراند ليه", "انت روحت لصاحب البراند",
      "بعتله ايه", "بعتله ليه", "ليه بعتله", "انت بعتله ايه", "بعت سؤالي فين", "فين سؤالي",
      "انت كلمت مين", "ليه حولتني", "انت عملت ايه", "انت بعت ايه", "بعته ليه"])
  };

  /* كلمات إنجليزي للفهم — نفس النوايا */
  (function () {
    var extra = {
      price: ["price", "prices", "cost", "how much", "total", "egp"],
      material: ["leather", "genuine", "material", "real"],
      color: ["color", "colour", "colors", "colours", "brown", "black"],
      pockets: ["pocket", "pockets", "slots", "slot", "cards", "cash", "notes"],
      size: ["size", "sizes", "dimensions", "cm", "centimetres", "centimeters", "big", "small", "slim", "thin"],
      shipping: ["shipping", "delivery", "deliver", "ship", "courier"],
      duration: ["days", "how long", "when", "arrive", "arrives"],
      payment: ["payment", "pay", "cash on delivery", "cod", "instapay", "installments"],
      warranty: ["warranty", "guarantee", "return", "returns", "exchange", "refund", "defect"],
      order: ["order", "buy", "purchase", "checkout", "form"],
      bulk: ["discount", "wholesale", "bulk", "offer", "offers"],
      contact: ["whatsapp", "phone", "number", "contact", "call"],
      place: ["shop", "store", "address", "location", "where", "branch"],
      about: ["brand", "about", "who"],
      stock: ["stock", "available", "availability"],
      catalogue: ["products", "catalogue", "catalog", "models", "types"],
      greet: ["hello", "hi", "hey", "good morning", "good evening"],
      thanks: ["thanks", "thank you", "cheers"],
      help: ["help", "what can you do"]
    };
    Object.keys(extra).forEach(function (k) {
      if (K[k]) K[k] = K[k].concat(words(extra[k]));
    });
  })();

  function detectLang(raw) {
    var t = String(raw || "");
    if (/[\u0600-\u06FF]/.test(t)) return "ar";
    if (/[A-Za-z]/.test(t)) return "en";
    return "";
  }

  function detectProducts(text, ctx) {
    var wantWallet = has(text, words(["محفظة", "محافظ", "المحفظة", "wallet", "كلاسيك", "classic"]));
    var wantCard = has(text, words(["حاملة", "كروت", "كارد", "holder", "بطايق", "الكروت"]));
    if (wantWallet && !wantCard) return [P_WALLET];
    if (wantCard && !wantWallet) return [P_CARD];
    if (wantWallet && wantCard) return PRODUCTS.slice();
    return ctx ? [byId[ctx]] : PRODUCTS.slice();
  }

  function quantities(text) {
    var m = text.match(/\b(\d{1,3})\b/g);
    if (!m) return 0;
    for (var i = 0; i < m.length; i++) {
      var n = parseInt(m[i], 10);
      if (n > 0 && n <= 50) return n;
    }
    return 0;
  }

  /* كلمة سعر صريحة؟ (عشان "الكروت بتاخد كام كارت" تروح للجيوب مش للسعر) */
  var PRICE_WORDS = words(["بكام", "بكم", "سعر", "سعرها", "سعره", "الاسعار", "اسعار", "تمن", "ثمن", "اجمالي", "الاجمالي", "تكلفة", "التكلفة", "price"]);
  function priceWord(text) { return has(text, PRICE_WORDS); }

  /* ===================== 3) الردود ===================== */

  /* نصوص الواجهة ومسار "مش عندي" في اللغتين */
  var T = {
    ar: {
      title: "مساعد الطوفان",
      sub: "الردود من خلال بيانات الموقع",
      ph: "اكتب سؤالك…",
      send: "إرسال",
      close: "إغلاق المساعد",
      open: "مساعد الطوفان",
      toggle: "EN",
      toggleLabel: "التبديل للإنجليزي",
      greetChip: "السلام عليكم",
      welcome: "أهلًا بيك في الطوفان 👋 أنا مساعدك هنا، هساعدك تختار الأنسب ليك. عشان أرشحلك على طول: بتحب الحاجات الكلاسيك ولا الترندي؟",
      askPending: "هبعته لصاحب البراند. وارد ياخد شوية لأنه مش دايمًا متاح، وأول ما يرد هتلاقي رده هنا في الشات. وفي الوقت ده أنا موجود لو حبيت تسأل عن أي حاجة تانية.",
      askDown: "مش عارف أوصل لصاحب البراند دلوقتي. جرّب تسألني تاني بعد شوية.",
      busy: "بعتلي أسئلة كتير في وقت قصير 🙏 خد نفسك شوية وجرب تاني بعد دقايق.",
      askOff: "خدمة الأسئلة لصاحب البراند لسه مش متوصلة، فمش هأقدر أوصل سؤالك دلوقتي.",
      err: "حصلت مشكلة صغيرة عندي. جرب تسأل بطريقة تانية.",
      caption: "خلينا أساعدك",
      waMsg: "عايز أعرف أسعار المحافظ وحاملة الكروت",
      waLabel: "واتساب الطوفان",
      captionClose: "إخفاء الرسالة"
    },
    en: {
      title: "Altofan Assistant",
      sub: "Answers from the site's own data",
      ph: "Type your question…",
      send: "Send",
      close: "Close assistant",
      open: "Altofan Assistant",
      toggle: "عربي",
      toggleLabel: "Switch to Arabic",
      greetChip: "Hello",
      welcome: "Welcome to Altofan 👋 I'll help you pick the right one. So I can point you straight at it: do you lean classic or trendy?",
      askPending: "I'm passing it to the brand owner. It may take a little while, since he isn't always online. The moment he replies, you'll see it here. And in the meantime I'm still happy to help with anything else.",
      askDown: "I can't reach the brand owner right now. Try me again in a bit.",
      busy: "You have asked a lot in a short time. Take a breather and try me again in a few minutes.",
      askOff: "The question service to the brand owner isn't connected yet, so I can't pass your question on right now.",
      err: "Something went wrong on my side. Try rephrasing your question.",
      caption: "Need a hand?",
      waMsg: "I'd like to know the prices of the wallets and card holders",
      waLabel: "Altofan on WhatsApp",
      captionClose: "Dismiss"
    }
  };

  function pick(lang, ar, en) { return lang === "en" ? en : ar; }
  function moneyIn(lang, n) { return lang === "en" ? (n + " EGP") : (n + " ج.م"); }
  function pName(p, lang) { return lang === "en" ? p.nameEn : p.name; }
  function pShort(p, lang) { return lang === "en" ? p.shortEn : p.short; }
  function pDesc(p, lang) { return lang === "en" ? p.descEn : p.desc; }
  function pFeatures(p, lang) { return lang === "en" ? p.featuresEn : p.features; }
  function pSpec(p, lang) { return lang === "en" ? p.specEn : p.spec; }
  function pSize(p, lang) { return lang === "en" ? p.sizeNoteEn : p.sizeNote; }
  function pDims(p, lang) { return lang === "en" ? p.dimsEn : p.dims; }
  function pColor(p, lang) { return lang === "en" ? p.colorEn : p.color; }
  function shipCost(lang) { return moneyIn(lang, SHOP.shipping); }
  function withShip(p, lang) { return moneyIn(lang, p.price + SHOP.shipping); }

  function orderActions(products, lang) {
    var acts = [];
    for (var i = 0; i < products.length && i < 2; i++) {
      acts.push({
        label: pick(lang, "أطلب " + products[i].short, "Order the " + products[i].shortEn.toLowerCase()),
        act: "chatOrder",
        product: products[i]
      });
    }
    return acts;
  }

  function productActions(products, lang) {
    var acts = [];
    for (var i = 0; i < products.length && i < 2; i++) {
      var p = products[i];
      if (!isCurrentPage(p)) acts.push({ label: pick(lang, "شوف " + p.short, "See the " + p.shortEn.toLowerCase()), href: p.page });
    }
    return acts;
  }

  function chipsFor(pageProduct, lang) {
    if (lang === "en") {
      return pageProduct
        ? ["Prices?", "Is it real leather?", "Shipping cost?", "Sizes?", "Warranty & exchange?", "Order for me"]
        : ["Prices?", "Is it real leather?", "Shipping cost?", "What's the difference?", "Order for me"];
    }
    return pageProduct
      ? ["الأسعار كام؟", "الجلد طبيعي؟", "الشحن بكام؟", "المقاسات إيه؟", "الضمان والاستبدال؟", "أطلبها لي"]
      : ["الأسعار كام؟", "الجلد طبيعي؟", "الشحن بكام؟", "إيه الفرق بينهم؟", "أطلبها لي"];
  }

  function answer(raw, pageProduct, lang) {
    var text = norm(raw);
    var products = detectProducts(text, pageProduct);
    var qty = quantities(text);
    var L = lang === "en" ? "en" : "ar";

    var fShip = has(text, K.shipping);
    var fDur = has(text, K.duration);

    /* --- تحية --- */
    if (has(text, K.greet) && !fShip && !has(text, K.price) && text.split(" ").length <= 4) {
      return {
        text: pick(L,
          "أهلًا بيك. قولّي عايز تعرف إيه عن المحافظ، أو تحب أطلبها لك على طول؟",
          "Hi there. What would you like to know about the wallets — or shall I get your order started?"),
        chips: chipsFor(pageProduct, L),
        local: true
      };
    }

    /* --- سؤال عن اللي حصل: «انت روحت لصاحب البراند إيه» --- */
    if (has(text, K.metaAsk)) {
      return {
        text: pick(L,
          "سؤالك اللي قبله مكنتش أعرف أجاوبه من بيانات الموقع، فبعتّه لصاحب البراند نفسه عشان يرد عليك بالظبط. لو تحب أساعدك في حاجة تانية أنا موجود.",
          "I couldn't answer your last question from the site's information, so I passed it to the brand owner to answer properly. I'm still here if I can help with anything else."),
        chips: chipsFor(pageProduct, L),
        local: true
      };
    }

    /* --- الجيوب: الأرقام من صفحة المنتج نفسها --- */
    if (has(text, K.pockets)) {
      var pg = pageProduct === "card" ? P_CARD : (pageProduct === "wallet" ? P_WALLET : (products.length === 1 ? products[0] : null));
      var line = "";
      if (pg === P_CARD) {
        line = pick(L,
          "حاملة الكروت فيها 6 جيوب للكروت (3 على كل ناحية) وجيب أوسط للفلوس والأوراق.",
          "The card holder has 6 card pockets (3 on each side) plus a middle pocket for cash and papers.");
      } else if (pg === P_WALLET) {
        line = pick(L,
          "المحفظة فيها 5 جيوب: 4 للكروت وفتحة شفافة للـ ID، وكمان جيب للأوراق النقدية.",
          "The wallet has 5 pockets: 4 for cards, a clear ID window, and a pocket for notes.");
      } else {
        line = pick(L,
          "المحفظة فيها 5 جيوب: 4 للكروت وفتحة شفافة للـ ID وجيب للأوراق النقدية. وحاملة الكروت فيها 6 جيوب للكروت (3 على كل ناحية) وجيب أوسط للفلوس.",
          "The wallet has 5 pockets: 4 for cards, a clear ID window and a pocket for notes. The card holder has 6 card pockets (3 per side) plus a middle pocket for cash.");
      }
      return { text: line, chips: chipsFor(pageProduct, L), local: true };
    }

    /* --- إجابة على سؤال الذوق: ترشيح واحد بسبب، على طول --- */
    var taste = tasteAnswer(text);
    if (taste) {
      var tp2 = taste;
      var why = tasteWhy(text, tp2, L);
      return {
        text: pick(L,
          "يبقى " + tp2.short + " أنسبلك، " + why + " تحب أطلبها لك ولا أفتحلك صفحتها؟",
          "Then the " + tp2.shortEn.toLowerCase() + " suits you best, " + why + " Shall I order it for you, or open its page?"),
        actions: [{ label: pick(L, "اطلبها لي", "Order it for me"), act: "chatOrder", product: tp2.id }]
          .concat([{ label: pick(L, "افتح الصفحة", "Open the page"), href: tp2.page }]),
        chips: chipsFor(pageProduct, L),
        local: true
      };
    }

    /* --- «شوفي الكرته» / «وريني المحفظة»: عرض منتج، مش سؤال لصاحب البراند --- */
    if (has(text, K.show) && !has(text, K.price) && !fShip) {
      var tp = orderPickProduct(text);
      if (tp) {
        return {
          text: pick(L,
            "أكيد، دي " + tp.short + ": " + tp.sizeNote + "، مقاسها " + tp.dims + ". الصفحة فيها الصور والتفاصيل كاملة.",
            "Sure — this is the " + tp.shortEn.toLowerCase() + ": " + tp.sizeNoteEn + ", " + tp.dimsEn + ". The page has the photos and the full details."),
          actions: [{ label: pick(L, "افتح صفحة " + tp.short, "Open the " + tp.shortEn.toLowerCase()), href: tp.page }],
          chips: chipsFor(pageProduct, L),
          local: true
        };
      }
      return {
        text: pick(L,
          "أكيد، تحب تشوف أنهي واحد: المحفظة الكلاسيك ولا حاملة الكروت؟",
          "Sure — which one would you like to see: the classic wallet or the card holder?"),
        actions: productActions(PRODUCTS, L),
        chips: chipsFor(pageProduct, L),
        local: true
      };
    }

    /* --- شكر --- */
    if (has(text, K.thanks) && text.split(" ").length <= 4) {
      return {
        text: pick(L, "العفو. أنا هنا لو عايز أي حاجة تانية.", "Any time. I'm right here if you need anything else."),
        chips: chipsFor(pageProduct, L),
        local: true
      };
    }

    /* --- الدفع --- */
    if (has(text, K.payment) && !fShip) {
      return {
        text: pick(L,
          "الدفع عند الاستلام: بتدفع كاش للمندوب لما الطلب يوصل، والشحن 40 جنيه بيتحسب مرة واحدة على الطلب.",
          "Cash on delivery: you pay the courier when the order arrives, and the 40 EGP shipping is charged once per order."),
        ask: true, chips: []
      };
    }

    /* --- الضمان والاستبدال --- */
    if (has(text, K.warranty)) {
      var wLine = pick(L,
        "في ضمان " + SHOP.warrantyMonths + " شهور على المحفظة وحاملة الكروت، والاستبدال خلال " + SHOP.exchangeDays + " أيام من الاستلام. ",
        "There's a " + SHOP.warrantyMonths + "-month warranty on both products, and exchange within " + SHOP.exchangeDays + " days of receiving it. ");
      var wAskCover = has(text, words(["بيغطي", "بتغطي", "يغطي", "تغطي", "بيشمل", "المطالبة", "مطالبة", "اعمل ايه", "أعمل إيه", "هعمل ايه", "كيف", "ازاي", "إزاي", "claim", "covers", "covered"]));
      if (wAskCover) {
        return {
          text: wLine + pick(L,
            "تفاصيل اللي بيغطيه الضمان وإجراءات المطالبة صاحب البراند هو اللي بيحددها، فهبعتله سؤالك وأرد عليك أول ما يقول.",
            "What the warranty covers and how a claim works is the brand owner's call, so I'll ask him and get back to you."),
          ask: true, owner: true, chips: []
        };
      }
      return {
        text: wLine + pick(L,
          "لو حصلت أي مشكلة كلمنا على الرقم اللي في آخر الصفحة.",
          "If anything's wrong, call the number at the bottom of the page."),
        chips: pick(L, ["إزاي أطلب؟", "الشحن بكام؟"], ["How do I order?", "Shipping cost?"])
      };
    }

    /* --- الشحن: المدة --- */
    if (fShip && fDur) {
      return {
        text: pick(L,
          "التوصيل " + shipCost(L) + " لأي مكان في مصر، وبياخد من يومين لأربعة أيام عمل.",
          "Delivery is " + shipCost(L) + " anywhere in Egypt, and it takes two to four working days."),
        ask: true, chips: []
      };
    }

    /* --- الشحن: السعر --- */
    if (fShip) {
      var lines = [];
      for (var i = 0; i < products.length; i++) {
        var p = products[i];
        lines.push(pick(L, "• ", "• ") + pShort(p, L) + ": " + moneyIn(L, p.price) + " + " + shipCost(L) + " " + pick(L, "توصيل", "delivery") + " = " + withShip(p, L));
      }
      return {
        pricey: true,
        text: pick(L,
          "التوصيل " + shipCost(L) + " لأي مكان، وبيتحسب مرة واحدة على الطلب.\n",
          "Delivery is " + shipCost(L) + " anywhere, charged once per order.\n") + lines.join("\n"),
        actions: orderActions(products, L),
        chips: pick(L, ["إزاي أطلب؟", "الضمان والاستبدال؟"], ["How do I order?", "Warranty & exchange?"])
      };
    }

    /* --- المقاسات --- */
    if (has(text, K.size)) {
      var parts = [];
      for (var j = 0; j < products.length; j++) parts.push(pShort(products[j], L) + " — " + pDims(products[j], L));
      return {
        text: pick(L,
          "المقاسات: " + parts.join("، و") + ".",
          "Sizes: " + parts.join("; ") + "."),
        ask: true, chips: []
      };
    }

    /* --- اللون --- */
    if (has(text, K.color)) {
      var colors = {};
      for (var c = 0; c < products.length; c++) colors[pColor(products[c], L)] = 1;
      var ct = products.length === 1
        ? pick(L, "اللون المتاح في " + pShort(products[0], L) + ": " + pColor(products[0], L) + ".",
          "Available colour on the " + pShort(products[0], L).toLowerCase() + ": " + pColor(products[0], L) + ".")
        : pick(L, "اللون المتاح في المنتجين: " + Object.keys(colors).join(" و") + ".",
          "Available colour on both: " + Object.keys(colors).join(", ") + ".");
      ct += pick(L, " مفيش ألوان تانية مكتوبة على الموقع.", " No other colours are listed on the site.");
      return {
        text: ct,
        actions: orderActions(products, L),
        chips: pick(L, ["الأسعار كام؟", "الجلد طبيعي؟"], ["Prices?", "Is it real leather?"])
      };
    }

    /* --- الجيوب والتفاصيل --- */
    if (has(text, K.pockets) && !priceWord(text)) {
      var pl = [];
      for (var k = 0; k < products.length; k++) {
        var pr = products[k];
        pl.push(pShort(pr, L) + " (" + moneyIn(L, pr.price) + "):\n- " + pFeatures(pr, L).join("\n- "));
      }
      return {
        text: pl.join("\n\n"),
        actions: productActions(products, L),
        chips: pick(L, ["الأسعار كام؟", "إزاي أطلب؟"], ["Prices?", "How do I order?"])
      };
    }

    /* --- الجلد والخامة --- */
    if (has(text, K.material)) {
      var mt = pick(L,
        "أيوه، المنتج من الجلد الطبيعي. الخياطة ظاهرة على الأطراف، والإغلاق بدون إغلاق — فتح بسيط في المحفظة وفتح مباشر في حاملة الكروت.",
        "Yes, it's natural leather. Visible stitching on the edges, and no closure — a simple fold on the wallet, a direct opening on the card holder.");
      if (products.length === 1) {
        mt = pick(L,
          "أيوه، " + pShort(products[0], L) + " من الجلد الطبيعي، والخياطة ظاهرة على الأطراف. الإغلاق: " + pSpec(products[0], L)[2][1] + ".",
          "Yes, the " + pShort(products[0], L).toLowerCase() + " is natural leather with visible edge stitching. Closure: " + pSpec(products[0], L)[2][1].replace("No closure — ", "") + ".");
      }
      return {
        text: mt,
        actions: productActions(products, L),
        chips: pick(L, ["الأسعار كام؟", "المقاسات إيه؟"], ["Prices?", "Sizes?"])
      };
    }

    /* --- خصم / كمية --- */
    var askSpecialPrice = has(text, words(["خفضلي", "تخفضلي", "خفضهالي", "نزلي", "نزل السعر", "نزلهالي", "اعملي سعر", "اعمل لي سعر", "سعر خاص", "سعر أحسن", "سعر احسن", "أرخص", "ارخص", "حاسبني", "على ذوقك", "خاصملي"]));
    if (askSpecialPrice) {
      return {
        text: pick(L,
          "السعر الخاص مش من حقي أنا، فهبعت سؤالك لصاحب البراند وأرد عليك أول ما يقول. ",
          "A special price isn't mine to give, so I'll ask the brand owner and get back to you as soon as he answers. "),
        ask: true, owner: true, chips: []
      };
    }
    var askDiscount = has(text, words(["خصم", "الخصم", "خصومات", "تخفيض", "تخفيضات", "عرض", "عروض", "باقة", "مجاني", "مجانا", "اوفر", "discount", "offer", "offers", "wholesale", "bulk"]));
    if (askDiscount) {
      var nt = pick(L,
        "مفيش عروض أو خصومات حاليًا، والأسعار زي ما هي على الموقع، والشحن 40 جنيه لكل الطلب. ",
        "There are no current offers or discounts. Prices are as shown on the site, and shipping is 40 EGP per order. ");
      if (products.length === 1) {
        nt += pick(L,
          pShort(products[0], L) + " بـ " + moneyIn(L, products[0].price) + ". ",
          pShort(products[0], L) + " is " + moneyIn(L, products[0].price) + ". ");
      }
      if (qty > 1 && products.length === 1) {
        nt += pick(L,
          "لو طلبت " + qty + ": " + qty + " × " + moneyIn(L, products[0].price) + " = " + moneyIn(L, qty * products[0].price) + "، + " + shipCost(L) + " توصيل = " + moneyIn(L, qty * products[0].price + SHOP.shipping) + ".",
          "For " + qty + ": " + qty + " × " + moneyIn(L, products[0].price) + " = " + moneyIn(L, qty * products[0].price) + ", + " + shipCost(L) + " delivery = " + moneyIn(L, qty * products[0].price + SHOP.shipping) + ".");
      }
      return {
        text: nt,
        chips: pick(L, ["السعر كام؟", "الشحن بكام؟"], ["How much?", "How much is shipping?"])
      };
    }

    /* --- الطلب: بنبدأ الطلب في الشات --- */
    if (has(text, K.order)) {
      return startOrderFlow(L);
    }

    /* --- السعر --- */
    if (has(text, K.price) || qty) {
      var pt;
      if (products.length === 2) {
        pt = pick(L,
          "الأسعار: " + pShort(P_WALLET, L) + " " + moneyIn(L, P_WALLET.price) + "، و" + pShort(P_CARD, L) + " " + moneyIn(L, P_CARD.price) + ". والتوصيل " + shipCost(L) + " لأي مكان.",
          "Prices: " + pShort(P_WALLET, L) + " " + moneyIn(L, P_WALLET.price) + ", " + pShort(P_CARD, L) + " " + moneyIn(L, P_CARD.price) + ". Delivery is " + shipCost(L) + " anywhere.");
      } else {
        var one = products[0];
        pt = pick(L,
          pShort(one, L) + " بـ " + moneyIn(L, one.price) + "، والتوصيل " + shipCost(L) + " لأي مكان — يعني الإجمالي " + withShip(one, L) + ".",
          "The " + pShort(one, L).toLowerCase() + " is " + moneyIn(L, one.price) + ", delivery " + shipCost(L) + " anywhere — so " + withShip(one, L) + " in total.");
        if (qty > 1) {
          pt += pick(L,
            "\nلو " + qty + " قطع: " + qty + " × " + moneyIn(L, one.price) + " = " + moneyIn(L, qty * one.price) + "، + " + shipCost(L) + " توصيل = " + moneyIn(L, qty * one.price + SHOP.shipping) + ".",
            "\nFor " + qty + ": " + qty + " × " + moneyIn(L, one.price) + " = " + moneyIn(L, qty * one.price) + ", + " + shipCost(L) + " delivery = " + moneyIn(L, qty * one.price + SHOP.shipping) + ".");
        }
      }
      return {
        text: pt,
        pricey: true,
        actions: orderActions(products, L),
        chips: pick(L, ["إزاي أطلب؟", "الشحن بكام؟"], ["How do I order?", "Shipping cost?"])
      };
    }

    /* --- المتاح --- */
    if (has(text, K.stock)) {
      return {
        text: pick(L, "الكمية المتاحة مش مكتوبة على الموقع.", "Stock levels aren't shown on the site."),
        ask: true, chips: []
      };
    }

    /* --- المكان / المحل --- */
    if (has(text, K.place)) {
      return {
        text: pick(L,
          "عنوان المحل أو مكان الاستلام مش مكتوب على الموقع، فمش هألفه.",
          "The shop address or pickup point isn't on the site, so I won't guess it."),
        ask: true, chips: []
      };
    }

    /* --- البراند --- */
    if (has(text, K.about)) {
      return {
        text: pick(L,
          SHOP.brand + " — محافظ وحاملة كروت من الجلد الطبيعي. " + SHOP.tagline + ". عندنا موديلين دلوقتي: " + pShort(P_WALLET, L) + " بـ " + moneyIn(L, P_WALLET.price) + "، و" + pShort(P_CARD, L) + " بـ " + moneyIn(L, P_CARD.price) + ".",
          "Altofan — wallets and card holders in natural leather. «Elegance in your pocket, with an Egyptian soul.» Two models right now: " + pShort(P_WALLET, L) + " at " + moneyIn(L, P_WALLET.price) + ", " + pShort(P_CARD, L) + " at " + moneyIn(L, P_CARD.price) + "."),
        actions: productActions(PRODUCTS, L),
        chips: pick(L, ["الأسعار كام؟", "الجلد طبيعي؟"], ["Prices?", "Is it real leather?"])
      };
    }

    /* --- كل المنتجات --- */
    if (has(text, K.catalogue) && !has(text, K.price)) {
      return {
        text: pick(L,
          "عندنا دلوقتي حاجتين:\n1) " + pName(P_WALLET, L) + " — " + moneyIn(L, P_WALLET.price) + ". " + pDesc(P_WALLET, L) + "\n\n2) " + pName(P_CARD, L) + " — " + moneyIn(L, P_CARD.price) + ". " + pDesc(P_CARD, L),
          "Two things right now:\n1) " + pName(P_WALLET, L) + " — " + moneyIn(L, P_WALLET.price) + ". " + pDesc(P_WALLET, L) + "\n\n2) " + pName(P_CARD, L) + " — " + moneyIn(L, P_CARD.price) + ". " + pDesc(P_CARD, L)),
        actions: productActions(PRODUCTS, L).concat([orderActions(PRODUCTS, L)[0]]),
        chips: pick(L, ["الشحن بكام؟", "إزاي أطلب؟"], ["Shipping cost?", "How do I order?"])
      };
    }

    /* --- مساعدة --- */
    if (has(text, K.help)) {
      return {
        text: pick(L,
          "أقدر أساعدك في: الأسعار، الجلد والخياطة، الجيوب، المقاسات، الشحن، الضمان والاستبدال، وإزاي تطلب. اسألني بأي صيغة.",
          "I can help with prices, leather and stitching, pockets, sizes, shipping, warranty and exchange, and how to order. Ask in any wording."),
        chips: chipsFor(pageProduct, L)
      };
    }

    /* --- التواصل --- */
    if (has(text, K.contact)) {
      return {
        text: pick(L,
          "التواصل مع صاحب البراند على واتساب — الرقم مكتوب في آخر الصفحة. أو سيب طلبك في الفورم وهنكلمك.",
          "Reach the brand owner on WhatsApp — the number is at the bottom of the page. Or leave your order in the form and we'll call you."),
        actions: orderActions(products, L),
        chips: pick(L, ["الأسعار كام؟", "إزاي أطلب؟"], ["Prices?", "How do I order?"])
      };
    }

    /* --- كلام مجاملة: «تمام»، «ماشي»، «أوك»، «طيب»… مش سؤال --- */
    if (isJustAck(text)) {
      return {
        text: ackLine(L),
        chips: chipsFor(pageProduct, L),
        local: true
      };
    }

    /* --- مفيش إجابة في بيانات الموقع: نسأل صاحب البراند --- */
    return {
      text: pick(L,
        "السؤال ده محتاج صاحب البراند يرد عليه بنفسه، فهبعتهوله دلوقتي وأرد عليك أول ما يقول. ولو تحب أنا معاك في الأسعار والمقاسات والشحن والضمان.",
        "That one needs the brand owner himself, so I'll pass it to him and come back to you as soon as he answers. Meanwhile I'm right here for prices, sizes, shipping and the warranty."),
      ask: true,
      chips: []
    };
  }

  /* ===================== 3ب) الطلب في الشات ===================== */

  /* نفس مشروع Supabase ونفس الجدول اللي الفورم بيستخدمه.
     الـ key ده هو نفسه الـ publishable/anon key اللي موجود في الصفحة أصلاً
     (مصمم إنه يبان؛ الحماية من Row Level Security). */
  var ORDER_API = {
    url: "https://mbqwnwosbppzqbhbxucl.supabase.co/rest/v1/orders",
    key: "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im1icXdud29zYnBwenFiaGJ4dWNsIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTgxNTEwMDksImV4cCI6MjExMzcyNzAwOX0.WJbL2MmMoLwELNSQYw78VBVkZC6TsXlmuzZjstCOL_8",
    notify: "https://altofan-assistant.altofanbrand.workers.dev/order"
  };

  var ORDER = { active: false, step: "", data: null, fixing: false };

  var ORDER_TXT = {
    ar: {
      start: "تمام، خليني أظبطهالك. تحب المحفظة الكلاسيك ولا حاملة الكروت؟",
      pick: "تحب أنهي واحد: المحفظة الكلاسيك ولا حاملة الكروت؟",
      qty: "كام واحدة؟",
      name: "اسمك إيه؟",
      phone: "رقم الموبايل؟ (مصري: 010 أو 011 أو 012 أو 015 و11 رقم)",
      phoneBad: "الرقم مش مظبوط. لازم موبايل مصري: يبدأ بـ 010 أو 011 أو 012 أو 015 ويكون 11 رقم.",
      gov: "المحافظة / المنطقة؟",
      address: "العنوان بالتفصيل: الشارع ورقم العمارة.",
      addressAgain: "تمام، سجلت المحافظة. ناقص العنوان بالتفصيل: الشارع ورقم العمارة عشان الطلب يوصلك.",
      govFirst: "العنوان مش هيكفي لوحده، محتاج المحافظة الأول: حضرتك من أنهي محافظة؟",
      summary: "خليني أتأكد معاك:",
      askConfirm: "أبعتهالك؟",
      yes: "أيوه، ابعت الطلب",
      no: "لأ، بلاش",
      needYesNo: "قولّي «أيوه» أبعته، أو «لأ» نعدّل حاجة قبل ما يتبعت.",
      fixAsk: "تمام، تحب تعدّل إيه؟ الاسم، ولا الرقم، ولا المحافظة، ولا العنوان، ولا الكمية؟",
      fixNo: "قولّي تعديل إيه: الاسم، الرقم، المحافظة، العنوان، أو الكمية.",
      switched: "ماشي، غيرتها. كام واحدة؟",
      oneAtATime: "الطلب الواحد بيبقى منتج واحد. تحب نبدأ بأنهي واحد؟ والتاني نعمله في طلب بعده على طول.",
      cancelled: "ماشي، مفيش حاجة اتبعتت. أنا موجود لو غيرت رأيك.",
      sending: "ببعته…",
      ok: function (id) { return "تم، طلبك اتسجل. رقم الطلب #" + id + ". هنكلمك على " + ORDER.data.phone + " نأكد التوصيل."; },
      okNoId: "تم، طلبك اتسجل. هنكلمك على " + (ORDER.data && ORDER.data.phone ? ORDER.data.phone : "رقمك") + " نأكد التوصيل.",
      notifyFail: function (id) { return "طلبك اتسجل" + (id ? " برقم #" + id : "") + "، بس تنبيه المحل مأوصلش. متبعتش الطلب تاني — أحنا هنراجعه ونكلمك."; },
      failed: "السيرفر رفض الطلب، فمفيش حاجة اتسجلت. تحب نجرّب تاني؟",
      ambiguous: "مش متأكد إن الطلب وصل. متبعتش تاني — هنراجع ونكلمك على رقمك.",
      item: "المنتج",
      qtyL: "الكمية",
      total: "الإجمالي",
      nameL: "الاسم",
      phoneL: "الموبايل",
      govL: "المحافظة / المنطقة",
      addressL: "العنوان",
      formChip: "لأ، هعمله بنفسي"
    },
    en: {
      start: "Lovely, let me sort that for you. The classic wallet or the card holder?",
      pick: "Which one: the classic wallet or the card holder?",
      qty: "How many?",
      name: "What's your name?",
      phone: "Your mobile number? (Egyptian mobile: 010, 011, 012 or 015 and 11 digits)",
      phoneBad: "That number doesn't look right. It has to be an Egyptian mobile: 010, 011, 012 or 015, 11 digits in total.",
      gov: "Which governorate / area?",
      address: "The full address: street and building number.",
      addressAgain: "Got the governorate. Now the full address: street and building number, so it reaches you.",
      govFirst: "I need the governorate first: which governorate are you in?",
      summary: "Let me check it with you:",
      askConfirm: "Shall I send it?",
      yes: "Yes, send it",
      no: "No, never mind",
      needYesNo: "Say “yes” and I'll send it, or “no” to change something first.",
      fixAsk: "Sure, what would you like to change: name, phone, governorate, address or quantity?",
      fixNo: "Tell me what to change: name, phone, governorate, address or quantity.",
      switched: "Switched. How many?",
      oneAtATime: "One product per order. Which shall we start with? We can do the other straight after.",
      cancelled: "No problem, nothing was sent. I'm here if you change your mind.",
      sending: "Sending it…",
      ok: function (id) { return "Done, your order is placed. Order number #" + id + ". We'll call you on " + ORDER.data.phone + " to confirm delivery."; },
      okNoId: "Done, your order is placed. We'll call you to confirm delivery.",
      notifyFail: function (id) { return "Your order is saved" + (id ? " (#" + id + ")" : "") + ", but the shop's alert didn't go through. Don't send it again — we'll check it and call you."; },
      failed: "The server turned the order down, so nothing was saved. Shall we try again?",
      ambiguous: "I'm not sure the order got through. Don't send it again — we'll check and call you.",
      item: "Item",
      qtyL: "Quantity",
      total: "Total",
      nameL: "Name",
      phoneL: "Phone",
      govL: "Governorate / area",
      addressL: "Address",
      formChip: "No, I'll do it myself"
    }
  };

  function ot(lang, key) { return ORDER_TXT[lang === "en" ? "en" : "ar"][key]; }

  function orderReset() { ORDER.active = false; ORDER.step = ""; ORDER.data = null; ORDER.fixing = false; }

  /* كل الطرق اللي الزبون بيسمي بيها المنتجين — الكرته والكارت وحاملة الكروت كلهم واحد */
  var CARD_ALIASES = ["كارت", "كارد", "كرت", "كرته", "كارته", "الكارت", "الكارد", "الكرت", "الكرته", "الكارته",
    "كروت", "الكروت", "كارتون", "حاملة", "حامله", "الحاملة", "الحامله", "هولدر", "holder", "card", "cards",
    "بطايق", "البطايق", "بطاقات", "حاملة الكروت", "حاملة كروت", "كارت هولدر", "كارد هولدر"];
  var WALLET_ALIASES = ["محفظة", "محفظه", "المحفظة", "المحفظه", "محافظ", "المحافظ", "wallet", "بورتفوي",
    "بورتفويه", "بورتفوليو", "كلاسيك", "classic", "بوك", "بورتفاي"];

  /* ذوق الزبون من إجابته على سؤال الافتتاح: كلاسيك/ترندي/كروت بس/كروت وفلوس */
  var TASTE_CARD = ["ترندي", "ترند", "مودرن", "خفيف", "خفيفه", "رفيع", "رفيعه", "كروت بس", "كروت فقط",
    "بشيل كروت", "مش بشيل فلوس", "بسيط", "بسيطه", "جيب", "trendy", "light", "slim"];
  var TASTE_WALLET = ["كلاسيك", "كلاسيكي", "انيق", "انيقه", "فلوس", "كروت وفلوس", "كروت و فلوس",
    "شنطه", "فورمال", "رسمي", "classic", "elegant"];

  /* سؤال واقعي صريح (جيوب، مقاس، سعر، خامة، ضمان، شحن، لون): بيقطع أي مسار كلامي */
  var QWORDS = ["كام", "بكام", "ايه", "فين", "ليه", "ازاي", "هل", "مقاس", "سعر", "عدد", "قد ايه", "؟", "?"];
  function factQ(text) {
    var t = norm(text);
    var asks = has(t, words(QWORDS));
    var fact = has(t, K.pockets) || has(t, K.size) || has(t, K.price) || has(t, K.material) ||
      has(t, K.warranty) || has(t, K.shipping) || has(t, K.color);
    return !!(asks && fact);
  }

  function tasteAnswer(text) {
    var t = norm(text);
    if (factQ(text)) return null;
    if (t.split(" ").length > 6) return null;
    var card = has(t, words(TASTE_CARD));
    var wallet = has(t, words(TASTE_WALLET));
    if (card && !wallet) return P_CARD;
    if (wallet && !card) return P_WALLET;
    return null;
  }

  function tasteWhy(text, p, L) {
    var t = norm(text);
    if (p === P_CARD) {
      return pick(L,
        "لأنك بتحب حاجة خفيفة وبتشيل كروت بس، وهي رفيعة وبتدخل في الجيب.",
        "because you like something light for cards only, and it slips into a pocket.");
    }
    return pick(L,
      "لأنك بتحب الكلاسيك وبتشيل كروت وفلوس مع بعض، وهي بتشيل الاتنين في حتة واحدة.",
      "because you like classic and carry cards plus cash, and it holds both together.");
  }

  function orderPickProduct(text) {
    var t = norm(text);
    /* الكروت الأول: «حاملة الكروت» فيها كلمة كروت ومش محفظة */
    if (has(t, words(CARD_ALIASES))) return P_CARD;
    if (has(t, words(WALLET_ALIASES))) return P_WALLET;
    return null;
  }

  /* أرقام بالكلام: المفاتيح بتتطبع بالـ norm عشان «واحدة» تبقى «واحده» وتتطابق */
  var QTY_MAP = (function () {
    var m = {};
    [["واحد", 1], ["واحدة", 1], ["واحده", 1], ["حبة", 1], ["حبه", 1], ["حته", 1], ["قطعة", 1], ["قطعه", 1],
     ["اتنين", 2], ["اثنين", 2], ["تنين", 2], ["اتنتين", 2], ["حبتين", 2],
     ["تلاتة", 3], ["تلاته", 3], ["ثلاثة", 3], ["ثلاثه", 3], ["تلات", 3],
     ["اربعة", 4], ["اربعه", 4], ["أربعة", 4],
     ["خمسة", 5], ["خمسه", 5], ["ستة", 6], ["سته", 6], ["سبعة", 7], ["سبعه", 7],
     ["تمانية", 8], ["تمانيه", 8], ["تسعة", 9], ["تسعه", 9], ["عشرة", 10], ["عشره", 10],
     ["one", 1], ["two", 2], ["three", 3], ["four", 4], ["five", 5]
    ].forEach(function (pair) { m[norm(pair[0])] = pair[1]; });
    return m;
  })();

  function orderQty(text) {
    var t = norm(text);
    var q = quantities(t);
    if (q) return q;
    var toks = t.split(" ");
    for (var i = 0; i < toks.length; i++) if (QTY_MAP[toks[i]]) return QTY_MAP[toks[i]];
    return 0;
  }

  function orderPhone(raw) {
    /* أرقام عربي/فارسي وبينها مسافات أو شرطات: بنحوّلها ASCII الأول */
    var s = String(raw || "")
      .replace(/[٠-٩۰-۹]/g, function (d) { return AR_DIGITS[d] || d; })
      .replace(/[^\d+]/g, "");
    if (s.indexOf("+20") === 0) s = "0" + s.slice(3);
    else if (s.indexOf("0020") === 0) s = "0" + s.slice(4);
    else if (s.length === 12 && s.indexOf("20") === 0) s = "0" + s.slice(2);
    /* ناس بتكتب الرقم من غير الصفر: 1012345678 */
    else if (s.length === 10 && /^1[0125][0-9]{8}$/.test(s)) s = "0" + s;
    return s;
  }

  function orderYes(text) {
    var t = norm(text);
    if (has(t, words(["ايوه", "ايوة", "نعم", "تمام", "تمم", "اكد", "اكد الطلب", "اكده", "خلاص", "ماشي", "يلا",
      "اه", "اها", "اكيد", "اوك", "اوكي", "ابعت", "ابعتها", "ابعتيه", "yes", "yep", "yeah", "ok", "okay",
      "confirm", "sure", "place", "done", "submit"]))) return true;
    /* أخطاء كتابة شائعة: تمم / تمااام / تممم، وأكد / أككد */
    if (/(^| )ت+م+ا*م*( |$)/.test(t)) return true;
    if (/(^| )ا+ك+د+( |$)/.test(t)) return true;
    return false;
  }

  function orderNo(text) {
    var t = norm(text);
    if (has(t, words(["لا", "لأ", "لاء", "الغاء", "بلاش", "no", "cancel", "stop", "form", "فورم"]))) return true;
    if (/(^| )مش( |$)/.test(t) && !/(^| )مش( |$).*(فاهم|مشكله)/.test(t)) return true;
    return false;
  }

  /* حقول الطلب اللي الزبون يقدر يعدّلها */
  /* محافظات مصر — بنستخدمها عشان نعرف إن الزبون أدّى محافظة مش عنوان، ونفهم كتابتها بأي شكل */
  var GOV_MAP = [
    ["القاهرة", ["القاهرة", "القاهره", "كايرو", "cairo", "القاهرة الجديدة", "القاهره الجديده"]],
    ["الجيزة", ["الجيزة", "الجيزه", "جيزه", "6 اكتوبر", "الشيخ زايد", "حدايق الاهرام"]],
    ["الإسكندرية", ["الاسكندرية", "الاسكندريه", "اسكندرية", "اسكندريه", "اسكندريه", "alex"]],
    ["الدقهلية", ["الدقهلية", "الدقهليه", "المنصورة", "المنصوره"]],
    ["الشرقية", ["الشرقية", "الشرقيه", "الزقازيق", "بلبيس"]],
    ["القليوبية", ["القليوبية", "القليوبيه", "بنها", "شبرا الخيمة", "شبرا الخيمه"]],
    ["المنوفية", ["المنوفية", "المنوفيه", "شبين الكوم", "منوف"]],
    ["الغربية", ["الغربية", "الغربيه", "طنطا", "المحلة", "المحله"]],
    ["كفر الشيخ", ["كفر الشيخ", "كفرالشيخ", "دسوق"]],
    ["البحيرة", ["البحيرة", "البحيره", "دمنهور", "كفر الدوار"]],
    ["دمياط", ["دمياط", "راس البر"]],
    ["بورسعيد", ["بورسعيد", "بور سعيد"]],
    ["الإسماعيلية", ["الاسماعيلية", "الاسماعيليه", "اسماعيلية", "الاسماعليه"]],
    ["السويس", ["السويس"]],
    ["شمال سيناء", ["شمال سيناء", "شمال سينا", "العريش"]],
    ["جنوب سيناء", ["جنوب سيناء", "جنوب سينا", "شرم الشيخ", "دهب"]],
    ["الفيوم", ["الفيوم", "فيوم"]],
    ["بني سويف", ["بني سويف", "بنى سويف", "بني سويف"]],
    ["المنيا", ["المنيا", "ملوي"]],
    ["أسيوط", ["اسيوط", "أسيوط", "اسوان"]],
    ["سوهاج", ["سوهاج", "جرجا"]],
    ["قنا", ["قنا"]],
    ["الأقصر", ["الاقصر", "الأقصر", "الاقصر"]],
    ["أسوان", ["اسوان", "أسوان"]],
    ["البحر الأحمر", ["البحر الاحمر", "البحر الأحمر", "الغردقة", "الغردقه"]],
    ["الوادي الجديد", ["الوادي الجديد", "الوادى الجديد", "الخارجة"]],
    ["مطروح", ["مطروح", "مرسى مطروح", "مرسي مطروح", "سيوة"]]
  ];
  var GOV_ALIASES = (function () {
    var out = [];
    GOV_MAP.forEach(function (pair) {
      pair[1].forEach(function (a) { out.push([norm(a), pair[0]]); });
    });
    return out;
  })();

  function lev(a, b) {
    if (a === b) return 0;
    var m = a.length, n = b.length;
    if (!m || !n) return m || n;
    var prev = [], cur = [], i, j;
    for (j = 0; j <= n; j++) prev[j] = j;
    for (i = 1; i <= m; i++) {
      cur[0] = i;
      for (j = 1; j <= n; j++) {
        cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      }
      prev = cur.slice();
    }
    return prev[n];
  }

  /* بيرجع {gov, rest} لو النص فيه محافظة، وإلا null */
  function matchGovernorate(txt) {
    var t = norm(txt);
    if (!t) return null;
    for (var i = 0; i < GOV_ALIASES.length; i++) {
      var alias = GOV_ALIASES[i][0], gov = GOV_ALIASES[i][1];
      var at = (" " + t + " ").indexOf(" " + alias + " ");
      if (at !== -1) {
        var rest = (" " + t + " ").replace(" " + alias + " ", " ");
        return { gov: gov, rest: rest.replace(/\s+/g, " ").trim() };
      }
    }
    /* كتابة غلط: بنقارن كلمة بكلمة مع أقرب محافظة */
    var toks = t.split(" ");
    for (var k = 0; k < toks.length; k++) {
      var w = toks[k];
      if (w.length < 5) continue;
      for (var j = 0; j < GOV_ALIASES.length; j++) {
        var al = GOV_ALIASES[j][0];
        if (al.indexOf(" ") !== -1 || Math.abs(al.length - w.length) > 2) continue;
        if (lev(w, al) <= 1) {
          var rest2 = toks.slice(0, k).concat(toks.slice(k + 1)).join(" ");
          return { gov: GOV_ALIASES[j][1], rest: rest2 };
        }
      }
    }
    return null;
  }

  function isGovernorateOnly(txt) {
    var raw = String(txt || "").trim();
    if (!raw || raw.split(" ").length > 3) return false;
    if (/\d/.test(raw)) return false;
    var m = matchGovernorate(raw);
    return !!(m && !m.rest);
  }

  /* كل الحقول المطلوبة موجودة وصحيحة؟ بيرجع اسم أول حقل ناقص أو "" */
  function orderMissing() {
    var d = ORDER.data || {};
    if (!d.product) return "product";
    if (!d.qty) return "qty";
    if (!d.name || d.name.length < 2) return "name";
    if (!/^01[0125][0-9]{8}$/.test(d.phone || "")) return "phone";
    if (!d.gov || d.gov.length < 2) return "gov";
    if (!d.address || d.address.length < 6) return "address";
    return "";
  }

  /* الموديل بيدّعي إن الطلب اتسجل أو بيجمع بيانات توصيل بنفسه؟ ده مش من حقه */
  var CLAIM_RE = /(طلبك|طلب حضرتك|هيوصلك|هيوصل لك|هيوصلک|اتسجل|تم التسجيل|تم الطلب|هنكلمك على|شكرا لطلبك|شكرًا لطلبك|منورنا)/;
  var COLLECT_RE = /(اسمك|الاسم بالكامل|اسم حضرتك|رقم الموبايل|رقمك|رقم حضرتك|العنوان بالتفصيل|عنوانك|عنوان حضرتك|المحافظة|محافظتك)/;
  function orderClaim(txt) {
    var a = String(txt || "");
    if (CLAIM_RE.test(a)) return true;
    /* بيسأل على بيانات توصيل = بيبدأ طلب من دماغه، والمسار الحقيقي هو اللي يعمل كده */
    if (COLLECT_RE.test(a) && /(ابعتلي|قولّي|اديني|اكتبلي|عايز|محتاج|يلا|نكمل)/.test(a)) return true;
    return false;
  }

  function orderFixChips(lang) {
    return pick(lang,
      ["الاسم", "الرقم", "المحافظة", "العنوان", "الكمية"],
      ["Name", "Phone", "Governorate", "Address", "Quantity"]);
  }

  function orderProductChips(lang) {
    return [
      pick(lang, P_WALLET.short + " " + moneyIn(lang, P_WALLET.price), pShort(P_WALLET, lang) + " " + moneyIn(lang, P_WALLET.price)),
      pick(lang, P_CARD.short + " " + moneyIn(lang, P_CARD.price), pShort(P_CARD, lang) + " " + moneyIn(lang, P_CARD.price)),
      ot(lang, "formChip")
    ];
  }

  function orderSummary(lang) {
    var d = ORDER.data;
    var sub = d.product.price * d.qty;
    var total = sub + SHOP.shipping;
    var lines = [
      ot(lang, "summary"),
      ot(lang, "item") + ": " + pName(d.product, lang) + " × " + d.qty,
      ot(lang, "total") + ": " + moneyIn(lang, sub) + " + " + moneyIn(lang, SHOP.shipping) + " " + pick(lang, "توصيل", "delivery") + " = " + moneyIn(lang, total),
      ot(lang, "nameL") + ": " + d.name,
      ot(lang, "phoneL") + ": " + d.phone,
      ot(lang, "govL") + ": " + d.gov,
      ot(lang, "addressL") + ": " + d.address,
      "",
      ot(lang, "askConfirm")
    ];
    return lines.join("\n");
  }

  function botSay(text, chips) {
    var b = addBubble("b", text);
    history.push({ r: "b", t: text });
    saveHistory();
    setChips(chips || []);
  }

  function pageProduct() {
    if (currentPageProduct === "card") return P_CARD;
    if (currentPageProduct === "wallet") return P_WALLET;
    return null;
  }

  function beginChatOrder(product) {
    if (!product) product = pageProduct();
    var lang = currentLang;
    ORDER.active = true;
    ORDER.fixing = false;
    ORDER.step = product ? "qty" : "product";
    ORDER.data = { product: product || null, qty: 0, name: "", phone: "", gov: "", address: "" };
    if (product) botSay(ot(lang, "qty"), ["1", "2", "3"]);
    else botSay(ot(lang, "start"), orderProductChips(lang));
  }

  function startOrderFlow(lang) {
    /* على صفحة منتج، المنتج معروف خلاص — مش بنسأل «تحب أنهي واحد» */
    var pp = pageProduct();
    ORDER.active = true;
    ORDER.fixing = false;
    ORDER.step = pp ? "qty" : "product";
    ORDER.data = { product: pp || null, qty: 0, name: "", phone: "", gov: "", address: "" };
    if (pp) return { text: ot(lang, "qty"), chips: ["1", "2", "3"], local: true };
    return { text: ot(lang, "start"), chips: orderProductChips(lang), local: true };
  }

  /* خطوة من خطوات الطلب — بترجع رد للمساعد */
  function orderFlow(text, lang) {
    var t = norm(text);

    /* بنروح للخطوة اللي بعد الحقل؛ ولو الزبون بيعدّل حقل، بنرجع لملخص الطلب على طول */
    function next(field) {
      if (ORDER.fixing) {
        ORDER.fixing = false;
        return confirmNow();
      }
      if (field === "address" && ORDER.data.address && ORDER.data.address.length >= 6) return confirmNow();
      ORDER.step = field;
      return { text: ot(lang, field), chips: field === "qty" ? ["1", "2", "3"] : [] };
    }
    function confirmNow() {
      var missing = orderMissing();
      if (missing) {
        ORDER.step = missing;
        return { text: ot(lang, missing), chips: missing === "qty" ? ["1", "2", "3"] : [] };
      }
      ORDER.step = "confirm";
      return { text: orderSummary(lang), chips: [ot(lang, "yes"), ot(lang, "no")] };
    }

    /* إلغاء الطلب بالكامل — إلا في خطوة التأكيد، لأن «لأ» هناك معناها تعديل */
    if (orderNo(t) && ORDER.step !== "confirm" && ORDER.step !== "fix") {
      orderReset();
      return { text: ot(lang, "cancelled"), actions: orderActions(PRODUCTS, lang), chips: chipsFor(currentPageProduct, lang) };
    }

    if (ORDER.step === "product") {
      if (has(t, words(CARD_ALIASES)) && has(t, words(WALLET_ALIASES))) {
        return { text: ot(lang, "oneAtATime"), chips: orderProductChips(lang) };
      }
      var p = orderPickProduct(text);
      if (!p) p = pageProduct();
      if (!p) return { text: ot(lang, "pick"), chips: orderProductChips(lang) };
      ORDER.data.product = p;
      return next("qty");
    }

    if (ORDER.step === "qty") {
      /* لو غيّر المنتج وهو في الخطوة دي، بنمشي باختياره الجديد */
      var wantCard = has(t, words(CARD_ALIASES));
      var wantWallet = has(t, words(WALLET_ALIASES));
      if (wantCard && wantWallet) return { text: ot(lang, "oneAtATime"), chips: orderProductChips(lang) };
      if (wantCard && ORDER.data.product !== P_CARD) { ORDER.data.product = P_CARD; return { text: ot(lang, "switched"), chips: ["1", "2", "3"] }; }
      if (wantWallet && ORDER.data.product !== P_WALLET) { ORDER.data.product = P_WALLET; return { text: ot(lang, "switched"), chips: ["1", "2", "3"] }; }
      var q = orderQty(text);
      if (!q) return { text: ot(lang, "qty"), chips: ["1", "2", "3"] };
      ORDER.data.qty = q;
      return next("name");
    }

    if (ORDER.step === "name") {
      var nm = String(text || "").trim().replace(/\s+/g, " ");
      if (nm.length < 2) return { text: ot(lang, "name"), chips: [] };
      ORDER.data.name = nm;
      return next("phone");
    }

    if (ORDER.step === "phone") {
      var ph = orderPhone(text);
      if (!/^01[0125][0-9]{8}$/.test(ph)) return { text: ot(lang, "phoneBad"), chips: [] };
      ORDER.data.phone = ph;
      return next("gov");
    }

    if (ORDER.step === "gov") {
      var gv = String(text || "").trim().replace(/\s+/g, " ");
      var gm = matchGovernorate(gv);
      if (gm) {
        ORDER.data.gov = gm.gov;
        /* لو كتب المحافظة والعنوان مع بعض، بنفصلهم */
        if (gm.rest && (gm.rest.split(" ").length >= 2 || /\d/.test(gm.rest))) {
          ORDER.data.address = gm.rest;
          return confirmNow();
        }
        return next("address");
      }
      /* مش محافظة، وشكله عنوان: المحافظة الأول */
      if (/\d/.test(gv) || gv.split(" ").length >= 3) return { text: ot(lang, "govFirst"), chips: [] };
      if (gv.length < 2) return { text: ot(lang, "gov"), chips: [] };
      ORDER.data.gov = gv;
      return next("address");
    }

    if (ORDER.step === "address") {
      var ad = String(text || "").trim().replace(/\s+/g, " ");
      /* محافظة لوحدها مش عنوان: بنسجلها كمحافظة ونطلب العنوان بالتفصيل */
      if (isGovernorateOnly(ad)) {
        if (!ORDER.data.gov) {
          var onlyGov = matchGovernorate(ad);
          ORDER.data.gov = onlyGov ? onlyGov.gov : ad;
        }
        return { text: ot(lang, "addressAgain"), chips: [] };
      }
      /* «الشرقية نابورب»: المحافظة معاها كلمة مش عنوان — نسجل المحافظة ونطلب العنوان */
      var am = matchGovernorate(ad);
      if (am && !ORDER.data.gov) ORDER.data.gov = am.gov;
      if (am && am.rest && am.rest.split(" ").length < 2 && !/\d/.test(am.rest)) {
        return { text: ot(lang, "address"), chips: [] };
      }
      if (ad.length < 6 || ad.split(" ").length < 2) return { text: ot(lang, "address"), chips: [] };
      ORDER.data.address = ad;
      ORDER.step = "confirm";
      return confirmNow();
    }

    /* تأكيد الطلب: أي «أيوه/تمم/تمام/خلاص/اكد» بيبعت الطلب فعلًا، ومش بيرجع للأول أبدًا */
    if (ORDER.step === "confirm") {
      /* النفي الأول: «مش تمام» فيها كلمة تمام، ومينفعش تتبعت طلب غلط */
      if (has(t, words(["غلط", "مش صح", "فيه غلط", "تعديل", "عدل", "مش مظبوط"]))) {
        ORDER.step = "fix";
        return { text: ot(lang, "fixAsk"), chips: orderFixChips(lang) };
      }
      if (orderNo(text)) {
        ORDER.step = "fix";
        return { text: ot(lang, "fixAsk"), chips: orderFixChips(lang) };
      }
      if (orderYes(text)) return { text: ot(lang, "sending"), submit: true, chips: [] };
      return { text: ot(lang, "needYesNo"), chips: [ot(lang, "yes"), ot(lang, "no")] };
    }

    /* تعديل حقل قبل الإرسال */
    if (ORDER.step === "fix") {
      if (has(t, words(["الغاء", "بلاش", "خلاص الغيه", "cancel"]))) {
        orderReset();
        return { text: ot(lang, "cancelled"), actions: orderActions(PRODUCTS, lang), chips: chipsFor(currentPageProduct, lang) };
      }
      if (has(t, words(["اسم", "الاسم", "name"]))) { ORDER.fixing = true; ORDER.step = "name"; return { text: ot(lang, "name"), chips: [] }; }
      if (has(t, words(["رقم", "الرقم", "موبايل", "تليفون", "phone", "number"]))) { ORDER.fixing = true; ORDER.step = "phone"; return { text: ot(lang, "phone"), chips: [] }; }
      if (has(t, words(["محافظه", "المحافظه", "منطقه", "gov", "governorate"]))) { ORDER.fixing = true; ORDER.step = "gov"; return { text: ot(lang, "gov"), chips: [] }; }
      if (has(t, words(["عنوان", "العنوان", "address"]))) { ORDER.fixing = true; ORDER.step = "address"; return { text: ot(lang, "address"), chips: [] }; }
      if (has(t, words(["كميه", "الكميه", "عدد", "qty", "quantity"]))) { ORDER.fixing = true; ORDER.step = "qty"; return { text: ot(lang, "qty"), chips: ["1", "2", "3"] }; }
      return { text: ot(lang, "fixNo"), chips: orderFixChips(lang) };
    }

    orderReset();
    return { text: ot(lang, "cancelled"), chips: chipsFor(currentPageProduct, lang) };
  }

  /* الإرسال: نفس جدول الفورم، مرة واحدة، وبيرجع {ok, id, notifyOk, ambiguous} */
  function submitOrder(lang) {
    var d = ORDER.data;
    var body = {
      name: d.name,
      phone: d.phone,
      governorate: d.gov,
      address: d.address,
      product: d.product.name,
      quantity: d.qty
    };
    var total = d.product.price * d.qty + SHOP.shipping;

    return fetch(ORDER_API.url, {
      method: "POST",
      headers: {
        "apikey": ORDER_API.key,
        "Authorization": "Bearer " + ORDER_API.key,
        "Content-Type": "application/json",
        "Prefer": "return=minimal"
      },
      body: JSON.stringify(body)
    }).then(function (res) {
      if (!res.ok) {
        return res.text().then(function () {
          return { ok: false, ambiguous: false, id: null, notifyOk: false };
        });
      }
      return Promise.resolve(null).then(function () {
        var id = null;
        return fetch(ORDER_API.notify, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            order_id: id,
            name: body.name,
            phone: body.phone,
            governorate: body.governorate,
            address: body.address,
            product: body.product,
            quantity: body.quantity,
            total: total,
            at: new Date().toISOString()
          })
        }).then(function (r) {
          return { ok: true, ambiguous: false, id: id, notifyOk: !!r.ok };
        }, function () {
          return { ok: true, ambiguous: false, id: id, notifyOk: false };
        });
      });
    }).catch(function () {
      /* فشل شبكة: ممكن يكون الطلب وصل فعلاً — مش بنعيد الإرسال */
      return { ok: false, ambiguous: true, id: null, notifyOk: false };
    });
  }

  /* ===================== 4) الواجهة ===================== */

  var currentPageProduct = null;
  function detectPageProduct() {
    var path = (location.pathname || "").toLowerCase();
    if (path.indexOf("card-holder") !== -1) return "card";
    if (path.indexOf("wallet") !== -1) return "wallet";
    return null;
  }
  function isCurrentPage(p) { return detectPageProduct() === p.id; }

  var CSS = [
    ".ta-panel,.ta-panel *{box-sizing:border-box;min-width:0}",
    ".ta-panel *{max-width:100%}",
    ".ta-fab{position:fixed;z-index:60;right:16px;top:var(--ta-fab-top,88px);bottom:auto;",
    "width:48px;height:48px;border-radius:50%;border:1px solid rgba(231,207,157,.45);cursor:pointer;",
    "background:radial-gradient(circle at 50% 42%,#1c1714 0%,#100d0b 78%);color:#1a1208;display:flex;align-items:center;justify-content:center;",
    "box-shadow:0 14px 30px -14px rgba(0,0,0,.9),0 0 0 5px rgba(201,164,92,.09);",
    "transition:transform .18s ease,box-shadow .18s ease;font-family:inherit;padding:0;margin:0}",
    ".ta-fab:hover{transform:translateY(-2px);box-shadow:0 20px 40px -14px rgba(0,0,0,.9),0 0 0 8px rgba(201,164,92,.10)}",
    ".ta-fab:active{transform:translateY(0)}",
    ".ta-fab svg{width:45px;height:45px;display:block}",
    ".ta-fab.ta-unread::after{content:'';position:absolute;top:5px;right:5px;width:13px;height:13px;border-radius:50%;background:#e0b64a;box-shadow:0 0 0 3px rgba(224,182,74,.22)}",
    ".ta-fab .ta-fab-close{display:none;font-size:26px;line-height:1;font-weight:600;margin-top:-2px;color:#e7cf9d}",
    ".ta-fab[aria-expanded='true'] .ta-fab-chat{display:none}",
    ".ta-fab[aria-expanded='true'] .ta-fab-close{display:block}",

    ".ta-panel{position:fixed;z-index:61;right:12px;left:auto;top:var(--ta-cap-top,88px);bottom:auto;box-sizing:border-box;",
    "width:calc(100% - 24px);max-width:378px;min-width:0;overflow-x:hidden;",
    "max-width:min(378px,calc(100% - 24px));",
    "height:min(548px,calc(100vh - var(--ta-cap-top,88px) - 118px));",
    "height:max(220px,min(548px,calc(100dvh - var(--ta-cap-top,88px) - 118px)));",
    "max-height:calc(100% - 24px);",
    "display:flex;flex-direction:column;overflow:hidden;border-radius:18px;",
    "background:linear-gradient(180deg,#171310 0%,#100d0b 100%);border:1px solid rgba(201,164,92,.42);",
    "box-shadow:0 30px 70px -24px rgba(0,0,0,.95),0 0 0 1px rgba(0,0,0,.4);",
    "font-family:inherit;direction:rtl;opacity:0;transform:translateY(10px) scale(.985);pointer-events:none;",
    "transition:opacity .18s ease,transform .18s ease}",
    ".ta-panel.ta-open{opacity:1;transform:none;pointer-events:auto}",

    ".ta-head{display:flex;align-items:center;gap:10px;padding:12px 14px;border-bottom:1px solid rgba(201,164,92,.22);",
    "background:linear-gradient(180deg,rgba(201,164,92,.12),rgba(201,164,92,.02));flex:none}",
    ".ta-head-txt{display:flex;flex-direction:column;gap:2px;min-width:0;flex:1}",
    ".ta-head-txt strong{font-size:.95rem;font-weight:800;color:#e7cf9d}",
    ".ta-head-txt span{font-size:.68rem;color:#a99a83;line-height:1.3}",
    ".ta-toggle{flex:none;height:30px;padding:0 11px;border-radius:9px;border:1px solid rgba(201,164,92,.45);",
    "background:rgba(201,164,92,.08);color:#e7cf9d;font-size:.72rem;font-weight:800;cursor:pointer;font-family:inherit;line-height:1}",
    ".ta-toggle:hover{background:rgba(201,164,92,.18)}",
    ".ta-close{flex:none;width:32px;height:32px;border-radius:10px;border:1px solid rgba(201,164,92,.3);",
    "background:transparent;color:#e7cf9d;font-size:20px;line-height:1;cursor:pointer;display:flex;align-items:center;justify-content:center;padding:0}",
    ".ta-close:hover{background:rgba(201,164,92,.12)}",
    ".ta-avatar{flex:none;width:28px;height:28px;display:block}",
    ".ta-avatar svg{width:28px;height:28px;display:block}",

    ".ta-caption{position:fixed;z-index:59;right:16px;top:var(--ta-cap-top,88px);bottom:auto;white-space:pre-line;box-sizing:border-box;",
    "max-width:min(246px,calc(100% - 32px));display:flex;align-items:center;gap:8px;padding:9px 10px 9px 12px;border-radius:14px;",
    "background:linear-gradient(180deg,#f2dca4,#cfa859);border:1px solid rgba(20,16,12,.35);color:#14100c;font-family:inherit;",
    "font-size:.92rem;font-weight:800;line-height:1.4;letter-spacing:0;",
    "box-shadow:0 18px 36px -18px rgba(0,0,0,.95),0 0 0 3px rgba(201,164,92,.14);opacity:0;transform:translateY(6px);pointer-events:none;",
    "transition:opacity .22s ease,transform .22s ease}",
    ".ta-caption.ta-caption-on{opacity:1;transform:none;pointer-events:auto}",
    ".ta-caption:after{content:'';position:absolute;right:20px;bottom:-6px;width:11px;height:11px;background:#cfa859;",
    "border-bottom:1px solid rgba(20,16,12,.35);border-right:1px solid rgba(20,16,12,.35);transform:rotate(45deg)}",
    ".ta-caption-txt{cursor:pointer}",
    ".ta-caption-x{flex:none;width:20px;height:20px;border-radius:6px;border:0;background:rgba(20,16,12,.12);color:#14100c;",
    "font-size:14px;font-weight:800;line-height:1;cursor:pointer;padding:0;font-family:inherit}",
    ".ta-caption-x:hover{background:rgba(20,16,12,.22)}",

    ".ta-wa{position:fixed;z-index:60;left:16px;bottom:calc(18px + env(safe-area-inset-bottom));",
    "width:44px;height:44px;border-radius:50%;display:flex;align-items:center;justify-content:center;",
    "background:#25d366;border:1px solid rgba(255,255,255,.22);color:#fff;text-decoration:none;",
    "box-shadow:0 12px 26px -12px rgba(0,0,0,.85);transition:transform .18s ease,box-shadow .18s ease}",
    ".ta-wa:hover{transform:translateY(-2px)}",
    ".ta-wa svg{width:24px;height:24px;display:block}",
    "body.ta-has-bar .ta-wa{bottom:calc(92px + env(safe-area-inset-bottom))}",

    ".ta-msgs{flex:1 1 auto;min-height:0;overflow-y:auto;overflow-x:hidden;min-width:0;max-width:100%;padding:14px 12px 6px;display:flex;flex-direction:column;gap:10px;",
    "-webkit-overflow-scrolling:touch;scrollbar-width:thin}",
    ".ta-msgs::-webkit-scrollbar{width:6px}",
    ".ta-msgs::-webkit-scrollbar-thumb{background:rgba(201,164,92,.3);border-radius:6px}",
    ".ta-msg{max-width:88%;min-width:0;box-sizing:border-box;font-size:.86rem;line-height:1.65;padding:10px 12px;border-radius:14px;white-space:pre-line;",
    "word-break:break-word;overflow-wrap:anywhere;hyphens:auto}",
    ".ta-msg-b{align-self:flex-start;background:#1f1a15;border:1px solid rgba(201,164,92,.22);color:#f4eee3;border-start-start-radius:5px}",
    ".ta-msg-u{align-self:flex-end;background:linear-gradient(180deg,#e2c485,#c39c52);color:#1a1208;border:1px solid transparent;border-start-end-radius:5px;font-weight:600}",
    ".ta-msg a{color:#e7cf9d;text-decoration:underline}",
    ".ta-typing{display:flex;gap:4px;align-items:center;padding:12px 14px}",
    ".ta-typing i{width:6px;height:6px;border-radius:50%;background:#c9a45c;opacity:.45;animation:ta-bounce 1s infinite}",
    ".ta-typing i:nth-child(2){animation-delay:.15s}",
    ".ta-typing i:nth-child(3){animation-delay:.3s}",
    "@keyframes ta-bounce{0%,60%,100%{transform:translateY(0);opacity:.35}30%{transform:translateY(-4px);opacity:.95}}",

    ".ta-actions{display:flex;flex-wrap:wrap;gap:6px;margin-top:8px}",
    ".ta-act{display:inline-block;font-size:.76rem;font-weight:700;padding:7px 11px;border-radius:10px;cursor:pointer;",
    "border:1px solid rgba(201,164,92,.45);background:rgba(201,164,92,.10);color:#e7cf9d;text-decoration:none;font-family:inherit}",
    ".ta-act:hover{background:rgba(201,164,92,.2)}",

    ".ta-chips{flex:none;display:flex;flex-wrap:wrap;gap:6px;padding:8px 12px;border-top:1px solid rgba(201,164,92,.14);",
    "overflow:hidden;align-content:flex-start;min-width:0;max-width:100%;box-sizing:border-box}",
    ".ta-chip{flex:0 1 auto;min-width:0;max-width:100%;font-size:.74rem;padding:6px 11px;border-radius:999px;cursor:pointer;",
    "white-space:normal;overflow-wrap:anywhere;text-align:center;box-sizing:border-box;",
    "border:1px solid rgba(201,164,92,.32);background:transparent;color:#c9b28a;font-family:inherit}",
    ".ta-chip:hover{background:rgba(201,164,92,.12);color:#e7cf9d}",
    ".ta-chips-x{flex:none;width:24px;height:24px;border-radius:50%;border:1px solid rgba(201,164,92,.4);background:transparent;",
    "color:#c9b28a;font-size:15px;line-height:1;cursor:pointer;padding:0;display:flex;align-items:center;justify-content:center;font-family:inherit}",
    ".ta-chips-x:hover{background:rgba(201,164,92,.16);color:#e7cf9d}",
    ".ta-chips-show{flex:none;display:none;padding:6px 12px;border-top:1px solid rgba(201,164,92,.14);justify-content:flex-start}",
    ".ta-chips-show button{font-size:.7rem;padding:4px 10px;border-radius:999px;border:1px solid rgba(201,164,92,.3);",
    "background:transparent;color:#c9b28a;font-family:inherit;cursor:pointer}",
    ".ta-chips-show button:hover{background:rgba(201,164,92,.12);color:#e7cf9d}",

    ".ta-form{flex:none;display:flex;gap:8px;min-width:0;padding:10px 12px calc(12px + env(safe-area-inset-bottom));border-top:1px solid rgba(201,164,92,.18);background:#120f0d}",
    ".ta-input{flex:1 1 auto;width:0;min-width:0;font-family:inherit;font-size:.85rem;color:#f4eee3;background:#1a1613;",
    "border:1px solid rgba(201,164,92,.28);border-radius:12px;padding:10px 12px;outline:none}",
    ".ta-input::placeholder{color:#8d8171}",
    ".ta-input:focus{border-color:rgba(201,164,92,.6);box-shadow:0 0 0 3px rgba(201,164,92,.10)}",
    ".ta-send{flex:none;width:42px;height:42px;border-radius:12px;border:1px solid transparent;cursor:pointer;",
    "background:linear-gradient(180deg,#e2c485,#c39c52);color:#1a1208;display:flex;align-items:center;justify-content:center;padding:0}",
    ".ta-send:disabled{opacity:.55;cursor:default}",
    ".ta-send svg{width:19px;height:19px;transform:scaleX(-1)}",

    "@media (min-width:900px){body.ta-has-bar .ta-wa{bottom:calc(18px + env(safe-area-inset-bottom))}}",
    "@media (prefers-reduced-motion:reduce){.ta-panel{transition:none}.ta-typing i{animation:none}}"
  ].join("\n");

  function el(tag, cls, html) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (html != null) n.innerHTML = html;
    return n;
  }

  var fab, panel, msgs, chipsRow, input, sendBtn, titleEl, subEl, toggleBtn, caption, waBtn;
  var WA_NUMBER = "201017886489";
  var CAPTION_KEY = "ta_caption_dismissed_v1";
  var open = false;
  var busy = false;
  var currentLang = "ar";
  var history = [];
  var STORE_KEY = "ta_chat_v1";

  function saveHistory() {
    try { sessionStorage.setItem(STORE_KEY, JSON.stringify(history.slice(-30))); } catch (e) { }
  }

  function loadHistory() {
    try {
      var raw = sessionStorage.getItem(STORE_KEY);
      if (!raw) return null;
      var arr = JSON.parse(raw);
      return Array.isArray(arr) ? arr : null;
    } catch (e) { return null; }
  }

  function scrollDown() {
    if (msgs) msgs.scrollTop = msgs.scrollHeight;
  }

  /* يقيس البانل وكل فقاعة بعد كل رد ويجبرهم يقعدوا جوه الشاشة.
     شبكة أمان لأي متصفح بيتصرف غير المتوقع مع النص الطويل. */
  function fitPanel() {
    if (!panel) return;
    var vw = Math.min(window.innerWidth || 0, document.documentElement.clientWidth || 0);
    if (!vw) return;
    panel.style.maxWidth = "";
    var pr = panel.getBoundingClientRect();
    if (!pr.width) return;
    if (pr.width > vw - 8 || pr.right > vw || pr.left < 0) {
      panel.style.maxWidth = Math.max(200, Math.round(vw - 24)) + "px";
      pr = panel.getBoundingClientRect();
    }
    var avail = Math.max(80, Math.round(pr.width) - 26);
    var kids = panel.querySelectorAll(".ta-msg,.ta-chip,.ta-act,.ta-typing");
    for (var i = 0; i < kids.length; i++) {
      var k = kids[i];
      var kr = k.getBoundingClientRect();
      if (kr.left < pr.left - 0.5 || kr.right > pr.right + 0.5 || k.scrollWidth > k.clientWidth + 1) {
        k.style.maxWidth = avail + "px";
        k.style.overflowWrap = "anywhere";
        k.style.wordBreak = "break-word";
      }
    }
  }

  function addBubble(role, text) {
    var b = el("div", "ta-msg " + (role === "u" ? "ta-msg-u" : "ta-msg-b"));
    b.setAttribute("dir", "auto");
    b.textContent = text;
    msgs.appendChild(b);
    scrollDown();
    fitPanel();
    return b;
  }


  function addActions(container, actions) {
    if (!actions || !actions.length) return;
    var row = el("div", "ta-actions");
    actions.forEach(function (a) {
      var node;
      if (a.act === "chatOrder") {
        node = el("button", "ta-act");
        node.type = "button";
        node.textContent = a.label;
        node.addEventListener("click", function () { beginChatOrder(a.product); });
        row.appendChild(node);
        return;
      }
      if (a.href) {
        node = el("a", "ta-act");
        node.href = a.href;
        if (a.href.indexOf("http") === 0) { node.target = "_blank"; node.rel = "noopener"; }
        node.textContent = a.label;
      } else {
        node = el("button", "ta-act");
        node.type = "button";
        node.textContent = a.label;
        node.addEventListener("click", function () {
          if (a.act === "order") goToOrder();
        });
      }
      row.appendChild(node);
    });
    container.appendChild(row);
    scrollDown();
  }

  function goToOrder() {
    var target = document.getElementById("order");
    if (target) {
      target.scrollIntoView({ behavior: "smooth", block: "start" });
      setTimeout(function () {
        var nameField = document.getElementById("of-name");
        if (nameField) { try { nameField.focus({ preventScroll: true }); } catch (e) { nameField.focus(); } }
      }, 500);
    } else {
      location.href = P_WALLET.page + "#order";
    }
  }

  /* الاقتراحات: ممكن الزبون يقفلها عشان يشوف المحادثة أوسع، وترجع بزرار صغير */
  var CHIPS_KEY = "ta_chips_hidden_v1";
  var currentChips = [];
  var chipsHidden = false;
  var chipsShow = null;

  function chipsHiddenNow() {
    try { return sessionStorage.getItem(CHIPS_KEY) === "1"; } catch (e) { return chipsHidden; }
  }

  function setChipsHidden(v) {
    chipsHidden = !!v;
    try {
      if (chipsHidden) sessionStorage.setItem(CHIPS_KEY, "1");
      else sessionStorage.removeItem(CHIPS_KEY);
    } catch (e) { }
    renderChips();
  }

  function renderChips() {
    if (!chipsRow) return;
    var list = currentChips || [];
    chipsRow.innerHTML = "";
    if (!list.length) {
      chipsRow.style.display = "none";
      if (chipsShow) chipsShow.style.display = "none";
      return;
    }
    /* في نص الطلب الاختيارات مهمة، فبنوريها غصب عن الإخفاء */
    var show = !chipsHidden || ORDER.active;
    chipsRow.style.display = show ? "flex" : "none";
    if (chipsShow) chipsShow.style.display = show ? "none" : "flex";
    if (!show) return;

    var x = el("button", "ta-chips-x", "×");
    x.type = "button";
    x.setAttribute("aria-label", "اقفل الاقتراحات");
    x.setAttribute("title", "اقفل الاقتراحات");
    x.addEventListener("click", function (e) {
      e.stopPropagation();
      if (ORDER.active) return;           /* مش بنقفلها في نص الطلب */
      setChipsHidden(true);
    });
    chipsRow.appendChild(x);

    list.forEach(function (label) {
      var c = el("button", "ta-chip");
      c.type = "button";
      c.textContent = label;
      c.addEventListener("click", function () { send(label); });
      chipsRow.appendChild(c);
    });
  }

  function setChips(list) {
    currentChips = (list || []).slice();
    chipsHidden = chipsHiddenNow();
    renderChips();
    fitPanel();
  }

  function setBusy(v) {
    busy = v;
    sendBtn.disabled = v;
  }

  function waMsgFor(lang) {
    var pid = detectPageProduct();
    if (lang === "en") {
      if (pid === "wallet") return "How much is this wallet?";
      if (pid === "card") return "How much is this card holder?";
      return "I'd like to know the prices of the wallets and card holders";
    }
    if (pid === "wallet") return "المحفظة دي سعرها كام؟";
    if (pid === "card") return "حاملة الكروت دي سعرها كام؟";
    return "عايز أعرف أسعار المحافظ وحاملة الكروت";
  }

  function setLang(lang) {
    currentLang = lang === "en" ? "en" : "ar";
    var t = T[currentLang];
    if (panel) {
      panel.setAttribute("dir", currentLang === "en" ? "ltr" : "rtl");
      panel.setAttribute("aria-label", t.title);
    }
    if (titleEl) titleEl.textContent = t.title;
    if (subEl) subEl.textContent = t.sub;
    if (input) {
      input.setAttribute("placeholder", t.ph);
      input.setAttribute("aria-label", t.ph);
    }
    if (sendBtn) sendBtn.setAttribute("aria-label", t.send);
    if (toggleBtn) {
      toggleBtn.textContent = t.toggle;
      toggleBtn.setAttribute("aria-label", t.toggleLabel);
    }
    if (fab) fab.setAttribute("aria-label", open ? t.close : t.open);
    if (waBtn) {
      waBtn.href = "https://wa.me/" + WA_NUMBER + "?text=" + encodeURIComponent(waMsgFor(currentLang));
      waBtn.setAttribute("aria-label", t.waLabel);
      waBtn.setAttribute("title", t.waLabel);
    }
    if (caption) {
      var capTxt = caption.querySelector(".ta-caption-txt");
      var capX = caption.querySelector(".ta-caption-x");
      if (capTxt) capTxt.textContent = t.caption;
      if (typeof placeFab === "function") setTimeout(placeFab, 0);
      if (capX) capX.setAttribute("aria-label", t.captionClose);
    }
    if (chipsRow && chipsRow.children.length) setChips(chipsFor(currentPageProduct, currentLang));
  }

  /* ===== حارس التكرار: نفس السؤال مرتين ورا بعض مينفعش ياخد نفس الرد مرتين ===== */
  var turn = { q: "", n: 0, lastBot: "" };
  var aiTurn = { text: "", n: 0 };

  function deLoop(text, result, lang) {
    var t = norm(text);
    if (!t) return result;

    var sameQuestion = (t === turn.q);
    if (sameQuestion) turn.n += 1;
    else { turn.q = t; turn.n = 0; }

    /* بنعتبره تكرار لو نفس السؤال، أو لو الرد اللي جاي هو نفسه آخر رد */
    var aboutToRepeat = !!result && !!result.text && result.text === turn.lastBot;
    var out = result;

    if (sameQuestion || aboutToRepeat) {
      if (ORDER.active) {
        /* في نص الطلب: ممنوع نرجّع الطلب للأول — بنعيد نفس الخطوة اللي أحنا فيها */
        if (ORDER.step === "confirm") {
          out = { text: orderSummary(lang), chips: [ot(lang, "yes"), ot(lang, "no")] };
        } else if (ORDER.step === "fix") {
          out = { text: ot(lang, "fixAsk"), chips: orderFixChips(lang) };
        } else {
          out = { text: ot(lang, ORDER.step || "start"), chips: ORDER.step === "qty" ? ["1", "2", "3"] : [] };
        }
      } else if (sameQuestion && turn.n >= 2) {
        out = {
          text: "",
          ask: true,
          handoffOnly: true,
          chips: []
        };
      } else {
        out = {
          text: pick(lang,
            "معلش لو الرد ده مش اللي محتاجه. قولّي الجزء اللي مش واضح بالظبط، أو اختار من الاقتراحات اللي تحت.",
            "Sorry if that wasn't what you needed. Tell me which part is unclear, or pick one of the suggestions below."),
          chips: chipsFor(currentPageProduct, lang)
        };
      }
    }

    turn.lastBot = out && out.text;
    return out;
  }

  function send(raw) {
    var text = String(raw || "").trim();
    if (!text || busy) return;
    var detected = detectLang(text);
    if (detected && detected !== currentLang) setLang(detected);
    input.value = "";
    addBubble("u", text);
    history.push({ r: "u", t: text });
    saveHistory();
    setBusy(true);
    var typing = el("div", "ta-msg ta-msg-b ta-typing", "<i></i><i></i><i></i>");
    msgs.appendChild(typing);
    scrollDown();

    var result;
    try {
      var inOrder = ORDER.active && !factQ(text);
      result = inOrder ? orderFlow(text, currentLang) : answer(text, currentPageProduct, currentLang);
    } catch (e) {
      result = {
        text: T[currentLang].err,
        ask: true
      };
    }

    result = deLoop(text, result, currentLang);

    setTimeout(function () {
      typing.remove();
      var ownerConfigured = !!String(ASK_OWNER_ENDPOINT || "").trim();

      function say(txt, actions, chips) {
        var b = addBubble("b", txt);
        addActions(b, actions);
        history.push({ r: "b", t: txt });
        saveHistory();
        setChips(chips || chipsFor(currentPageProduct, currentLang));
        setBusy(false);
        try { input.focus({ preventScroll: true }); } catch (e) { }
        return b;
      }

      /* رد صاحب البراند وصل، أو لسه مستني */
      function finishAsk(r) {
        var answer = r && r.answer;
        if (answer) { say(answer, null, chipsFor(currentPageProduct, currentLang)); return; }
        /* ممنوع نطبع أي رد محلي قبل التحويل: ممكن يكون فيه سعر مش مؤكد */
        var lead = "";
        say(lead + (r && r.pending ? T[currentLang].askPending : T[currentLang].askDown), null, []);
        if (r && r.pending && typeof r.wait === "function") {
          r.wait().then(function (ownerAnswer) {
            if (!ownerAnswer) return;
            addBubble("b", ownerAnswer);
            history.push({ r: "b", t: ownerAnswer });
            saveHistory();
            scrollDown();
          });
        }
      }

      function handToOwner() {
        if (!ownerConfigured) {
          say(result.text + "\n" + T[currentLang].askOff, result.actions, result.chips);
          return;
        }
        var thinking0 = el("div", "ta-msg ta-msg-b ta-typing", "<i></i><i></i><i></i>");
        msgs.appendChild(thinking0);
        scrollDown();
        askOwner(text).then(function (r) { thinking0.remove(); finishAsk(r); });
      }

      /* الرد المحلي: للطلب، وللمجاملة، ولو الموديل وقع */
      function renderLocal() {
        var res = result;
        if (res.pricey && !PRICES_CONFIRMED) { handToOwner(); return; }
        if (res.ask) res.text += "\n" + T[currentLang].askOff;
        var b = addBubble("b", res.text);
        addActions(b, res.actions);
        history.push({ r: "b", t: res.text });
        saveHistory();
        setChips(res.chips || chipsFor(currentPageProduct, currentLang));

        if (res.submit) {
          submitOrder(currentLang).then(function (r) {
            var msg;
            if (r.text) msg = r.text;                                  /* حقل ناقص: بنسأل عنه بدل رسالة خطأ */
            else if (r.ok && r.notifyOk) msg = r.id ? ot(currentLang, "ok")(r.id) : ot(currentLang, "okNoId");
            else if (r.ok) msg = ot(currentLang, "notifyFail")(r.id);
            else msg = ot(currentLang, r.ambiguous ? "ambiguous" : "failed");
            orderReset();
            addBubble("b", msg);
            history.push({ r: "b", t: msg });
            saveHistory();
            setChips(chipsFor(currentPageProduct, currentLang));
            setBusy(false);
            try { input.focus({ preventScroll: true }); } catch (e) { }
          });
          return;
        }

        setBusy(false);
        try { input.focus({ preventScroll: true }); } catch (e) { }
      }

      /* 1) مسار الطلب منظّم ومحلي */
      if (ORDER.active) { renderLocal(); return; }

      /* شروط تجارية (خصم، عرض، شحن مجاني، تفاوض): صاحب البراند بس اللي يقررها */
      if (result && result.owner) { handToOwner(); return; }

      /* 2) مجاملة/تحية/تأكيد: رد فوري من غير موديل */
      if (result && result.local) { renderLocal(); return; }

      /* 3) أي سؤال تاني: الموديل هو اللي بيرد، ومقيّد ببيانات المتجر */
      smartAnswer(text).then(function (ai) {
        /* الموديل بيدّعي إن الطلب اتسجل أو بيجمع بيانات توصيل من دماغه؟
           ممنوع: بنرمي رده ونشغّل مسار الطلب الحقيقي اللي بيسأل ويسجّل فعلاً */
        if (ai && ai.answer && orderClaim(ai.answer)) {
          aiTurn.text = "";
          aiTurn.n = 0;
          var of = startOrderFlow(currentLang);
          say(of.text, of.actions, of.chips);
          return;
        }
        if (ai && ai.answer) {
          /* نفس الرد مرتين ورا بعض = لوب. المرة الأولى نوضّح، والتانية نحول لصاحب البراند */
          if (ai.answer === aiTurn.text) {
            aiTurn.n += 1;
          } else {
            aiTurn.text = ai.answer;
            aiTurn.n = 0;
          }
          if (aiTurn.n >= 2) { handToOwner(); return; }
          var shown = ai.answer;
          if (aiTurn.n === 1) {
            shown += "\n" + pick(currentLang,
              "لو ده مش اللي بتسأل عنه، قولّي بصيغة تانية وأنا أجاوبك.",
              "If that's not what you're asking, put it another way and I'll answer.");
          }
          say(shown, null, chipsFor(currentPageProduct, currentLang));
          return;
        }
        if (ai && ai.limited) {
          /* كتير في وقت قصير: كلام لطيف عن الزبون نفسه، ومن غير أي ادعاء عن صاحب البراند */
          say(T[currentLang].busy, null, chipsFor(currentPageProduct, currentLang));
          return;
        }
        if (ai && ai.pending) { finishAsk(ai); return; }
        /* الموديل مش متاح دلوقتي: الرد المحلي، ولو مش عارف نبعته لصاحب البراند */
        if (result && result.ask) { handToOwner(); return; }
        renderLocal();
      });

    }, 320 + Math.min(400, result.text.length * 4));
  }

  /* نقطة على زرار المساعد لما رد صاحب البراند يوصل والبانل مقفول */
  function markUnread(on) {
    if (!fab) return;
    if (on) fab.classList.add("ta-unread");
    else fab.classList.remove("ta-unread");
  }

  /* أسئلة قديمة مستنية رد: بنشوفها أول ما الصفحة تفتح، وكل شوية وهي مفتوحة */
  function resumePending() {
    var list = pendingList();
    if (!list.length) return;
    list.forEach(function (p) {
      fetchOwnerAnswer(p.id).then(function (a) {
        if (!a) return;
        pendingDrop(p.id);
        var line = pick(currentLang,
          "وصل رد صاحب البراند على سؤالك:\n" + a,
          "The brand owner replied to your question:\n" + a);
        addBubble("b", line);
        history.push({ r: "b", t: line });
        saveHistory();
        if (!open) markUnread(true);
        scrollDown();
      });
    });
  }

  function captionDismissed() {
    try { return localStorage.getItem(CAPTION_KEY) === "1"; } catch (e) { return false; }
  }

  function hideCaption(remember) {
    if (!caption) return;
    caption.classList.remove("ta-caption-on");
    if (remember) {
      try { localStorage.setItem(CAPTION_KEY, "1"); } catch (e) { }
    }
  }

  function scheduleCaption() {
    if (!caption || captionDismissed()) return;
    setTimeout(function () {
      if (!open && !captionDismissed()) caption.classList.add("ta-caption-on");
    }, 3500);
  }

  function openPanel() {
    open = true;
    markUnread(false);
    panel.classList.add("ta-open");
    panel.removeAttribute("aria-hidden");
    fab.setAttribute("aria-expanded", "true");
    fab.setAttribute("aria-label", "إغلاق مساعد الطوفان");
    if (!msgs.childElementCount) {
      var restored = loadHistory();
      if (restored && restored.length) {
        restored.forEach(function (m) { addBubble(m.r, m.t); });
        setChips(chipsFor(currentPageProduct, currentLang));
      } else {
        addBubble("b", T[currentLang].welcome);
        setChips(chipsFor(currentPageProduct, currentLang));
        saveHistory();
      }
    }
    scrollDown();
    fitPanel();
    setTimeout(function () { fitPanel(); try { input.focus({ preventScroll: true }); } catch (e) { } }, 220);
  }

  function closePanel() {
    open = false;
    panel.classList.remove("ta-open");
    panel.setAttribute("aria-hidden", "true");
    fab.setAttribute("aria-expanded", "false");
    fab.setAttribute("aria-label", "مساعد الطوفان");
  }

  function placeFab() {
    var bottom = 0;
    var els = document.querySelectorAll(".site-head, .shipbar, a.back");
    for (var i = 0; i < els.length; i++) {
      var e = els[i];
      var r = e.getBoundingClientRect();
      var b = r.bottom + (window.pageYOffset || 0);
      if (b > bottom) bottom = b;
    }
    var capTop = Math.max(12, Math.round(bottom + 10));
    var capH = caption ? caption.offsetHeight : 0;
    var fabTop = Math.round(capTop + capH + 8);
    document.documentElement.style.setProperty("--ta-cap-top", capTop + "px");
    document.documentElement.style.setProperty("--ta-fab-top", fabTop + "px");
  }

  function build() {
    var style = document.createElement("style");
    style.id = "ta-styles";
    style.textContent = CSS;
    document.head.appendChild(style);

    if (document.querySelector(".cta-bar")) document.body.classList.add("ta-has-bar");

    fab = el("button", "ta-fab");
    fab.type = "button";
    fab.setAttribute("aria-expanded", "false");
    fab.setAttribute("aria-label", "مساعد الطوفان");
    fab.innerHTML =
      '<span class="ta-fab-chat ta-fab-face">' + MASCOT + '</span>' +
      '<span class="ta-fab-close" aria-hidden="true">×</span>';

    panel = el("div", "ta-panel");
    panel.id = "ta-panel";
    panel.setAttribute("role", "dialog");
    panel.setAttribute("aria-label", "مساعد الطوفان");
    panel.setAttribute("aria-hidden", "true");
    panel.setAttribute("dir", "rtl");

    var head = el("div", "ta-head");
    var headTxt = el("div", "ta-head-txt");
    titleEl = el("strong", null, T.ar.title);
    subEl = el("span", null, T.ar.sub);
    headTxt.appendChild(titleEl);
    headTxt.appendChild(subEl);
    toggleBtn = el("button", "ta-toggle", T.ar.toggle);
    toggleBtn.type = "button";
    toggleBtn.setAttribute("aria-label", T.ar.toggleLabel);
    toggleBtn.addEventListener("click", function () {
      setLang(currentLang === "ar" ? "en" : "ar");
      try { input.focus({ preventScroll: true }); } catch (e) { }
    });
    var close = el("button", "ta-close", "×");
    close.type = "button";
    close.setAttribute("aria-label", "إغلاق المساعد");
    close.addEventListener("click", closePanel);
    head.appendChild(el("span", "ta-avatar", MASCOT));
    head.appendChild(headTxt);
    head.appendChild(toggleBtn);
    head.appendChild(close);

    msgs = el("div", "ta-msgs");
    msgs.setAttribute("aria-live", "polite");
    chipsRow = el("div", "ta-chips");
    chipsShow = el("div", "ta-chips-show");
    var chipsBack = el("button", null, "اقتراحات ⌃");
    chipsBack.type = "button";
    chipsBack.setAttribute("aria-label", "اظهر الاقتراحات");
    chipsBack.addEventListener("click", function () { setChipsHidden(false); });
    chipsShow.appendChild(chipsBack);

    var form = el("form", "ta-form");
    input = el("input", "ta-input");
    input.type = "text";
    input.id = "ta-input";
    input.setAttribute("placeholder", T.ar.ph);
    input.setAttribute("aria-label", T.ar.ph);
    input.setAttribute("autocomplete", "off");
    input.setAttribute("enterkeyhint", "send");
    sendBtn = el("button", "ta-send");
    sendBtn.type = "submit";
    sendBtn.setAttribute("aria-label", "إرسال");
    sendBtn.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 12h15"/><path d="M13 6l6 6-6 6"/></svg>';
    form.appendChild(input);
    form.appendChild(sendBtn);
    form.addEventListener("submit", function (e) {
      e.preventDefault();
      send(input.value);
    });

    caption = el("div", "ta-caption");
    caption.setAttribute("role", "status");
    var capTxt = el("span", "ta-caption-txt", T.ar.caption);
    var capX = el("button", "ta-caption-x", "×");
    capX.type = "button";
    capX.setAttribute("aria-label", T.ar.captionClose);
    caption.appendChild(capTxt);
    caption.appendChild(capX);
    capTxt.addEventListener("click", function () { hideCaption(true); openPanel(); });
    capX.addEventListener("click", function (ev) { ev.stopPropagation(); hideCaption(true); });

    panel.appendChild(head);
    panel.appendChild(msgs);
    panel.appendChild(chipsRow);
    panel.appendChild(chipsShow);
    panel.appendChild(form);

    fab.addEventListener("click", function () {
      hideCaption(false);
      if (open) closePanel(); else openPanel();
    });
    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape" && open) closePanel();
    });

    waBtn = el("a", "ta-wa");
    waBtn.href = "https://wa.me/" + WA_NUMBER + "?text=" + encodeURIComponent(waMsgFor("ar"));
    waBtn.target = "_blank";
    waBtn.rel = "noopener";
    waBtn.setAttribute("aria-label", T.ar.waLabel);
    waBtn.setAttribute("title", T.ar.waLabel);
    waBtn.innerHTML = '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12.04 2C6.58 2 2.13 6.45 2.13 11.91c0 1.75.46 3.45 1.32 4.95L2 22l5.25-1.38a9.9 9.9 0 0 0 4.79 1.22h.01c5.46 0 9.91-4.45 9.91-9.91C21.96 6.45 17.5 2 12.04 2zm0 18.15h-.01a8.2 8.2 0 0 1-4.18-1.15l-.3-.18-3.11.82.83-3.04-.2-.31a8.19 8.19 0 0 1-1.26-4.38c0-4.54 3.7-8.23 8.24-8.23 2.2 0 4.27.86 5.82 2.41a8.18 8.18 0 0 1 2.41 5.83c0 4.54-3.7 8.23-8.24 8.23zm4.52-6.16c-.25-.12-1.47-.72-1.7-.81-.23-.08-.4-.12-.56.13-.17.25-.64.81-.79.97-.14.17-.29.19-.54.06-.25-.12-1.05-.39-2-1.23-.74-.66-1.24-1.47-1.38-1.72-.15-.25-.02-.39.11-.51.11-.11.25-.29.37-.44.12-.14.17-.25.25-.41.08-.17.04-.31-.02-.44-.06-.12-.56-1.35-.77-1.85-.2-.48-.41-.42-.56-.43h-.48c-.17 0-.44.06-.67.31-.23.25-.88.86-.88 2.1 0 1.24.9 2.44 1.03 2.6.12.17 1.75 2.67 4.23 3.74.59.26 1.05.41 1.41.52.59.19 1.13.16 1.56.1.47-.07 1.47-.6 1.68-1.18.21-.58.21-1.08.14-1.18-.06-.11-.23-.17-.48-.29z"/></svg>';

    document.body.appendChild(fab);
    document.body.appendChild(waBtn);
    document.body.appendChild(caption);
    document.body.appendChild(panel);
    setChips(chipsFor(currentPageProduct, currentLang));
    placeFab();
    resumePending();
    setInterval(function () {
      if (!document.hidden) resumePending();
    }, 60000);
    var rt = null;
    window.addEventListener("resize", function () {
      if (rt) clearTimeout(rt);
      rt = setTimeout(function () { placeFab(); fitPanel(); }, 150);
    });
    window.addEventListener("orientationchange", function () {
      setTimeout(function () { placeFab(); fitPanel(); }, 260);
    });
    try {
      if (window.visualViewport) {
        window.visualViewport.addEventListener("resize", fitPanel);
        window.visualViewport.addEventListener("scroll", fitPanel);
      }
    } catch (e) { }
    scheduleCaption();
  }

  currentPageProduct = detectPageProduct();

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", build);
  } else {
    build();
  }
})();
