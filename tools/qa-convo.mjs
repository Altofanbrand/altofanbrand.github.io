#!/usr/bin/env node
/**
 * A real conversation against the live worker, with history carried between
 * turns the way the page does it.
 *
 *   TA_TESTKEY=... node tools/qa-convo.mjs            # both conversations
 *   TA_TESTKEY=... node tools/qa-convo.mjs casual
 *
 * Silent mode: every call carries the worker's X-Test-Key, so nothing reaches
 * the owner's Telegram. Prints every exchange with the provider and the ms.
 */

const WORKER = process.env.TA_WORKER || "https://altofan-assistant.altofanbrand.workers.dev";
const TESTKEY = process.env.TA_TESTKEY || "";
const which = process.argv[2] || "";

const CONVOS = {
  casual: {
    page: "/wallet.html",
    product: "wallet",
    turns: [
      "السلام عليكم",
      "تمم شوفي الكراته",
      "الكرته مقاسها كام",
      "طب يلا اطلبي",
      "واحدة",
      "ليه بتشوفه",
      "تمام",
      "بكام المحفظة والتوصيل؟",
      "bekam el ma7faza",
      "How much is the card holder?",
      "شكرا يا باشا"
    ]
  },
  advice: {
    page: "/card-holder.html",
    product: "card",
    turns: [
      "تنصحني بإيه؟",
      "كروت بس",
      "بحب الحاجات الترندي",
      "طيب ولو عايز حاجة للشغل؟",
      "بحب الكلاسيك والأناقة",
      "أنا مش عارف خالص ساعدني انت"
    ]
  }
};

async function send(messages, page, product) {
  const t0 = Date.now();
  const res = await fetch(WORKER + "/chat", {
    method: "POST",
    headers: { "Content-Type": "application/json", "X-Test-Key": TESTKEY },
    body: JSON.stringify({ messages, page, product })
  });
  let j = {};
  try { j = await res.json(); } catch { j = {}; }
  return { ms: Date.now() - t0, status: res.status, ...j };
}

const names = which ? [which] : Object.keys(CONVOS);
for (const name of names) {
  const convo = CONVOS[name];
  if (!convo) { console.log("unknown conversation: " + name); continue; }
  console.log(`\n================ ${name}  (${convo.page}) ================`);
  const history = [];
  for (const turn of convo.turns) {
    history.push({ role: "user", content: turn });
    const r = await send(history.slice(-8), convo.page, convo.product);
    const answer = r.answer || (r.handoff ? "(handed to the owner)" : "(no answer) " + JSON.stringify({ limited: r.limited, error: r.error }));
    console.log(`\nC: ${turn}`);
    console.log(`A: ${answer.replace(/\n+/g, " ")}`);
    console.log(`   ${r.provider || "-"} · ${r.ms}ms`);
    history.push({ role: "assistant", content: r.answer || "" });
    await new Promise((r2) => setTimeout(r2, 700));
  }
}
