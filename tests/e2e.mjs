// Loads the real unpacked extension in Chromium, runs onboarding with a pasted AI answer,
// then checks the new tab. Set PW to a package.json path to use an external Playwright install.
// Usage: node tests/e2e.mjs [outDir]
import { createRequire } from "node:module";
import path from "node:path";
import os from "node:os";
import fs from "node:fs";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
// Isolate fixture profiles from the user's unpacked installation.
const root = path.resolve(here, "..");
const fixture = fs.mkdtempSync(path.join(os.tmpdir(), "bynow-e2e-"));
const ext = path.join(fixture, "extension");
fs.cpSync(root, ext, { recursive:true, filter:p => !['.git','docs','tests','node_modules','profile.json','local-omissions.json'].includes(path.basename(p)) });
const out = process.argv[2] || fs.mkdtempSync(path.join(os.tmpdir(), "meanwhile-"));
fs.mkdirSync(out, { recursive: true });
const require = createRequire(process.env.PW || import.meta.url);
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

const ctx = await chromium.launchPersistentContext(path.join(fixture,"chrome"), {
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

  if (!(await ob.locator('#mode-agent').isVisible())) fail('Coding agent not default');
  const size = await ob.locator('#people input').count();
  if (size < 88 || await ob.locator('#people input:checked').count() !== size) fail('Incomplete default selection');
  await ob.click('[data-mode="chat"]');
  await ob.fill('#paste','not JSON');
  await ob.waitForFunction(() => document.querySelector('#status').textContent.includes('JSON'));
  await ob.fill('#paste',reply);
  await ob.waitForFunction(async () => (await chrome.storage.local.get('profile')).profile?.events.length === 6);
  const nt = await ctx.newPage(); await nt.goto('chrome://newtab');
  await nt.waitForSelector('.person-row');
  if (await nt.locator('.person-row.them').count() !== 4 || await nt.locator('.person-row.you').count() !== 1 || await nt.locator('.ruler').count() !== 1) fail('Expected one scale, one personal row and four comparisons at 900px');
  if (await nt.locator('text.sub, .mast, .cap').count()) fail('Secondary copy still visible');
  const age = await nt.textContent('#age');
  await nt.waitForFunction(old => document.querySelector('#age').textContent !== old,age,{timeout:1000});
  if (!/\.\d{10}$/.test(age)) fail('Age precision');
  await nt.screenshot({path:path.join(out,'newtab.png')});
  await nt.locator('.person-row.them text.ttl').first().hover();
  await nt.waitForSelector('#tip:not([hidden])');
  if (!(await nt.textContent('#tip')).includes('age')) fail('Missing age in detail');
  let previous = await nt.locator('.person-row.them .row-name').allTextContents();
  for (const [height,count] of [[1080,5],[800,3],[600,2],[1080,5]]) {
    await nt.setViewportSize({width:1280,height});
    await nt.waitForFunction(n => document.querySelectorAll('.person-row.them').length === n,count);
    const names = await nt.locator('.person-row.them .row-name').allTextContents();
    if (new Set(names).size !== count || previous.slice(0,Math.min(count,previous.length)).some((name,i) => name !== names[i])) fail('Resize replaced visible people');
    const box = await nt.locator('.chart').boundingBox();
    if (box.height + box.y > height) fail('Chart exceeds viewport at '+height);
    previous = names;
  }
  await ob.selectOption('#count','1');
  await ob.waitForFunction(async () => (await chrome.storage.local.get('settings')).settings?.count === 1);
  const seen = new Set();
  await nt.evaluate(() => chrome.storage.local.remove('rotation'));
  for (let i=0;i<size;i++) {
    await nt.reload(); await nt.waitForSelector('.person-row.them');
    const name = await nt.locator('.person-row.them .row-name').textContent();
    if (seen.has(name)) fail('Repeated '+name);
    seen.add(name);
  }
  console.log('Distinct people in a full rotation:',seen.size);
  // A three-person shortlist gives the documentation a reproducible comparison.
  await nt.evaluate(() => chrome.storage.local.set({settings:{count:3,layoutVersion:2,pinned:['larry-page','sabrina-gonzalez-pasterski','brendan-foody']}}));
  await nt.setViewportSize({width:1440,height:900});
  await nt.reload(); await nt.waitForSelector('.person-row.them');
  if (await nt.locator('.person-row.them').count() !== 3) fail('Selected shortlist did not render');
  await nt.screenshot({path:path.join(out,'shared-timeline.png')});
  await ob.reload(); await ob.click('#selection');
  await ob.click('#select-all');
  await ob.waitForFunction(async () => (await chrome.storage.local.get('settings')).settings?.pinned.length === 0);
  // Store installs import a user-selected file without an extension-root profile.
  const pick = data => ob.locator('#profile-file').setInputFiles({name:'profile.json', mimeType:'application/json', buffer:Buffer.from(data)});
  await pick('not JSON');
  await ob.waitForSelector('#status-file.bad');
  if ((await ob.evaluate(async () => (await chrome.storage.local.get('profile')).profile.name)) !== 'Alex') fail('Invalid file replaced the saved profile');
  await pick(JSON.stringify({name:'Picker fixture',birthdate:'1998-12-01',events:[{date:'2020',title:'Starts college'}]}));
  await ob.waitForFunction(() => document.querySelector('#profile-summary').textContent.includes('Picker fixture'));
  await nt.reload(); await nt.waitForSelector('.person-row.you[aria-label="Picker fixture"]');
  // A coding agent edits the unpacked extension's local file: import the change.
  const profile = JSON.parse(fs.readFileSync(path.join(ext,'sample/sample-profile.json'),'utf8'));
  profile.name = 'File fixture';
  fs.writeFileSync(path.join(ext,'profile.json'), JSON.stringify(profile));
  await nt.reload(); await nt.waitForSelector('.person-row.you[aria-label="File fixture"]');
  // Browser-only changes survive later tabs if the file has not changed.
  await nt.evaluate(async () => {const {profile} = await chrome.storage.local.get('profile'); profile.name='Edited fixture'; await chrome.storage.local.set({profile});});
  await nt.reload(); await nt.waitForSelector('.person-row.you[aria-label="Edited fixture"]');
  fs.writeFileSync(path.join(ext,'local-omissions.json'), JSON.stringify([{birthdate:profile.birthdate,date:profile.events[0].date,titleContains:profile.events[0].title}]));
  await nt.reload(); await nt.waitForSelector('.person-row');
  const after = await nt.evaluate(async () => (await chrome.storage.local.get('profile')).profile.events.length);
  if (after !== profile.events.length-1) fail('Local omission not applied');
  console.log(process.exitCode ? "E2E FAILED" : "E2E OK");
} catch (e) {
  fail(e.stack || e);
} finally {
  await ctx.close();
  fs.rmSync(fixture,{recursive:true,force:true});
}
