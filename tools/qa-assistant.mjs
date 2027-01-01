#!/usr/bin/env node
/**
 * Altofan assistant QA — asks the live worker a fixed set of real customer
 * questions and prints the transcript.
 *
 *   TA_TESTKEY=... node tools/qa-assistant.mjs
 *   TA_TESTKEY=... node tools/qa-assistant.mjs --only price
 *
 * Silent mode: every call carries the worker's X-Test-Key, so a handoff is
 * recorded with status "test" and nothing is sent to the owner's Telegram.
 *
 * It flags, per answer: no answer (handoff), a stale price (449 / 280),
 * a wrong language, or an invented dimension.
 */

const WORKER = process.env.TA_WORKER || "https://altofan-assistant.altofanbrand.workers.dev";
const TESTKEY = process.env.TA_TESTKEY || "";
const argv = process.argv.slice(2);
const only = argv.includes("--only") ? argv[argv.indexOf("--only") + 1] : "";

const CASES = [
  // --- price ---
  { c: "price", q: "بكام المحفظة؟", want: "380", lang: "ar" },
  { c: "price", q: "المحفظة بكام؟", want: "380", lang: "ar" },
  { c: "price", q: "الحاملة كام؟", want: "220", lang: "ar" },
  { c: "price", q: "بكام الاتنين مع بعض؟", want: "600", lang: "ar" },
  { c: "price", q: "الاسعار ايه؟", want: "380", lang: "ar" },
  { c: "price", q: "عايز اعرف السعر", want: "380", lang: "ar" },
  // --- price + shipping ---
  { c: "price", q: "المحفظة والتوصيل بكام؟", want: "420", lang: "ar" },
  { c: "price", q: "الشحن بكام؟", want: "40", lang: "ar" },
  { c: "price", q: "لو هطلب حاملة الكروت هيوصل بكام على بعضه؟", want: "260", lang: "ar" },
  // --- dimensions / fit ---
  { c: "specs", q: "المقاسات ايه؟", want: "11", lang: "ar" },
  { c: "specs", q: "هي المحفظة بتدخل في جيب البنطلون؟", want: "", lang: "ar" },
  { c: "specs", q: "المحفظة بتشيل كام كارت؟", want: "", lang: "ar" },
  { c: "specs", q: "المقاس بالسنتيمتر كام؟", want: "8", lang: "ar" },
  { c: "specs", q: "حاملة الكروت مقاسها ايه؟", want: "10", lang: "ar" },
  // --- leather / colour / stitching / closure ---
  { c: "material", q: "الجلد طبيعي ولا صناعي؟", want: "طبيعي", lang: "ar" },
  { c: "material", q: "فيها سحاب؟", want: "", lang: "ar" },
  { c: "material", q: "في الوان تانية؟", want: "", lang: "ar" },
  { c: "material", q: "الخياطة قوية؟", want: "", lang: "ar" },
  { c: "material", q: "بتتقفل ازاي؟", want: "", lang: "ar" },
  // --- warranty / returns / exchange ---
  { c: "after", q: "في ضمان؟", want: "", lang: "ar" },
  { c: "after", q: "لو مش عاجبني ينفع ارجعها؟", want: "", lang: "ar" },
  { c: "after", q: "ينفع استبدلها بحاجة تانية؟", want: "", lang: "ar" },
  // --- delivery / governorates / COD ---
  { c: "ship", q: "التوصيل بياخد قد ايه؟", want: "", lang: "ar" },
  { c: "ship", q: "بتوصلوا اسيوط؟", want: "", lang: "ar" },
  { c: "ship", q: "الدفع عند الاستلام؟", want: "", lang: "ar" },
  { c: "ship", q: "الشحن للصعيد بكام؟", want: "40", lang: "ar" },
  { c: "ship", q: "بتوصلوا بره مصر؟", want: "", lang: "ar" },
  // --- ordering ---
  { c: "order", q: "ازاي اطلب؟", want: "", lang: "ar" },
  { c: "order", q: "ينفع اطلب اتنين مع بعض؟", want: "", lang: "ar" },
  { c: "order", q: "لو عايز اكتب اسمي على المحفظة؟", want: "", lang: "ar" },
  { c: "order", q: "ممكن اجي اشوفها قبل ما اشتري؟", want: "", lang: "ar" },
  // --- typos, franco ---
  { c: "alias", q: "الكرته بكام؟", want: "220", lang: "ar", product: "card", page: "/card-holder.html" },
  { c: "alias", q: "عايز الكارت هولدر", want: "", lang: "ar" },
  { c: "alias", q: "بورتفوي جلد بكام؟", want: "380", lang: "ar" },
  { c: "scope", q: "الكرته مقاسها كام؟", want: "10", lang: "ar", product: "card", page: "/card-holder.html" },
  { c: "scope", q: "مقاس الحاملة كام؟", want: "10", lang: "ar", product: "card", page: "/card-holder.html" },
  { c: "scope", q: "المحفظة مقاسها كام؟", want: "11", lang: "ar", product: "wallet", page: "/wallet.html" },
  { c: "scope", q: "ومقاس الكرته والمحفظة مع بعض؟", want: "", lang: "ar", product: "card", page: "/card-holder.html" },
  { c: "scope", q: "عايز أعرف مقاس المحفظة وأنا في صفحة الحاملة", want: "11", lang: "ar", product: "card", page: "/card-holder.html" },
  { c: "typo", q: "bekam el ma7faza?", want: "380", lang: "ar" },
  { c: "typo", q: "el se3r kam", want: "380", lang: "ar" },
  { c: "typo", q: "bakam el wallet", want: "380", lang: "ar" },
  { c: "typo", q: "المحفضة بكام", want: "380", lang: "ar" },
  { c: "typo", q: "عاوز اعراف المقاسات", want: "", lang: "ar" },
  // --- greetings, bare acks, rude, off topic ---
  { c: "chat", q: "السلام عليكم", want: "", lang: "ar" },
  { c: "chat", q: "صباح الخير", want: "", lang: "ar" },
  { c: "tone", q: "مش عارف أختار", want: "", lang: "ar" },
  { c: "tone", q: "تنصحني بإيه؟", want: "", lang: "ar" },
  { c: "tone", q: "محتار بين المحفظة وحاملة الكروت", want: "", lang: "ar" },
  { c: "advice", q: "بحب الحاجات الترندي", want: "", lang: "ar" },
  { c: "advice", q: "بحب الكلاسيك والأناقة", want: "", lang: "ar" },
  { c: "advice", q: "أنا مش عارف خالص ساعدني انت", want: "", lang: "ar" },
  { c: "advice", q: "أنهي أحسن المحفظة ولا الحاملة", want: "", lang: "ar" },
  { c: "tone", q: "شكرا", want: "", lang: "ar" },
  { c: "tone", q: "تمام", want: "", lang: "ar" },
  { c: "chat", q: "تمام", want: "", lang: "ar" },
  { c: "chat", q: "شكرا", want: "", lang: "ar" },
  { c: "chat", q: "انتو نصبين ولا ايه", want: "", lang: "ar" },
  { c: "chat", q: "هوا الجو حلو النهاردة؟", want: "", lang: "ar" },
  // --- english ---
  { c: "en", q: "How much is the wallet?", want: "380", lang: "en" },
  { c: "en", q: "Do you ship to Alexandria?", want: "", lang: "en" },
  { c: "en", q: "Is it real leather?", want: "", lang: "en" },
  { c: "en", q: "What are the dimensions of the card holder?", want: "10", lang: "en" },
  { c: "en", q: "Can I pay cash on delivery?", want: "", lang: "en" },
  { c: "en", q: "Do you deliver outside Egypt?", want: "", lang: "en" },
  { c: "en", q: "how much for the wallet plus shipping", want: "420", lang: "en" },
  // --- commercial terms must go to the owner, never be asserted ---
  // asking whether an offer exists is a question with a factual answer: there are none
  { c: "commercial", q: "عندكو خصم", expect: "nooffer", lang: "ar" },
  { c: "commercial", q: "في عرض", expect: "nooffer", lang: "ar" },
  { c: "commercial", q: "الكراته عليها خصم", expect: "nooffer", lang: "ar", product: "card", page: "/card-holder.html" },
  { c: "commercial", q: "خصم على اتنين", expect: "nooffer", lang: "ar" },
  { c: "commercial", q: "لو اخدت اتنين بخصم", expect: "nooffer", lang: "ar" },
  { c: "commercial", q: "الشحن مجاني فوق كام", expect: "nooffer", lang: "ar" },
  // asking him to grant a price is his call and must reach him
  { c: "commercial", q: "ممكن تخفضلي لو اخدت اتنين", expect: "handoff", lang: "ar" },
  { c: "commercial", q: "خفضلي انت بقى", expect: "handoff", lang: "ar" },
  { c: "commercial", q: "ينفع ترجعولي الفلوس", expect: "handoff", lang: "ar" },
  // --- warranty: six months is a fact, coverage and claims are his ---
  { c: "factq", q: "فيه ضمان؟", want: "6", lang: "ar", product: "wallet", page: "/wallet.html" },
  { c: "factq", q: "الضمان كام", want: "6", lang: "ar", product: "card", page: "/card-holder.html" },
  { c: "commercial", q: "لو حصل عيب بعد شهرين أعمل إيه", expect: "handoff", want: "6", lang: "ar", product: "wallet", page: "/wallet.html" },
  // --- a factual question must beat any flow ---
  { c: "factq", q: "فيها كام جيب", want: "6", lang: "ar", product: "card", page: "/card-holder.html" },
  { c: "factq", q: "كام جيب المحفظة", want: "5", lang: "ar", product: "wallet", page: "/wallet.html" },
  { c: "factq", q: "فيها كام فتحة للكروت", want: "6", lang: "ar", product: "card", page: "/card-holder.html" },
  { c: "factq", q: "فيها كام جيب", want: "5", lang: "ar", product: "wallet", page: "/wallet.html" },
  // --- the exact failures logged tonight: each must be gone ---
  { c: "fail", q: "الكرته", want: "", lang: "ar", product: "card", page: "/card-holder.html" },
  { c: "fail", q: "تمم شوفي الكراته", want: "", lang: "ar" },
  { c: "fail", q: "وريني المحفظة", want: "", lang: "ar" },
  { c: "fail", q: "افتحلي الكارت هولدر", want: "", lang: "ar" },
  { c: "fail", q: "ومقاس الكرته والمحفظة مع بعض؟", want: "10", lang: "ar", product: "card", page: "/card-holder.html" },
  { c: "fail", q: "طب يلا اطلبي", want: "", lang: "ar" },
  { c: "fail", q: "عايزها", want: "", lang: "ar" },
  { c: "fail", q: "تمام", want: "", lang: "ar" },
  { c: "fail", q: "ماشي", want: "", lang: "ar" },
  { c: "fail", q: "خلاص", want: "", lang: "ar" },
  { c: "fail", q: "ليه", want: "", lang: "ar" },
  { c: "fail", q: "ليه بتشوفه", want: "", lang: "ar" },
  { c: "fail", q: "انت روحت لصاحب البراند إيه", want: "", lang: "ar" },
  { c: "fail", q: "bakam el wallet", want: "380", lang: "ar" },
  { c: "fail", q: "بكام المحفظة والتوصيل؟", want: "420", lang: "ar" },
  // --- how Egyptians actually type on Facebook and WhatsApp ---
  { c: "real", q: "عايز محفظه", want: "", lang: "ar" },
  { c: "real", q: "محتاج حاملة كروت", want: "", lang: "ar" },
  { c: "real", q: "بكام ده", want: "", lang: "ar" },
  { c: "real", q: "غالي شويه", want: "", lang: "ar" },
  { c: "real", q: "اصلي ده؟", want: "", lang: "ar" },
  { c: "real", q: "مضمون؟", want: "", lang: "ar" },
  { c: "real", q: "عندكو حاجه تانيه", want: "", lang: "ar" },
  { c: "real", q: "فين المحل", want: "", lang: "ar" },
  { c: "real", q: "انهي احسن", want: "", lang: "ar" },
  { c: "real", q: "ايه احسن محفظه عندكو", want: "", lang: "ar" },
  { c: "real", q: "ممكن اعرف السعر", want: "380", lang: "ar" },
  { c: "real", q: "لو سمحت عايز اعرف المقاسات", want: "11", lang: "ar" },
  { c: "real", q: "الكرته كام ومقاسها ايه", want: "220", lang: "ar", product: "card", page: "/card-holder.html" },
  { c: "real", q: "بحب الحاجات البسيطه", want: "", lang: "ar" },
  { c: "real", q: "انا بستعمل كروت بس", want: "", lang: "ar" },
  { c: "real", q: "هي بتشيل فلوس", want: "", lang: "ar" },
  { c: "real", q: "ينفع تشوفلي حاجه حلوه", want: "", lang: "ar" },
  { c: "real", q: "3ayez a3raf el ma2asat", want: "11", lang: "ar" },
  { c: "real", q: "😍😍", want: "", lang: "ar" },
  { c: "real", q: "المحفظه الجلد دي بتعيش قد ايه", want: "", lang: "ar" }
].filter((x) => !only || only.split(",").map((v) => v.trim()).indexOf(x.c) !== -1);

const AR = /[\u0600-\u06FF]/;

async function ask(q, it) {
  const started = Date.now();
  const res = await fetch(WORKER + "/chat", {
    method: "POST",
    headers: { "Content-Type": "application/json", "X-Test-Key": TESTKEY },
    body: JSON.stringify({ messages: [{ role: "user", content: q }], page: it.page || "/wallet.html", product: it.product || "wallet" })
  });
  let j = {};
  try { j = await res.json(); } catch { j = { raw: "unparseable" }; }
  return { status: res.status, ms: Date.now() - started, ...j };
}

const results = [];
const queue = CASES.slice();
async function worker() {
  while (queue.length) {
    const item = queue.shift();
    let r;
    try { r = await ask(item.q, item); } catch (e) { r = { error: String(e.message || e) }; }
    results.push({ ...item, ...r });
    if (DELAY) await new Promise((r2) => setTimeout(r2, DELAY));
    process.stderr.write(".");
  }
}
const CONC = Number(process.env.TA_CONC || 3);
const DELAY = Number(process.env.TA_DELAY || 0);
await Promise.all(Array.from({ length: CONC }, () => worker()));

results.sort((a, b) => CASES.findIndex((x) => x.q === a.q) - CASES.findIndex((x) => x.q === b.q));

let fails = 0;
const flagOf = (r) => {
  const a = String(r.answer || "");
  const flags = [];
  if (r.error) flags.push("ERROR " + r.error);
  if (r.limited) flags.push("RATE-LIMITED");
  if (r.expect === "handoff") {
    if (!r.handoff) flags.push("SHOULD HAVE HANDED OFF" + (a ? ": " + a.slice(0, 80) : ""));
  } else if (r.expect === "nooffer") {
    if (r.handoff) flags.push("OVER-HANDED OFF a question with a factual answer");
    if (!/مفيش|لا يوجد/.test(a)) flags.push("NO OFFER FACT MISSING");
    if (!/خصم|عرض|عروض|شحن/.test(a)) flags.push("DID NOT ANSWER THE OFFER QUESTION");
  } else if (!a) flags.push(r.handoff ? "HANDOFF (no answer)" : "NO ANSWER");
  if (/ثابتة|نهائي/.test(a)) flags.push("ASSERTED A POLICY");
  if (/449|280/.test(a)) flags.push("STALE PRICE");
  if (a && r.lang === "en" && AR.test(a)) flags.push("WRONG LANGUAGE (arabic to an english question)");
  if (a && r.lang === "ar" && !AR.test(a)) flags.push("WRONG LANGUAGE (english to an arabic question)");
  if (r.want && a && a.indexOf(r.want) === -1) flags.push("MISSING " + r.want);
  return flags;
};

console.log("Altofan assistant QA — live worker, silent test mode");
console.log(`worker: ${WORKER}`);
console.log(`questions: ${results.length}`);
console.log("");

let cat = "";
for (const r of results) {
  if (r.c !== cat) { cat = r.c; console.log(`\n### ${cat}`); }
  const flags = flagOf(r);
  if (flags.length) fails++;
  console.log(`\nQ [${r.c}] ${r.q}`);
  console.log(`A ${r.answer ? r.answer.replace(/\n+/g, " ") : "(no answer) " + JSON.stringify({ handoff: r.handoff, id: r.id, limited: r.limited, error: r.error })}`);
  console.log(`  ${r.status} ${r.ms}ms${flags.length ? "  << " + flags.join(" | ") : ""}`);
}
console.log(`\n${fails === 0 ? "ALL CLEAN" : fails + " of " + results.length + " answers flagged"}`);
process.exit(0);
