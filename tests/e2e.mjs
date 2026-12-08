// Loads the real unpacked extension in Chromium, runs onboarding with a pasted AI answer,
// then checks the new tab. Playwright is borrowed from another checkout: set PW to override.
// Usage: node tests/e2e.mjs [outDir]
import { createRequire } from "node:module";
import path from "node:path";
import os from "node:os";
import fs from "node:fs";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const ext = path.resolve(here, "..");
const out = process.argv[2] || fs.mkdtempSync(path.join(os.tmpdir(), "meanwhile-"));
fs.mkdirSync(out, { recursive: true });
const require = createRequire(process.env.PW || "/Users/m/Code/arca-website/package.json");
const { chromium } = require("playwright");

const reply = "Sure! Here is your timeline:\n```json\n" + JSON.stringify({
  name: "Alex", birthdate: "1998-12-01", sex: "male", estDeathAge: null,
  events: [
    { date: "2017-09", title: "Starts university" },
    { date: "2020-04", title: "Co-founds Acme", note: "First startup", major: true },
    { date: "2021-06", title: "Graduates" },
    { date: "2022-12", title: "Moves to San Francisco" },
    { date: "2024-09", title: "Co-founds Beta Labs", major: true },
    { date: "2026-05", title: "Joins Gamma as founding engineer", major: true },
    { date: "1990", title: "before I was born" },
  ],
}) + "\n```\nWant me to adjust anything?";

const ctx = await chromium.launchPersistentContext(fs.mkdtempSync(path.join(os.tmpdir(), "mw-profile-")), {
  headless: false,
  viewport: { width: 1440, height: 900 },
  args: ["--headless=new", "--disable-extensions-except=" + ext, "--load-extension=" + ext, "--mute-audio"],
});
const fail = (m) => { console.error("FAIL", m); process.exitCode = 1; };
try {
  let sw = ctx.serviceWorkers()[0] || (await ctx.waitForEvent("serviceworker", { timeout: 15000 }));
  const id = sw.url().split("/")[2];
  console.log("extension id", id);

  // onboarding auto-opens on install
  let ob;
  for (let i = 0; i < 40 && !ob; i++) {
    ob = ctx.pages().find((p) => p.url().includes("onboarding.html"));
    if (!ob) await new Promise((r) => setTimeout(r, 250));
  }
  if (!ob) { console.log("pages:", ctx.pages().map((p) => p.url())); throw new Error("onboarding never opened"); }
  await ob.waitForLoadState();
  if (!ob.url().includes("onboarding.html")) fail("onboarding did not open on install: " + ob.url());

  await ob.fill("#birthdate", "1998-12-01");
  const promptText = await ob.inputValue("#prompt-chat");
  if (!promptText.includes("My birthdate is 1998-12-01")) fail("prompt did not pick up birthdate");

  await ob.fill("#paste", "not json at all");
  if (!(await ob.textContent("#status")).includes("Not valid JSON")) fail("bad paste not reported");
  await ob.fill("#paste", reply);
  const st = await ob.textContent("#status");
  console.log("status:", st.replace(/\n/g, " | "));
  if (!st.includes("6 events")) fail("expected 6 valid events");
  await ob.screenshot({ path: path.join(out, "onboarding.png"), fullPage: true });

  await ob.click("#save");
  await ob.waitForTimeout(800);
  let nt = ctx.pages().find((p) => p.url().includes("newtab.html"));
  if (!nt) { nt = await ctx.newPage(); await nt.goto("chrome://newtab"); }
  await nt.waitForSelector("svg.chart", { timeout: 8000 });
  console.log("new tab url", nt.url());
  const panels = await nt.locator("svg.chart").count();
  console.log("panels", panels);
  if (panels !== 2) fail("expected two default comparisons");
  const charts = await nt.locator("svg.chart").evaluateAll(nodes => nodes.map(n => ({top:n.getBoundingClientRect().top,bottom:n.getBoundingClientRect().bottom})));
  if (charts[0].bottom > charts[1].top || charts[1].bottom > nt.viewportSize().height) fail("Stacked charts do not fit: " + JSON.stringify(charts));
  const age1 = await nt.textContent("#age");
  await nt.waitForTimeout(3300);
  const age2 = await nt.textContent("#age");
  if (age1 === age2) fail("age ticker not ticking");

  await nt.screenshot({ path: path.join(out, "newtab.png") });

  // tooltip on a their-lane major dot
  const dot = nt.locator("svg.chart").first().locator("g.ev:has(circle.dot.them.major) text.ttl").first();
  await dot.hover();
  await nt.waitForTimeout(200);
  const tipVisible = await nt.locator("#tip").isVisible();
  if (!tipVisible) fail("tooltip not shown");
  console.log("tooltip:", (await nt.locator("#tip").innerText()).replace(/\n/g, " | "));
  await nt.screenshot({ path: path.join(out, "newtab-tooltip.png") });

  // shuffle changes picks (at least renders again without error)
  await nt.click("#shuffle");
  await nt.waitForSelector("svg.chart");

  // settings: 1 comparison, reload
  await ob.bringToFront();
  await ob.selectOption("#count", "1");
  await ob.click("#saveSettings");
  await nt.reload();
  await nt.waitForSelector("svg.chart");
  if ((await nt.locator("svg.chart").count()) !== 1) fail("count=1 not applied");
  const seen = new Set();
  const size = await ob.locator('#people input').count();
  for (let i = 0; i < size + 1; i++) {
    const tab = await ctx.newPage();
    await tab.goto('chrome://newtab');
    const who = await tab.locator('.who').innerText();
    if (i === 0) await tab.evaluate(() => chrome.storage.local.remove('rotation'));
    else if (seen.has(who)) fail('Repeated before exhausting rotation: ' + who);
    else seen.add(who);
    if (who.includes('Brendan Foody')) await tab.screenshot({path:path.join(out,'foody.png')});
    await tab.close();
  }
  console.log('Distinct people in a full rotation:', seen.size);
  console.log(process.exitCode ? "E2E FAILED" : "E2E OK");
} catch (e) {
  fail(e.stack || e);
} finally {
  await ctx.close();
}
