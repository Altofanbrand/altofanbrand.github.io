#!/usr/bin/env node
/**
 * Layout guard for the Altofan site and its assistant panel.
 *
 *   node tools/check-overflow.mjs                 # checks the live site
 *   node tools/check-overflow.mjs --base file:///workspace/altofan
 *   node tools/check-overflow.mjs --only wallet   # one page only
 *
 * It loads every page at four phone widths, opens the assistant, sends a long
 * Arabic question, a long English question and a long unbroken string, then
 * asserts that:
 *   A) no visible element's box extends past the viewport on either side,
 *   B) document.scrollWidth never exceeds innerWidth,
 *   C) every message bubble and chip sits inside the panel, and nothing
 *      inside the message list scrolls sideways,
 *   D) the panel itself sits fully inside the viewport.
 *
 * The assistant's network call is stubbed with a canned long answer, so the
 * run is offline, free, deterministic and never messages the owner.
 *
 * Exit code 0 = pass, 1 = fail.
 */

import { spawn } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

/* ----------------------------- arguments ----------------------------- */

const argv = process.argv.slice(2);
function arg(name, fallback) {
  const i = argv.indexOf("--" + name);
  return i >= 0 && argv[i + 1] ? argv[i + 1] : fallback;
}
const BASE = (arg("base", "https://altofanbrand.github.io")).replace(/\/+$/, "");
const ONLY = arg("only", "");
const CHROME = process.env.CHROME_BIN || "google-chrome";
const INJECT = arg("inject", ""); // CSS forced into the page, to prove the guard catches a regression

const PAGES = [
  { name: "home", path: "/" },
  { name: "wallet", path: "/wallet.html" },
  { name: "card-holder", path: "/card-holder.html" }
].filter((p) => !ONLY || p.name.includes(ONLY));

const VIEWPORTS = [
  { w: 320, h: 568, label: "320x568" },
  { w: 375, h: 667, label: "375x667" },
  { w: 390, h: 844, label: "390x844" },
  { w: 430, h: 932, label: "430x932" }
];

const LONG_AR =
  "بص يا سيدي، المحفظة الكلاسيك عندنا معمولة من جلد طبيعي مدبوغ يدوي في ورشة صغيرة، " +
  "وفيها جيوب كتير للكروت والفلوس، والمقاسات ١١ في ٨ في ٢ سنتيمتر، وبتتغلف في علبة كرتون " +
  "أسود وفيها شهادة ضمان سنة كاملة على الخياطة، والتوصيل بياخد من يومين لأربعة أيام في أي " +
  "مكان في مصر، والدفع عند الاستلام، ولو حابب نعملك نقش بالاسم على الجلد بنعمله مجانًا لو " +
  "طلبت قبل يوم الخميس، وأي سؤال تاني أنا موجود على طول.";

const LONG_EN =
  "Sure, here is the full picture. The classic wallet is made from full-grain leather " +
  "that is cut, stitched and burnished by hand in a small workshop. It has eight card " +
  "slots, two note compartments and a hidden pocket for coins, and it measures eleven by " +
  "eight by two centimetres. Every order is packed in a black gift box with a one year " +
  "warranty card, shipping takes two to four working days anywhere in Egypt, you pay on " +
  "delivery, and name embossing is free when the order is placed before Thursday.";

const UNBROKEN =
  "SupercalifragilisticexpialidociousSupercalifragilisticexpialidociousSupercalifragilisticexpialidocious" +
  "https://altofanbrand.github.io/wallet.html?utm_source=whatsapp&utm_medium=message&utm_campaign=winter2026";

const QUESTIONS = [
  { label: "long-arabic", text: "ممكن تحكيلي بالتفصيل الممل عن الخامة والتصنيع والتغليف والضمان؟" },
  { label: "long-english", text: "Can you tell me in detail about the leather, the making and the packaging?" },
  { label: "unbroken", text: UNBROKEN }
];

/* ----------------------------- CDP client ----------------------------- */

class CDP {
  constructor(ws) {
    this.ws = ws;
    this.id = 0;
    this.pending = new Map();
    this.listeners = new Map();
    ws.addEventListener("message", (ev) => {
      let msg;
      try { msg = JSON.parse(ev.data); } catch { return; }
      if (msg.id && this.pending.has(msg.id)) {
        const { resolve, reject } = this.pending.get(msg.id);
        this.pending.delete(msg.id);
        if (msg.error) reject(new Error(msg.method + ": " + JSON.stringify(msg.error)));
        else resolve(msg.result);
        return;
      }
      if (msg.method) {
        const key = msg.method + "|" + (msg.sessionId || "");
        const set = this.listeners.get(key);
        if (set) for (const fn of set) fn(msg.params);
      }
    });
  }
  send(method, params = {}, sessionId) {
    const id = ++this.id;
    const payload = { id, method, params };
    if (sessionId) payload.sessionId = sessionId;
    this.ws.send(JSON.stringify(payload));
    return new Promise((resolve, reject) => {
      this.pending.set(id, { resolve, reject });
      setTimeout(() => {
        if (this.pending.has(id)) {
          this.pending.delete(id);
          reject(new Error("timeout: " + method));
        }
      }, 30000);
    });
  }
  on(method, sessionId, fn) {
    const key = method + "|" + (sessionId || "");
    if (!this.listeners.has(key)) this.listeners.set(key, new Set());
    this.listeners.get(key).add(fn);
  }
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/* --------------------------- browser boot ---------------------------- */

async function launch() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "ta-guard-"));
  const proc = spawn(CHROME, [
    "--headless=new",
    "--remote-debugging-port=0",
    "--user-data-dir=" + dir,
    "--no-first-run",
    "--no-default-browser-check",
    "--disable-gpu",
    "--hide-scrollbars",
    "--disable-dev-shm-usage",
    "--no-sandbox",
    "--force-device-scale-factor=1",
    "about:blank"
  ], { stdio: ["ignore", "ignore", "pipe"] });

  const portFile = path.join(dir, "DevToolsActivePort");
  let raw = null;
  for (let i = 0; i < 200; i++) {
    if (fs.existsSync(portFile)) {
      raw = fs.readFileSync(portFile, "utf8").split("\n");
      if (raw[0] && raw[1]) break;
    }
    await sleep(100);
  }
  if (!raw || !raw[0]) throw new Error("chrome did not start (no DevToolsActivePort)");

  const port = raw[0].trim();
  const wsPath = raw[1].trim();
  const ws = new WebSocket(`ws://127.0.0.1:${port}${wsPath}`);
  await new Promise((resolve, reject) => {
    ws.addEventListener("open", resolve, { once: true });
    ws.addEventListener("error", () => reject(new Error("cannot connect to chrome")), { once: true });
  });
  const cdp = new CDP(ws);
  const { targetId } = await cdp.send("Target.createTarget", { url: "about:blank" });
  const { sessionId } = await cdp.send("Target.attachToTarget", { targetId, flatten: true });
  await cdp.send("Page.enable", {}, sessionId);
  await cdp.send("Runtime.enable", {}, sessionId);

  // Hard block on the assistant's worker: the browser never reaches the network
  // for it, whatever the page's JavaScript does. This is what keeps a test run
  // from ever messaging the owner.
  cdp.on("Fetch.requestPaused", sessionId, (params) => {
    const body = Buffer.from(JSON.stringify({ answer: LONG_AR })).toString("base64");
    cdp.send("Fetch.fulfillRequest", {
      requestId: params.requestId,
      responseCode: 200,
      responseHeaders: [
        { name: "Content-Type", value: "application/json" },
        { name: "Access-Control-Allow-Origin", value: "*" }
      ],
      body
    }, sessionId).catch(() => {});
  });
  await cdp.send("Fetch.enable", {
    patterns: [{ urlPattern: "*workers.dev*", requestStage: "Request" }]
  }, sessionId);

  // Belt and braces: the page-level stub, installed before any page script runs.
  await cdp.send("Page.addScriptToEvaluateOnNewDocument", { source: STUB }, sessionId);

  return { cdp, sessionId, proc, dir };
}

async function evaluate(cdp, sessionId, expression) {
  const res = await cdp.send("Runtime.evaluate", {
    expression,
    returnByValue: true,
    awaitPromise: true
  }, sessionId);
  if (res.exceptionDetails) {
    throw new Error("page error: " + (res.exceptionDetails.exception?.description || res.exceptionDetails.text));
  }
  return res.result.value;
}

async function waitFor(cdp, sessionId, expression, ms = 15000) {
  const until = Date.now() + ms;
  while (Date.now() < until) {
    try { if (await evaluate(cdp, sessionId, expression)) return true; } catch { /* page not ready */ }
    await sleep(100);
  }
  return false;
}

/* ---------------------------- the audit ------------------------------ */

const AUDIT = (() => {
  const script = `
(() => {
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const TOL = 1;

  function describe(el) {
    let s = el.tagName.toLowerCase();
    if (el.id) s += "#" + el.id;
    if (el.className && typeof el.className === "string") {
      s += "." + el.className.trim().split(/\\s+/).slice(0, 3).join(".");
    }
    return s;
  }
  function visible(el) {
    const cs = getComputedStyle(el);
    if (cs.display === "none" || cs.visibility === "hidden") return false;
    const r = el.getBoundingClientRect();
    return r.width > 0 || r.height > 0;
  }
  // content clipped by an ancestor (the shipping marquee, the lightbox) cannot
  // widen the page, so it is not an overflow offender
  function clipped(el) {
    let p = el.parentElement;
    while (p && p !== document.body) {
      const cs = getComputedStyle(p);
      if (/hidden|clip|auto|scroll/.test(cs.overflowX)) return true;
      p = p.parentElement;
    }
    return false;
  }

  const offenders = [];
  const all = document.querySelectorAll("body *");
  for (const el of all) {
    if (!visible(el)) continue;
    const r = el.getBoundingClientRect();
    if (r.right > vw + TOL || r.left < -TOL) {
      if (clipped(el)) continue;
      offenders.push({
        el: describe(el),
        left: Math.round(r.left),
        right: Math.round(r.right),
        width: Math.round(r.width),
        text: (el.textContent || "").trim().slice(0, 40)
      });
    }
  }

  const panel = document.getElementById("ta-panel");
  const panelBox = panel ? panel.getBoundingClientRect() : null;
  const panelProblems = [];

  if (!panel) {
    panelProblems.push({ el: "#ta-panel", problem: "assistant panel missing" });
  } else {
    if (panelBox.right > vw + TOL || panelBox.left < -TOL) {
      panelProblems.push({ el: "#ta-panel", problem: "panel outside viewport",
        left: Math.round(panelBox.left), right: Math.round(panelBox.right) });
    }
    if (panelBox.width > vw + TOL) {
      panelProblems.push({ el: "#ta-panel", problem: "panel wider than viewport",
        width: Math.round(panelBox.width) });
    }
    // every bubble / chip / action inside the panel must fit inside it
    for (const el of panel.querySelectorAll(".ta-msg, .ta-chip, .ta-act, .ta-typing")) {
      if (!visible(el)) continue;
      const r = el.getBoundingClientRect();
      if (r.left < panelBox.left - TOL || r.right > panelBox.right + TOL) {
        panelProblems.push({ el: describe(el), problem: "child outside panel",
          left: Math.round(r.left), right: Math.round(r.right),
          panelLeft: Math.round(panelBox.left), panelRight: Math.round(panelBox.right),
          text: (el.textContent || "").trim().slice(0, 40) });
      }
      if (el.scrollWidth > el.clientWidth + TOL) {
        panelProblems.push({ el: describe(el), problem: "content scrolls sideways inside",
          scrollWidth: el.scrollWidth, clientWidth: el.clientWidth,
          text: (el.textContent || "").trim().slice(0, 40) });
      }
    }
    // the list must scroll in its own box, never widen the panel
    const list = panel.querySelector(".ta-msgs");
    if (list && list.scrollWidth > list.clientWidth + TOL) {
      panelProblems.push({ el: ".ta-msgs", problem: "message list scrolls sideways",
        scrollWidth: list.scrollWidth, clientWidth: list.clientWidth });
    }
    if (panelBox.height > vh + TOL || panelBox.bottom > vh + TOL) {
      panelProblems.push({ el: "#ta-panel", problem: "panel taller than viewport",
        height: Math.round(panelBox.height), bottom: Math.round(panelBox.bottom) });
    }
  }

  // the controls that were being pushed off-screen must all be fully visible
  const controls = [];
  for (const sel of [".ta-close", ".ta-toggle", ".ta-send", "#ta-input"]) {
    const c = document.querySelector(sel);
    if (!c) { controls.push({ el: sel, problem: "missing" }); continue; }
    const cr = c.getBoundingClientRect();
    if (cr.left < -TOL || cr.right > vw + TOL) {
      controls.push({ el: sel, problem: "control outside viewport",
        left: Math.round(cr.left), right: Math.round(cr.right) });
    }
  }

  return {
    innerWidth: vw,
    controls,
    controlProblemCount: controls.length,
    innerHeight: vh,
    scrollWidth: document.documentElement.scrollWidth,
    bodyScrollWidth: document.body.scrollWidth,
    bubbles: panel ? panel.querySelectorAll(".ta-msg").length : 0,
    offenders: offenders.slice(0, 12),
    offenderCount: offenders.length,
    panelProblems: panelProblems.slice(0, 12),
    panelProblemCount: panelProblems.length
  };
})()`;
  return script;
})();

/* ------------------------- page-level helpers ------------------------ */

// Stub the assistant's network call: no model, no worker, no Telegram.
const STUB = `
(() => {
  window.__stubCalls = 0;
  const real = window.fetch;
  window.fetch = function (input, init) {
    const url = typeof input === "string" ? input : (input && input.url) || "";
    if (url.indexOf("/chat") !== -1 || url.indexOf("workers.dev") !== -1) {
      window.__stubCalls++;
      const long =
        "بص يا سيدي، المحفظة الكلاسيك عندنا معمولة من جلد طبيعي مدبوغ يدوي في ورشة صغيرة، وفيها جيوب كتير للكروت والفلوس، والمقاسات ١١ في ٨ في ٢ سنتيمتر، وبتتغلف في علبة كرتون أسود وفيها شهادة ضمان سنة كاملة على الخياطة، والتوصيل بياخد من يومين لأربعة أيام في أي مكان في مصر، والدفع عند الاستلام، ولو حابب نعملك نقش بالاسم على الجلد بنعمله مجانًا لو طلبت قبل يوم الخميس، وأي سؤال تاني أنا موجود على طول.";
      return Promise.resolve(new Response(JSON.stringify({ answer: long }), {
        status: 200, headers: { "Content-Type": "application/json" }
      }));
    }
    return real.apply(this, arguments);
  };
})();
`;

async function runCase(cdp, sessionId, page, vp) {
  let rel = page.path;
  if (BASE.startsWith("file://") && rel === "/") rel = "/index.html";
  const url = BASE + rel + (BASE.startsWith("http") ? "?guard=" + Date.now() : "");
  await cdp.send("Emulation.setDeviceMetricsOverride", {
    width: vp.w, height: vp.h, deviceScaleFactor: 2, mobile: true
  }, sessionId);
  await cdp.send("Emulation.setTouchEmulationEnabled", { enabled: true, maxTouchPoints: 5 }, sessionId);

  // fresh start every case: no carried-over chat history
  const origin = BASE.startsWith("file://") ? "file://" : new URL(BASE).origin;
  await cdp.send("Storage.clearDataForOrigin", { origin, storageTypes: "local_storage" }, sessionId)
    .catch(() => {});

  if (INJECT) {
    await cdp.send("Page.addScriptToEvaluateOnNewDocument", {
      source: `(() => { const st = document.createElement("style"); st.textContent = ${JSON.stringify(INJECT)};
        document.addEventListener("DOMContentLoaded", () => document.head.appendChild(st)); })();`
    }, sessionId);
  }

  await cdp.send("Page.navigate", { url }, sessionId);
  const ready = await waitFor(cdp, sessionId,
    "document.readyState === 'complete' && !!document.querySelector('.ta-fab')", 20000);
  if (!ready) return { ok: false, errors: ["assistant never appeared (page did not finish loading)"], audit: null };

  // open the panel
  await evaluate(cdp, sessionId, "document.querySelector('.ta-fab').click()");
  const opened = await waitFor(cdp, sessionId,
    "!!document.getElementById('ta-panel') && document.getElementById('ta-panel').classList.contains('ta-open')", 4000);
  if (!opened) return { ok: false, errors: ["panel did not open"], audit: null };

  let stubCalls = 0;
  for (const q of QUESTIONS) {
    await evaluate(cdp, sessionId, `(() => {
      const i = document.getElementById('ta-input');
      i.value = ${JSON.stringify(q.text)};
      i.form.requestSubmit ? i.form.requestSubmit() : i.form.dispatchEvent(new Event('submit', {bubbles:true, cancelable:true}));
      return true;
    })()`);
    // wait until the typing indicator is gone again
    await waitFor(cdp, sessionId, "!document.querySelector('.ta-typing')", 8000);
    await sleep(120);
  }
  stubCalls = await evaluate(cdp, sessionId, "window.__stubCalls || 0");

  const audit = await evaluate(cdp, sessionId, AUDIT);
  const errors = [];
  if (audit.offenderCount > 0) errors.push(audit.offenderCount + " element(s) past the viewport edge");
  if (audit.scrollWidth > audit.innerWidth + 1) {
    errors.push("page scrollWidth " + audit.scrollWidth + " > innerWidth " + audit.innerWidth);
  }
  if (audit.bodyScrollWidth > audit.innerWidth + 1) {
    errors.push("body scrollWidth " + audit.bodyScrollWidth + " > innerWidth " + audit.innerWidth);
  }
  if (audit.panelProblemCount > 0) errors.push(audit.panelProblemCount + " panel problem(s)");
  if (audit.controlProblemCount > 0) errors.push(audit.controlProblemCount + " control(s) pushed outside the viewport");
  if (audit.bubbles < 6) {
    errors.push("only " + audit.bubbles + " bubbles rendered - the long answers were not exercised");
  }

  return { ok: errors.length === 0, errors, audit, stubCalls };
}

/* ------------------------------- main -------------------------------- */

const { cdp, sessionId, proc, dir } = await launch();
let failures = 0;
const rows = [];

try {
  for (const page of PAGES) {
    for (const vp of VIEWPORTS) {
      let result;
      try {
        result = await runCase(cdp, sessionId, page, vp);
      } catch (err) {
        result = { ok: false, errors: [String(err.message || err)], audit: null };
      }
      if (!result.ok) failures++;
      rows.push({ page: page.name, vp: vp.label, ...result });
      const mark = result.ok ? "PASS" : "FAIL";
      console.log(`\n${mark}  ${page.name}  ${vp.label}`);
      if (result.audit) {
        const a = result.audit;
        console.log(`      controls ok=${a.controlProblemCount === 0}`);
        console.log(`      innerWidth=${a.innerWidth} scrollWidth=${a.scrollWidth} bodyScroll=${a.bodyScrollWidth} bubbles=${a.bubbles} stubbed=${result.stubCalls || 0}`);
      }
      for (const e of result.errors) console.log("      ! " + e);
      if (result.audit) {
        for (const o of result.audit.offenders) {
          console.log(`      > ${o.el}  left=${o.left} right=${o.right} w=${o.width}  "${o.text}"`);
        }
        for (const c of result.audit.controls) {
          console.log(`      > ${c.el}  ${c.problem} ${JSON.stringify(c)}`);
        }
        for (const p of result.audit.panelProblems) {
          console.log(`      > ${p.el}  ${p.problem} ${JSON.stringify(p)}`);
        }
      }
    }
  }
} finally {
  try { proc.kill("SIGKILL"); } catch { /* already gone */ }
  try { fs.rmSync(dir, { recursive: true, force: true }); } catch { /* ignore */ }
}

const total = rows.length;
console.log(`\n${failures === 0 ? "PASS" : "FAIL"}  ${total - failures}/${total} cases clean` +
  (failures ? ` - ${failures} failing` : ""));
process.exit(failures === 0 ? 0 : 1);
