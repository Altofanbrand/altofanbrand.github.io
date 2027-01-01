#!/usr/bin/env node
/**
 * Altofan — live regression checklist.
 *
 *   node tools/check-site.mjs
 *
 * Runs against the deployed site (not the repo) and prints one PASS/FAIL line
 * per assertion. Exit code 0 = everything passed.
 *
 * Options
 *   --base <url>       site to test            (default https://altofanbrand.github.io)
 *   --only <name>      one page: home|wallet|card-holder
 *   --inject "<css>"   force CSS into the page (proves the layout checks catch a regression)
 *   --quick            skip the four phone widths, test at 390 only
 *
 * Environment
 *   TA_TESTKEY         the worker's silent-test key. Without it the live worker
 *                      price checks are reported as SKIP (they are the only ones
 *                      that need it). Never commit the key.
 *
 * Everything that could touch a real person is intercepted inside the browser:
 * the assistant's chat call is answered locally, the order form's Supabase insert
 * and its worker notification are captured and answered locally. No message is
 * sent to the owner and no order is created by a checklist run.
 */

import { spawn } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

/* ------------------------------- config ------------------------------- */

const argv = process.argv.slice(2);
const arg = (n, d) => {
  const i = argv.indexOf("--" + n);
  return i >= 0 && argv[i + 1] ? argv[i + 1] : d;
};
const BASE = (arg("base", "https://altofanbrand.github.io")).replace(/\/+$/, "");
const ONLY = arg("only", "");
const INJECT = arg("inject", "");
const QUICK = argv.includes("--quick");
const TESTKEY = process.env.TA_TESTKEY || "";
const CHROME = process.env.CHROME_BIN || "google-chrome";
const WORKER = "https://altofan-assistant.altofanbrand.workers.dev";
const WA_NUMBER = "201017886489";

const PAGES = [
  { name: "home", path: "/" },
  { name: "wallet", path: "/wallet.html" },
  { name: "card-holder", path: "/card-holder.html" }
].filter((p) => !ONLY || p.name === ONLY || p.name.includes(ONLY));

const VIEWPORTS = QUICK
  ? [{ w: 390, h: 844, label: "390x844" }]
  : [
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

const QUESTIONS = [
  { label: "long-arabic", text: "ممكن تحكيلي بالتفصيل الممل عن الخامة والتصنيع والتغليف والضمان؟" },
  { label: "long-english", text: "Can you tell me in detail about the leather, the making and the packaging?" },
  {
    label: "unbroken",
    text:
      "SupercalifragilisticexpialidociousSupercalifragilisticexpialidociousSupercalifragilisticexpialidocious" +
      "https://altofanbrand.github.io/wallet.html?utm_source=whatsapp&utm_medium=message&utm_campaign=winter2026"
  }
];

/* ------------------------------- results ------------------------------ */

const rows = [];
const record = (group, name, status, detail = "") => rows.push({ group, name, status, detail });
const pass = (g, n, d) => record(g, n, "PASS", d);
const fail = (g, n, d) => record(g, n, "FAIL", d);
const skip = (g, n, d) => record(g, n, "SKIP", d);
const assert = (g, n, cond, detail = "") => (cond ? pass(g, n, detail) : fail(g, n, detail));

/* ------------------------------ http bits ----------------------------- */

async function get(url, opts = {}) {
  const res = await fetch(url, { redirect: "follow", ...opts });
  const body = await res.text();
  return { status: res.status, type: res.headers.get("content-type") || "", body, res };
}

function metaMap(html) {
  const map = {};
  const tags = html.match(/<meta\b[^>]*>/gi) || [];
  for (const tag of tags) {
    const key = /(?:property|name)\s*=\s*["']([^"']+)["']/i.exec(tag);
    const val = /content\s*=\s*["']([^"']*)["']/i.exec(tag);
    if (key && val) map[key[1].toLowerCase()] = val[1];
  }
  const links = html.match(/<link\b[^>]*>/gi) || [];
  map.__icons = links.filter((l) => /rel\s*=\s*["'][^"']*icon/i.test(l));
  return map;
}

/* ----------------------------- CDP plumbing --------------------------- */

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
        if (msg.error) reject(new Error(JSON.stringify(msg.error)));
        else resolve(msg.result);
        return;
      }
      if (msg.method) {
        const set = this.listeners.get(msg.method + "|" + (msg.sessionId || ""));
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

const captured = { order: [], supabase: [], chat: 0, mode: "" };

async function launch() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "ta-check-"));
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
  let lines = null;
  for (let i = 0; i < 200; i++) {
    if (fs.existsSync(portFile)) {
      lines = fs.readFileSync(portFile, "utf8").split("\n");
      if (lines[0] && lines[1]) break;
    }
    await sleep(100);
  }
  if (!lines || !lines[0]) throw new Error("chrome did not start");

  const ws = new WebSocket(`ws://127.0.0.1:${lines[0].trim()}${lines[1].trim()}`);
  await new Promise((resolve, reject) => {
    ws.addEventListener("open", resolve, { once: true });
    ws.addEventListener("error", () => reject(new Error("cannot reach chrome")), { once: true });
  });
  const cdp = new CDP(ws);
  const { targetId } = await cdp.send("Target.createTarget", { url: "about:blank" });
  const { sessionId } = await cdp.send("Target.attachToTarget", { targetId, flatten: true });
  await cdp.send("Page.enable", {}, sessionId);
  await cdp.send("Runtime.enable", {}, sessionId);

  // every outbound call the site makes to the worker or Supabase is answered here,
  // so a checklist run can never message the owner or create an order
  cdp.on("Fetch.requestPaused", sessionId, (p) => {
    const url = p.request.url;
    const finish = (code, obj) =>
      cdp.send("Fetch.fulfillRequest", {
        requestId: p.requestId,
        responseCode: code,
        responseHeaders: [
          { name: "Content-Type", value: "application/json" },
          { name: "Access-Control-Allow-Origin", value: "*" }
        ],
        body: Buffer.from(JSON.stringify(obj)).toString("base64")
      }, sessionId).catch(() => {});

    if (p.request.method === "OPTIONS") {
      return cdp.send("Fetch.fulfillRequest", {
        requestId: p.requestId,
        responseCode: 204,
        responseHeaders: [
          { name: "Access-Control-Allow-Origin", value: "*" },
          { name: "Access-Control-Allow-Methods", value: "POST, GET, OPTIONS" },
          { name: "Access-Control-Allow-Headers", value: "*" },
          { name: "Access-Control-Max-Age", value: "0" }
        ],
        body: ""
      }, sessionId).catch(() => {});
    }
    if (url.indexOf("supabase.co") !== -1) {
      captured.supabase.push({ url, method: p.request.method, body: p.request.postData || "" });
      return finish(201, { ok: true });
    }
    if (/\/order(\?|$)/.test(url)) {
      captured.order.push({ url, method: p.request.method, body: p.request.postData || "" });
      return finish(200, { ok: true });
    }
    captured.chat++;
    if (captured.mode === "limited") return finish(200, { answer: null, limited: true });
    return finish(200, { answer: LONG_AR });
  });
  await cdp.send("Fetch.enable", {
    patterns: [
      { urlPattern: "*workers.dev*", requestStage: "Request" },
      { urlPattern: "*supabase.co*", requestStage: "Request" }
    ]
  }, sessionId);

  return { cdp, sessionId, proc, dir };
}

async function evaluate(cdp, sessionId, expression) {
  const res = await cdp.send("Runtime.evaluate", { expression, returnByValue: true, awaitPromise: true }, sessionId);
  if (res.exceptionDetails) {
    throw new Error(res.exceptionDetails.exception?.description || res.exceptionDetails.text || "page error");
  }
  return res.result.value;
}

async function waitFor(cdp, sessionId, expression, ms = 15000) {
  const until = Date.now() + ms;
  while (Date.now() < until) {
    try { if (await evaluate(cdp, sessionId, expression)) return true; } catch { /* not ready */ }
    await sleep(100);
  }
  return false;
}

async function openPage(cdp, sessionId, page, vp) {
  await cdp.send("Emulation.setDeviceMetricsOverride", {
    width: vp.w, height: vp.h, deviceScaleFactor: 2, mobile: true
  }, sessionId);
  await cdp.send("Emulation.setTouchEmulationEnabled", { enabled: true, maxTouchPoints: 5 }, sessionId);
  await cdp.send("Storage.clearDataForOrigin", {
    origin: BASE.startsWith("file://") ? "file://" : new URL(BASE).origin,
    storageTypes: "local_storage"
  }, sessionId).catch(() => {});
  if (INJECT) {
    await cdp.send("Page.addScriptToEvaluateOnNewDocument", {
      source: `(() => { const st = document.createElement("style"); st.textContent = ${JSON.stringify(INJECT)};
        document.addEventListener("DOMContentLoaded", () => document.head.appendChild(st)); })();`
    }, sessionId);
  }
  const rel = BASE.startsWith("file://") && page.path === "/" ? "/index.html" : page.path;
  const url = BASE + rel + (BASE.startsWith("http") ? "?chk=" + Date.now() : "");
  await cdp.send("Page.navigate", { url }, sessionId);
  return waitFor(cdp, sessionId, "document.readyState === 'complete' && !!document.querySelector('.ta-fab')", 20000);
}

/* --------------------------- the layout audit ------------------------- */

const LAYOUT_AUDIT = `
(() => {
  const vw = window.innerWidth, vh = window.innerHeight, TOL = 1;
  const desc = (el) => {
    let s = el.tagName.toLowerCase();
    if (el.id) s += "#" + el.id;
    if (el.className && typeof el.className === "string") s += "." + el.className.trim().split(/\\s+/).slice(0,3).join(".");
    return s;
  };
  const vis = (el) => {
    const cs = getComputedStyle(el);
    if (cs.display === "none" || cs.visibility === "hidden") return false;
    const r = el.getBoundingClientRect();
    return r.width > 0 || r.height > 0;
  };
  const clipped = (el) => {
    let p = el.parentElement;
    while (p && p !== document.body) {
      const cs = getComputedStyle(p);
      if (/hidden|clip|auto|scroll/.test(cs.overflowX)) return true;
      p = p.parentElement;
    }
    return false;
  };
  const offenders = [];
  for (const el of document.querySelectorAll("body *")) {
    if (!vis(el)) continue;
    const r = el.getBoundingClientRect();
    if ((r.right > vw + TOL || r.left < -TOL) && !clipped(el)) {
      offenders.push({ el: desc(el), left: Math.round(r.left), right: Math.round(r.right), w: Math.round(r.width) });
    }
  }
  const controls = [];
  for (const sel of [".ta-close", ".ta-toggle", ".ta-send", "#ta-input"]) {
    const c = document.querySelector(sel);
    if (!c) { controls.push({ el: sel, problem: "missing" }); continue; }
    const r = c.getBoundingClientRect();
    if (r.left < -TOL || r.right > vw + TOL) {
      controls.push({ el: sel, problem: "outside viewport", left: Math.round(r.left), right: Math.round(r.right) });
    }
  }
  const panel = document.getElementById("ta-panel");
  const problems = [];
  if (!panel) problems.push({ el: "#ta-panel", problem: "missing" });
  else {
    const pr = panel.getBoundingClientRect();
    if (pr.left < -TOL || pr.right > vw + TOL || pr.width > vw + TOL) {
      problems.push({ el: "#ta-panel", problem: "outside viewport", left: Math.round(pr.left), right: Math.round(pr.right), w: Math.round(pr.width) });
    }
    for (const el of panel.querySelectorAll(".ta-msg,.ta-chip,.ta-act,.ta-typing")) {
      if (!vis(el)) continue;
      const r = el.getBoundingClientRect();
      if (r.left < pr.left - TOL || r.right > pr.right + TOL) {
        problems.push({ el: desc(el), problem: "outside panel", left: Math.round(r.left), right: Math.round(r.right) });
      }
      if (el.scrollWidth > el.clientWidth + TOL) {
        problems.push({ el: desc(el), problem: "scrolls sideways", sw: el.scrollWidth, cw: el.clientWidth });
      }
    }
    const list = panel.querySelector(".ta-msgs");
    if (list && list.scrollWidth > list.clientWidth + TOL) {
      problems.push({ el: ".ta-msgs", problem: "list scrolls sideways", sw: list.scrollWidth, cw: list.clientWidth });
    }
    if (pr.bottom > vh + TOL) problems.push({ el: "#ta-panel", problem: "below the screen", bottom: Math.round(pr.bottom), vh });
  }
  return {
    innerWidth: vw, scrollWidth: document.documentElement.scrollWidth, bodyScrollWidth: document.body.scrollWidth,
    bubbles: panel ? panel.querySelectorAll(".ta-msg").length : 0,
    offenders, controls, problems
  };
})()`;

/* ------------------------------- sections ----------------------------- */

async function checkStatic() {
  const g = "1-2 link preview + favicons";
  for (const page of PAGES) {
    const rel = page.path === "/" ? "/" : page.path;
    const r = await get(BASE + rel + (BASE.startsWith("http") ? "?s=" + Date.now() : ""));
    if (r.status !== 200) { fail(g, page.name + " page loads", "HTTP " + r.status); continue; }
    pass(g, page.name + " page loads", "HTTP 200, " + r.body.length + " bytes");
    const m = metaMap(r.body);
    assert(g, page.name + " og:title", !!m["og:title"], m["og:title"] || "missing");
    assert(g, page.name + " og:description", !!m["og:description"], (m["og:description"] || "missing").slice(0, 60));
    const img = m["og:image"] || "";
    assert(g, page.name + " og:image is absolute https", /^https:\/\//.test(img), img || "missing");
    assert(g, page.name + " og:image:type", /^image\//.test(m["og:image:type"] || ""), m["og:image:type"] || "missing");
    assert(g, page.name + " og:image:width/height",
      m["og:image:width"] === "1200" && m["og:image:height"] === "630",
      (m["og:image:width"] || "?") + "x" + (m["og:image:height"] || "?"));
    assert(g, page.name + " twitter:card", (m["twitter:card"] || "") === "summary_large_image", m["twitter:card"] || "missing");
    assert(g, page.name + " twitter:image absolute", /^https:\/\//.test(m["twitter:image"] || ""), m["twitter:image"] || "missing");
    if (/^https:\/\//.test(img)) {
      const ir = await get(img, { method: "GET" });
      const bytes = Number(ir.res.headers.get("content-length") || 0) || Buffer.byteLength(ir.body, "utf8");
      assert(g, page.name + " og:image downloads", ir.status === 200 && /^image\//.test(ir.type),
        ir.status + " " + ir.type);
      assert(g, page.name + " og:image under 300KB (WhatsApp)", bytes < 300 * 1024, Math.round(bytes / 1024) + " KB");
    }
    assert(g, page.name + " icons declared", (m.__icons || []).length >= 3, (m.__icons || []).length + " icon links");
  }
  for (const f of ["/favicon.ico", "/favicon-32.png", "/apple-touch-icon.png", "/icon-192.png"]) {
    const r = await get(BASE + f);
    assert(g, "favicon " + f, r.status === 200 && /image|icon/i.test(r.type), r.status + " " + r.type);
  }
}

async function checkWorker() {
  const g = "5 prices + 8 order endpoint (worker, silent)";
  const r = await get(WORKER + "/order", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({})
  });
  assert(g, "order endpoint alive and validating", r.status === 400 && /missing_name_or_phone/.test(r.body),
    r.status + " " + r.body.slice(0, 80));

  if (!TESTKEY) {
    skip(g, "worker price answers", "set TA_TESTKEY to run these without pinging the owner");
    return;
  }
  const ask = async (q) => {
    const res = await get(WORKER + "/chat", {
      method: "POST",
      headers: { "Content-Type": "application/json", "X-Test-Key": TESTKEY },
      body: JSON.stringify({ messages: [{ role: "user", content: q }], page: "/wallet.html", product: "wallet" })
    });
    let j = {};
    try { j = JSON.parse(res.body); } catch { /* not json */ }
    return String(j.answer || "");
  };
  const a1 = await ask("بكام المحفظة؟");
  assert(g, "worker: wallet price", /380/.test(a1), a1.slice(0, 90));
  const a2 = await ask("بكام الحاملة؟");
  assert(g, "worker: card holder price", /220/.test(a2), a2.slice(0, 90));
  const a3 = await ask("الشحن بكام؟");
  assert(g, "worker: shipping price", /40/.test(a3), a3.slice(0, 90));
  for (const [name, a] of [["wallet", a1], ["card holder", a2], ["shipping", a3]]) {
    assert(g, "worker: no stale price in " + name + " answer", !/449|280/.test(a), a.slice(0, 90));
  }
}

async function checkLayout(cdp, sessionId) {
  const g = "6 layout at phone widths";
  for (const page of PAGES) {
    for (const vp of VIEWPORTS) {
      const tag = page.name + " " + vp.label;
      const ready = await openPage(cdp, sessionId, page, vp);
      if (!ready) { fail(g, tag + " assistant loads", "page or assistant never appeared"); continue; }
      await evaluate(cdp, sessionId, "document.querySelector('.ta-fab').click()");
      const opened = await waitFor(cdp, sessionId,
        "document.getElementById('ta-panel').classList.contains('ta-open')", 4000);
      if (!opened) { fail(g, tag + " panel opens", "panel never opened"); continue; }
      for (const q of QUESTIONS) {
        await evaluate(cdp, sessionId, `(() => {
          const i = document.getElementById('ta-input');
          i.value = ${JSON.stringify(q.text)};
          i.form.requestSubmit ? i.form.requestSubmit() : i.form.dispatchEvent(new Event('submit', {bubbles:true, cancelable:true}));
          return true; })()`);
        await waitFor(cdp, sessionId, "!document.querySelector('.ta-typing')", 8000);
        await sleep(80);
      }
      const a = await evaluate(cdp, sessionId, LAYOUT_AUDIT);
      assert(g, tag + " scrollWidth == innerWidth", a.scrollWidth === a.innerWidth,
        "scrollWidth=" + a.scrollWidth + " innerWidth=" + a.innerWidth);
      assert(g, tag + " body scrollWidth == innerWidth", a.bodyScrollWidth === a.innerWidth,
        "body=" + a.bodyScrollWidth);
      assert(g, tag + " nothing past the viewport edge", a.offenders.length === 0,
        a.offenders.length ? JSON.stringify(a.offenders.slice(0, 3)) : "0 offenders");
      assert(g, tag + " close/EN/send/input inside", a.controls.length === 0,
        a.controls.length ? JSON.stringify(a.controls) : "all inside");
      assert(g, tag + " bubbles and chips inside the panel", a.problems.length === 0,
        a.problems.length ? JSON.stringify(a.problems.slice(0, 3)) : "all inside");
      assert(g, tag + " long answer rendered", a.bubbles >= 6, a.bubbles + " bubbles");
    }
  }
}

async function checkFunctional(cdp, sessionId) {
  const vp = { w: 390, h: 844, label: "390x844" };
  for (const page of PAGES) {
    const g = "3-4-7-8 " + page.name;

    // --- assistant + whatsapp + chips + toggle ---
    if (!(await openPage(cdp, sessionId, page, vp))) {
      fail(g, page.name + " page loads", "assistant never appeared");
      continue;
    }
    const wa = await evaluate(cdp, sessionId,
      "(() => { const a = document.querySelector('.ta-wa'); return a ? a.getAttribute('href') : ''; })()");
    assert(g, "whatsapp button present", !!wa && wa.indexOf(WA_NUMBER) !== -1, wa ? wa.slice(0, 60) : "missing");

    // every image on the page is a real file that loaded
    await evaluate(cdp, sessionId, "window.scrollTo(0, document.body.scrollHeight)");
    await sleep(900);
    const imgs = await evaluate(cdp, sessionId, `(() => {
      const out = [];
      for (const im of document.querySelectorAll("img")) {
        if (im.id === "ta-lb-img" || im.closest("#ta-lb")) continue;
        out.push({ src: (im.getAttribute("src") || "").split("/").pop(), w: im.naturalWidth, h: im.naturalHeight });
      }
      return out; })()`);
    const broken = imgs.filter((i) => !i.w || !i.h);
    assert(g, "all " + imgs.length + " images load", broken.length === 0,
      broken.length ? JSON.stringify(broken.slice(0, 3)) : "all loaded");
    assert(g, "photos are real files, not inline data", imgs.every((i) => i.src && i.src.indexOf("data:") !== 0),
      imgs.length + " img tags");

    // photo viewer opens full screen and closes
    const hasViewer = await evaluate(cdp, sessionId, "!!document.querySelector('a.photo-link')");
    if (!hasViewer) {
      skip(g, "photo viewer opens", "this page has no in-page viewer; its photos link to the product pages");
      skip(g, "photo viewer covers the screen", "no viewer on this page");
    } else {
      const viewer = await evaluate(cdp, sessionId, `(() => {
        const link = document.querySelector("a.photo-link");
        link.click();
        const lb = document.getElementById("ta-lb");
        const open = !!lb && !lb.hasAttribute("hidden");
        const pic = document.getElementById("ta-lb-img");
        const box = lb ? lb.getBoundingClientRect() : null;
        const shown = pic ? pic.getBoundingClientRect() : null;
        const loaded = !!pic && pic.naturalWidth > 0;
        const full = box ? (box.width >= window.innerWidth - 2 && box.height >= window.innerHeight - 2) : false;
        const inside = shown && box ? (shown.left >= box.left - 1 && shown.right <= box.right + 1) : false;
        return { open, loaded, full, inside, picW: shown ? Math.round(shown.width) : 0,
                 picH: shown ? Math.round(shown.height) : 0, vw: window.innerWidth, vh: window.innerHeight };
      })()`);
      assert(g, "photo viewer opens", !!viewer.open, JSON.stringify(viewer));
      assert(g, "photo viewer shows the photo", !!viewer.loaded && !!viewer.inside, JSON.stringify(viewer));
      assert(g, "photo viewer covers the screen", !!viewer.full, JSON.stringify(viewer));
    }
    await evaluate(cdp, sessionId, "(() => { const x = document.querySelector('.ta-lb-x'); if (x) x.click(); })()");
    const closed = await evaluate(cdp, sessionId,
      "(() => { const lb = document.getElementById('ta-lb'); return !lb || lb.hasAttribute('hidden'); })()");
    assert(g, "photo viewer closes", !!closed, closed ? "closed" : "still open");

    // assistant panel: opens, welcome, chips, collapse and restore, language toggle
    await evaluate(cdp, sessionId, "document.querySelector('.ta-fab').click()");
    const opened = await waitFor(cdp, sessionId,
      "document.getElementById('ta-panel').classList.contains('ta-open')", 4000);
    assert(g, "assistant opens", !!opened, opened ? "panel open" : "panel did not open");
    const welcome = await evaluate(cdp, sessionId,
      "(() => { const b = document.querySelector('#ta-panel .ta-msg-b'); return b ? b.textContent.trim().length : 0; })()");
    assert(g, "welcome message shows", welcome > 10, welcome + " chars");
    const welcomeTxt = await evaluate(cdp, sessionId,
      `(() => { const b = document.querySelector("#ta-panel .ta-msg-b"); return b ? b.textContent.trim() : ""; })()`);
    assert(g, "the welcome asks one light taste question",
      /الكلاسيك ولا الترندي/.test(welcomeTxt), welcomeTxt.slice(0, 120));

    const chipInfo = await evaluate(cdp, sessionId, `(() => {
      const chips = document.querySelectorAll("#ta-panel .ta-chips .ta-chip");
      return { count: chips.length, hasX: !!document.querySelector("#ta-panel .ta-chips .ta-chips-x") }; })()`);
    assert(g, "suggestion chips render", chipInfo.count >= 2, chipInfo.count + " chips");
    assert(g, "chips have a collapse button", !!chipInfo.hasX, chipInfo.hasX ? "yes" : "missing");
    const collapsed = await evaluate(cdp, sessionId, `(() => {
      document.querySelector("#ta-panel .ta-chips .ta-chips-x").click();
      const row = document.querySelector("#ta-panel .ta-chips");
      const show = document.querySelector("#ta-panel .ta-chips-show");
      return { chipsHidden: getComputedStyle(row).display === "none",
               restoreShown: show && getComputedStyle(show).display !== "none" }; })()`);
    assert(g, "chips collapse", !!collapsed.chipsHidden, JSON.stringify(collapsed));
    assert(g, "restore button appears", !!collapsed.restoreShown, JSON.stringify(collapsed));
    const restored = await evaluate(cdp, sessionId, `(() => {
      document.querySelector("#ta-panel .ta-chips-show button").click();
      const row = document.querySelector("#ta-panel .ta-chips");
      return getComputedStyle(row).display !== "none"; })()`);
    assert(g, "chips come back", !!restored, restored ? "visible" : "still hidden");
    const toggled = await evaluate(cdp, sessionId, `(() => {
      document.querySelector("#ta-panel .ta-toggle").click();
      const ph = document.getElementById("ta-input").placeholder;
      document.querySelector("#ta-panel .ta-toggle").click();
      return { ph, back: document.getElementById("ta-input").placeholder }; })()`);
    assert(g, "AR/EN toggle switches the input", /Type your question/.test(toggled.ph || ""),
      JSON.stringify(toggled));

    // ---- ordering flow: never ask "which one" twice, never ask it on a product page ----
    const lastBot = `(() => { const m = document.querySelectorAll("#ta-panel .ta-msg-b");
      return m.length ? m[m.length - 1].textContent.trim() : ""; })()`;
    const sayIt = async (t) => {
      await evaluate(cdp, sessionId, `(() => { const i = document.getElementById('ta-input');
        i.value = ${JSON.stringify(t)}; i.form.requestSubmit(); return true; })()`);
      await sleep(950);
      return evaluate(cdp, sessionId, lastBot);
    };

    const taste = await sayIt("بحب الكلاسيك");
    assert(g, "a taste answer gets one recommendation",
      /أنسبلك/.test(taste) && !/هبعته لصاحب البراند/.test(taste), taste.slice(0, 130));
    assert(g, "the recommendation names one product only",
      (/المحفظة/.test(taste) && !/حاملة الكروت أنسبلك/.test(taste)) || /حاملة الكروت/.test(taste), taste.slice(0, 130));

    const pockets = await sayIt("فيها كام جيب");
    assert(g, "a factual question beats the advice flow",
      /جيب/.test(pockets) && !/أنسبلك/.test(pockets), pockets.slice(0, 120));
    assert(g, "the pocket count is the real one",
      /[0-9]|ست|خمس/.test(pockets), pockets.slice(0, 120));

    if (page.name === "home") {
      const first = await sayIt("عايز أطلب");
      assert(g, "home: starting an order offers the two products",
        /المحفظة الكلاسيك ولا حاملة الكروت/.test(first), first.slice(0, 90));
      const afterAlias = await sayIt("الكرته");
      assert(g, "home: «الكرته» picks the card holder", /كام واحدة/.test(afterAlias), afterAlias.slice(0, 90));
      assert(g, "home: «الكرته» is never answered with a second which-one",
        !/أنهي واحد/.test(afterAlias), afterAlias.slice(0, 90));
    } else {
      const first = await sayIt("عايز أطلب");
      assert(g, page.name + ": an order never asks which product",
        !/أنهي واحد/.test(first), first.slice(0, 90));
      assert(g, page.name + ": an order goes straight to the quantity",
        /كام واحدة/.test(first), first.slice(0, 90));
    }

    // ---- "show me the card holder": a navigation request, never a handoff ----
    if (page.name === "wallet") {
      // leave any half-finished order first, then test the navigation intents
      const cancelled = await sayIt("إلغاء");
      assert(g, "an abandoned order can be cancelled", !/كام واحدة/.test(cancelled), cancelled.slice(0, 80));
      const showCard = await sayIt("تمم شوفي الكراته");
      assert(g, "«شوفي الكراته» is served, not handed off",
        !/هبعته لصاحب البراند/.test(showCard) && /حاملة الكروت/.test(showCard), showCard.slice(0, 100));
      const cardLink = await evaluate(cdp, sessionId, `(() => {
        const m = document.querySelectorAll("#ta-panel .ta-msg-b");
        const b = m[m.length - 1];
        const a = b ? b.querySelector("a") : null;
        return a ? a.getAttribute("href") : ""; })()`);
      assert(g, "«شوفي الكراته» links to the card holder page", /card-holder\.html/.test(cardLink), cardLink || "no link");

      const showWallet = await sayIt("وريني المحفظة");
      assert(g, "«وريني المحفظة» is served, not handed off",
        !/هبعته لصاحب البراند/.test(showWallet) && /المحفظة/.test(showWallet), showWallet.slice(0, 100));

      const showCard2 = await sayIt("عايز أشوف الحاملة");
      assert(g, "«عايز أشوف الحاملة» is served, not handed off",
        !/هبعته لصاحب البراند/.test(showCard2) && /حاملة الكروت/.test(showCard2), showCard2.slice(0, 100));

      const meta = await sayIt("انا عايز افهم انت روحت لصاحب البراند ايه");
      assert(g, "a question about the handoff is answered plainly",
        /صاحب البراند/.test(meta) && !/أناقة في جيبك/.test(meta), meta.slice(0, 110));
      assert(g, "the handoff explanation is not a brand blurb",
        !/موديلين|شوف المحفظة الكلاسيك/.test(meta), meta.slice(0, 110));
    }

    // a factual question mid-order must be answered, not swallowed by the order step
    if (page.name === "wallet") {
      await sayIt("عايز أطلب");
      const midOrder = await sayIt("فيها كام جيب");
      assert(g, "a factual question mid-order is answered",
        /جيب/.test(midOrder) && !/كام واحدة|اسمك إيه/.test(midOrder), midOrder.slice(0, 120));
      await sayIt("إلغاء");
    }

    // a visitor who hits the rate limit must get a line about themselves, never a
    // false claim that the owner cannot be reached
    if (page.name === "wallet") {
      captured.mode = "limited";
      await evaluate(cdp, sessionId, `(() => {
        const i = document.getElementById('ta-input');
        i.value = 'سؤال كتير';
        i.form.requestSubmit();
        return true; })()`);
      await waitFor(cdp, sessionId, "!document.querySelector('.ta-typing')", 8000);
      await sleep(250);
      const lastB = await evaluate(cdp, sessionId, `(() => {
        const m = document.querySelectorAll("#ta-panel .ta-msg-b");
        return m.length ? m[m.length - 1].textContent.trim() : ""; })()`);
      captured.mode = "";
      assert(g, "rate-limited visitor gets the soft line", /أسئلة كتير/.test(lastB), lastB.slice(0, 90));
      assert(g, "rate limit never blames the owner", !/مش عارف أوصل/.test(lastB), lastB.slice(0, 90));
    }

    // --- order form: Supabase insert + worker notification ---
    const hasForm = await evaluate(cdp, sessionId, "!!document.getElementById('order-form')");
    if (!hasForm) {
      skip(g, page.name + " order form", "no order form on this page");
      continue;
    }
    captured.order.length = 0;
    captured.supabase.length = 0;
    const sent = await evaluate(cdp, sessionId, `(() => {
      const f = document.getElementById("order-form");
      const set = (id, v) => { const el = document.getElementById(id); if (!el) return false; el.value = v;
        el.dispatchEvent(new Event("input", {bubbles:true})); el.dispatchEvent(new Event("change", {bubbles:true})); return true; };
      const a = set("of-name", "اختبار"); const b = set("of-phone", "01000000000");
      const c = set("of-gov", "القاهرة"); const d = set("of-address", "شارع الاختبار 1");
      f.requestSubmit ? f.requestSubmit() : f.dispatchEvent(new Event("submit", {bubbles:true, cancelable:true}));
      return { a, b, c, d }; })()`);
    await sleep(1800);
    const fields = sent && sent.a && sent.b && sent.c && sent.d;
    assert(g, "order form accepts the fields", !!fields, JSON.stringify(sent));
    const sb = captured.supabase[0];
    assert(g, "order posts to Supabase", !!sb, sb ? sb.method + " " + sb.url.slice(0, 70) : "no request captured");
    if (sb) {
      let body = {};
      try { body = JSON.parse(sb.body); } catch { /* keep empty */ }
      const row = Array.isArray(body) ? body[0] : body;
      assert(g, "Supabase row has name/phone", !!(row && row.name && row.phone), JSON.stringify(row || {}).slice(0, 120));
    }
    const od = captured.order[0];
    assert(g, "order notifies the worker", !!od, od ? od.method + " " + od.url.slice(0, 70) : "no request captured");
    if (od) {
      let body = {};
      try { body = JSON.parse(od.body); } catch { /* keep empty */ }
      assert(g, "notification carries name/phone/product", !!(body.name && body.phone && body.product),
        JSON.stringify(body).slice(0, 140));
      assert(g, "notification carries quantity/total", body.quantity !== undefined || body.total !== undefined,
        JSON.stringify(body).slice(0, 140));
    }
  }
}

/* -------------------------------- main -------------------------------- */

console.log(`Altofan regression checklist`);
console.log(`site: ${BASE}`);
console.log(`pages: ${PAGES.map((p) => p.name).join(", ")}`);
console.log(`widths: ${VIEWPORTS.map((v) => v.label).join(", ")}`);
console.log(`worker: ${WORKER}`);
console.log(`worker price checks: ${TESTKEY ? "on (silent test key)" : "SKIPPED (no TA_TESTKEY)"}`);
if (INJECT) console.log(`injected CSS: ${INJECT}`);
console.log("");

if (BASE.startsWith("http")) {
  await checkStatic();
  await checkWorker();
} else {
  skip("1-2-5-8 remote checks", "running against local files");
}

const { cdp, sessionId, proc, dir } = await launch();
try {
  await checkLayout(cdp, sessionId);
  await checkFunctional(cdp, sessionId);
} finally {
  try { proc.kill("SIGKILL"); } catch { /* gone */ }
  try { fs.rmSync(dir, { recursive: true, force: true }); } catch { /* ignore */ }
}

console.log("");
let group = "";
for (const r of rows) {
  if (r.group !== group) { group = r.group; console.log(`\n[${group}]`); }
  const line = `  ${r.status.padEnd(4)} ${r.name}` + (r.detail ? `  —  ${r.detail}` : "");
  console.log(line);
}

const failed = rows.filter((r) => r.status === "FAIL");
const passed = rows.filter((r) => r.status === "PASS").length;
const skipped = rows.filter((r) => r.status === "SKIP").length;
console.log("");
console.log(`${failed.length === 0 ? "ALL PASS" : "FAILURES"}  ${passed} passed, ${failed.length} failed, ${skipped} skipped, ${rows.length} checks`);
process.exit(failed.length === 0 ? 0 : 1);
