import {
  parseDate, ageAt, formatDate, formatAge, estDeathAge, normalizePerson, atAge, lastMajorAtAge, pickPeople, placeLabels, parseProfile,
} from "./lib/core.js";
import { PEOPLE } from "./data/people.js";
import { getAll, setAll, openSetup } from "./lib/storage.js";

const app = document.getElementById("app");
const tipEl = document.getElementById("tip");

const ML = 52, MR = 40, LH = 34;
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

const measureCtx = document.createElement("canvas").getContext("2d");
function textWidth(text, major) {
  measureCtx.font = (major ? "650 " : "400 ") + "13px Inter, system-ui, sans-serif";
  return measureCtx.measureText(text).width;
}

let state = null;   // { user, pool, settings }
let picks = [];     // people currently shown
let tips = [];      // tooltip registry, rebuilt every render

async function load() {
  const s = await getAll(["profile", "settings"]);
  let profile = s.profile;
  if (!profile) profile = await profileFromFile();
  if (!profile && new URLSearchParams(location.search).has("demo")) profile = await fetchProfile("sample/sample-profile.json");
  return { profile, settings: { count: 1, pinned: [], ...(s.settings || {}) } };
}

async function fetchProfile(url) {
  try {
    const res = await fetch(url);
    if (!res.ok) return null;
    const r = parseProfile(await res.json());
    return r.ok ? r.profile : null;
  } catch { return null; }
}

// A coding agent can write profile.json into the extension folder; first run picks it up.
async function profileFromFile() {
  const p = await fetchProfile("profile.json");
  if (p) await setAll({ profile: p });
  return p;
}

function build({ profile, settings }, now = new Date()) {
  const user = normalizePerson({ id: "you", name: profile.name, born: profile.birthdate, sex: profile.sex, estDeathAge: profile.estDeathAge, events: profile.events }, now);
  const custom = (profile.people || []);
  const pool = [...PEOPLE, ...custom].map((p) => normalizePerson(p, now));
  return { user, pool, settings };
}

async function shuffle() {
  await navigator.locks.request('bynow-rotation', async () => {
    const { rotation = {} } = await getAll(['rotation']);
    const byId = new Map(state.pool.map(p => [p.id,p]));
    const shortlist = state.settings.pinned.filter(id => byId.has(id));
    const ids = [...new Set(shortlist.length ? shortlist : byId.keys())].sort();
    const signature = JSON.stringify(ids);
    let queue = rotation.signature === signature ? rotation.queue : [];
    const drawn = [];
    while (drawn.length < Math.min(state.settings.count, ids.length)) {
      if (!queue.length) {
        queue = [...ids];
        for (let i = queue.length - 1; i > 0; i--) {
          const j = Math.floor(Math.random() * (i+1));
          [queue[i],queue[j]] = [queue[j],queue[i]];
        }
        const rank = id => drawn.includes(id) ? 2 : Number((rotation.last || []).includes(id));
        queue.sort((a,b) => rank(a)-rank(b));
      }
      drawn.push(queue.shift());
    }
    await setAll({ rotation: { signature, queue, last: drawn } });
    picks = drawn.map(id => byId.get(id));
  });
}

// ---------- caption ----------

function caption(p, user) {
  const age = user.currentAge;
  const tag = [p.tagline, "b. " + p.born.slice(0, 4)].filter(Boolean).join(" · ");
  const who = `<div class="who">${esc(p.name)}<span class="tag">${esc(tag)}</span></div>`;
  if (p.deceased && age > p.currentAge) {
    return `${who}<div class="at">Died at ${formatAge(p.currentAge)}. You are already ${formatAge(age - p.currentAge)} years past that age.</div>`;
  }
  const { last, next } = atAge(p, age);
  if (!p.deceased && age > p.currentAge && last) return who + '<div class="at">Latest recorded milestone: <b>' + esc(last.title) + "</b>, at about age " + Math.round(last.age) + ".</div>";
  const major = lastMajorAtAge(p, age) || last;
  let text;
  if (!major) {
    text = `At ${formatAge(age)}, ${esc(p.name)} had no earlier milestone recorded here.`;
  } else {
    text = `At ${formatAge(age)}, ${esc(p.name)}${p.name.endsWith("s") ? "'" : "'s"} latest milestone was <b>${esc(major.title)}</b> <span class="m">(age ${formatAge(major.age)})</span>.`;
  }
  if (next) {
    const d = next.age - age;
    text += ` Next: <b>${esc(next.title)}</b> <span class="m">at ${formatAge(next.age)}, ${d < 1 ? "within a year" : formatAge(d) + " years from your age"}.</span>`;
  }
  return `${who}<div class="at">${text}</div>`;
}

// ---------- chart ----------

function panelSvg(p, user, W, axisMax, levels) {
  const zone = levels * LH + 12;
  const yThem = zone + 6, yAxis = yThem + 34, yYou = yAxis + 34;
  const H = yYou + 6 + zone;
  const x = (a) => ML + (a / axisMax) * (W - ML - MR);
  const uAge = user.currentAge;
  let s = `<svg class="chart" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="Timeline of ${esc(p.name)} compared with yours">`;

  for (let a = 0; a <= axisMax; a += 10) s += `<line class="grid" x1="${x(a)}" x2="${x(a)}" y1="0" y2="${H}"/>`;
  s += `<line class="axis" x1="${x(0)}" x2="${x(axisMax)}" y1="${yAxis}" y2="${yAxis}"/>`;
  for (let a = 0; a <= axisMax; a += 5) if (a % 10) s += `<line class="axis" x1="${x(a)}" x2="${x(a)}" y1="${yAxis - 3}" y2="${yAxis + 3}"/>`;
  for (let a = 0; a <= axisMax; a += 10) {
    s += `<rect class="tick-lbl-bg" x="${x(a) - 14}" y="${yAxis - 8}" width="28" height="16"/><text class="tick-lbl" x="${x(a)}" y="${yAxis + 4}">${a}</text>`;
  }
  s += `<text class="small" x="6" y="${yAxis + 4}" style="letter-spacing:.06em">AGE</text>`;

  // same-age line
  s += `<line class="same" x1="${x(uAge)}" x2="${x(uAge)}" y1="${yThem}" y2="${yYou}"/>`;

  s += lane({ person: p, who: "them", y: yThem, dir: -1, x, levels, W, now: p.deceased ? null : p.currentAge, user });
  s += lane({ person: user, who: "you", y: yYou, dir: 1, x, levels, W, now: user.currentAge, user });

  // your age pill on the axis, plus a ring where your age meets their lane
  s += `<circle class="now-ring lane-them" cx="${x(uAge)}" cy="${yThem}" r="4.5" style="stroke:var(--you)"/>`;
  s += `<rect class="pill" x="${x(uAge) - 19}" y="${yAxis - 9}" width="38" height="18" rx="9"/><text class="pill-t" x="${x(uAge)}" y="${yAxis + 4}">${formatAge(uAge)}</text>`;
  return s + "</svg>";
}

function lane({ person, who, y, dir, x, levels, W, now, user }) {
  const cls = "lane-" + who;
  const endAge = person.deathAge;
  const liveEnd = now === null ? person.currentAge : Math.min(now, endAge);
  let s = "";

  if (who === "you") s += `<line class="band-you" x1="${x(liveEnd)}" x2="${x(endAge)}" y1="${y}" y2="${y}"/>`;
  s += `<line class="lane ${cls}" x1="${x(0)}" x2="${x(liveEnd)}" y1="${y}" y2="${y}"/>`;
  if (!person.deceased) s += `<line class="rest ${cls}" x1="${x(liveEnd)}" x2="${x(endAge)}" y1="${y}" y2="${y}"/>`;

  // death marker + text in the gap next to the axis
  const dx = x(endAge);
  const gapY = y - dir * 17 + 4;
  const endTxt = person.deceased ? "died at " + Math.floor(endAge) : "est. death " + Math.round(endAge);
  const deathTip = tipId(person.deceased
    ? { who, name: person.name, title: "Died at " + formatAge(endAge), note: "", date: formatDate(person.died.slice(0, 7)) }
    : { who, name: person.name, title: "Estimated death at " + Math.round(endAge), note: "A statistical average for someone of this age, not a prediction.", date: "" });
  s += `<g class="ev" data-tip="${deathTip}"><line class="${cls}" stroke-width="2.5" x1="${dx}" x2="${dx}" y1="${y - 8}" y2="${y + 8}"/>`;
  s += `<text class="end-lbl lbl-${who}" x="${dx}" y="${gapY}" text-anchor="${dx > W - 70 ? "end" : "middle"}">${endTxt}</text><circle class="hit" cx="${dx}" cy="${y}" r="12"/></g>`;

  if (who === "you") {
    const left = Math.round(endAge - liveEnd);
    s += `<text class="small" x="${(x(liveEnd) + x(endAge)) / 2}" y="${y - 12}" text-anchor="middle" style="fill:var(--you)">~${left} years left (est.)</text>`;
  } else if (now !== null) {
    s += `<circle class="now-ring" cx="${x(now)}" cy="${y}" r="7" style="stroke:var(--them)"/>`;
  }

  // events
  const items = person.events.map((e, i) => ({
    key: i, x: x(e.age), priority: e.major ? 0 : 1,
    w: Math.max(textWidth(e.title, e.major), textWidth(subText(e), false)),
  }));
  const placed = placeLabels(items, { levels, minX: 0, maxX: W - 6 });
  person.events.forEach((e, i) => {
    const ex = x(e.age);
    const pl = placed.get(i);
    let g = `<g class="ev" tabindex="0" data-tip="${tipId(eventTip(person, e, who, user))}">`;
    if (pl) {
      const anchor = pl.anchor, tx = ex + (anchor === "start" ? 5 : -5);
      if (dir < 0) {
        const bottom = y - 12 - pl.level * LH;
        g += `<line class="lead ${cls}" x1="${ex}" x2="${ex}" y1="${y - 6}" y2="${bottom - 24}"/>`;
        g += `<text class="ttl${e.major ? " major" : ""}" x="${tx}" y="${bottom - 14}" text-anchor="${anchor}">${esc(e.title)}</text>`;
        g += `<text class="sub" x="${tx}" y="${bottom - 2}" text-anchor="${anchor}">${esc(subText(e))}</text>`;
      } else {
        const top = y + 12 + pl.level * LH;
        g += `<line class="lead ${cls}" x1="${ex}" x2="${ex}" y1="${y + 6}" y2="${top + 2}"/>`;
        g += `<text class="ttl${e.major ? " major" : ""}" x="${tx}" y="${top + 13}" text-anchor="${anchor}">${esc(e.title)}</text>`;
        g += `<text class="sub" x="${tx}" y="${top + 26}" text-anchor="${anchor}">${esc(subText(e))}</text>`;
      }
    }
    g += `<circle class="dot ${who}${e.major ? " major" : ""}" cx="${ex}" cy="${y}" r="${e.major ? 5.5 : 4}"/><circle class="hit" cx="${ex}" cy="${y}" r="11"/></g>`;
    s += g;
  });
  return s;
}

const subText = (e) => "age " + formatAge(e.age) + " · " + formatDate(e.date);

function eventTip(person, e, who, user) {
  let cmp = "";
  if (who === "them") {
    const d = e.age - user.currentAge;
    cmp = Math.abs(d) < 0.05 ? "That is exactly your age."
      : d > 0 ? "You reach this age in " + formatAge(d) + " years."
      : "You passed this age " + formatAge(-d) + " years ago.";
  }
  return { who, name: who === "you" ? person.name : person.name, title: e.title, note: e.note, date: formatDate(e.date) + " · age " + formatAge(e.age), cmp };
}

function tipId(t) { tips.push(t); return tips.length - 1; }

// ---------- page ----------

function render() {
  tips = [];
  const { user } = state;
  const W = Math.max(860, Math.min(1480, document.documentElement.clientWidth) - 64);
  const axisMax = Math.max(80, Math.ceil(Math.max(user.deathAge, ...picks.map((p) => p.deathAge)) / 10) * 10);
  const count = picks.length;
  const avail = window.innerHeight - 170;
  const perPanel = avail / Math.max(1, count) - 56;
  let levels = 3;
  while (levels > 2 && 2 * (levels * LH + 12) + 80 > perPanel + 70) levels--;

  const left = user.deathAge - user.currentAge;
  const pct = Math.min(100, (user.currentAge / user.deathAge) * 100);
  app.innerHTML = `
    <header class="mast"><strong>ByNow</strong><span>On the clock</span></header><div class="head">
      <div class="stats">
        <div class="stat"><div class="num you" id="age">${user.currentAge.toFixed(7)}</div><div class="lbl">your age</div></div>
        <div class="stat"><div class="num">${Math.round(left * 52.18).toLocaleString("en-US")}</div><div class="lbl">weeks left, est.</div></div>
        <div class="stat"><div class="num">${Math.round(user.deathAge)}</div><div class="lbl">est. death age</div></div>
      </div>
      <div class="actions">
        <button class="btn" id="shuffle" title="Show different people">New comparison</button>
        <button class="btn" id="setup">Setup</button>
      </div>
    </div>
    <div class="progress"><i style="width:${pct.toFixed(1)}%"></i></div>
    <div class="progress-note">${pct.toFixed(0)}% of an average lifespan lived. The death estimate is a statistical average for your age and sex, not a prediction.</div>
    ${picks.map((p) => `<section class="panel"><div class="cap">${caption(p, user)}</div>${panelSvg(p, user, W, axisMax, levels)}</section>`).join("")}
  `;
  document.getElementById("shuffle").onclick = async () => { await shuffle(); render(); };
  startAgeTicker(user);
  document.getElementById("setup").onclick = () => openSetup();
}

function renderEmpty() {
  app.innerHTML = `<div class="empty"><h1>ByNow</h1>
    <p>See your life on one timeline next to people who built something big, with an honest estimate of how much time is left. Setup takes two minutes.</p>
    <button class="btn primary" id="setup">Set up your timeline</button>
    <p style="margin-top:18px;font-size:13px"><a href="?demo" style="color:var(--muted)">Preview with a sample profile</a></p></div>`;
  document.getElementById("setup").onclick = () => openSetup();
}

let ticker = null;
function startAgeTicker(user) {
  clearInterval(ticker);
  const born = parseDate(user.born).date;
  const el = document.getElementById("age");
  ticker = setInterval(() => { el.textContent = ageAt(born, new Date()).toFixed(7); }, 100);
}

// ---------- tooltip ----------

function showTip(el, ev) {
  const t = tips[+el.dataset.tip];
  if (!t) return;
  tipEl.innerHTML = `<div class="t-who ${t.who}">${esc(t.name)}</div><div class="t-title">${esc(t.title)}</div>`
    + (t.note ? `<div class="t-note">${esc(t.note)}</div>` : "")
    + (t.date ? `<div class="t-date">${esc(t.date)}</div>` : "")
    + (t.cmp ? `<div class="t-cmp">${esc(t.cmp)}</div>` : "");
  tipEl.hidden = false;
  const r = el.getBoundingClientRect();
  const w = tipEl.offsetWidth, h = tipEl.offsetHeight;
  let left = r.left + r.width / 2 - w / 2, top = r.top - h - 12;
  if (top < 8) top = r.bottom + 12;
  left = Math.max(8, Math.min(window.innerWidth - w - 8, left));
  tipEl.style.left = left + "px"; tipEl.style.top = top + "px";
}
app.addEventListener("mouseover", (e) => { const g = e.target.closest("[data-tip]"); if (g) showTip(g, e); });
app.addEventListener("mouseout", (e) => { if (e.target.closest("[data-tip]")) tipEl.hidden = true; });
app.addEventListener("focusin", (e) => { const g = e.target.closest("[data-tip]"); if (g) showTip(g, e); });
app.addEventListener("focusout", () => { tipEl.hidden = true; });

// ---------- boot ----------

(async function init() {
  const loaded = await load();
  if (!loaded.profile) return renderEmpty();
  state = build(loaded);
  await shuffle();
  render();
  let t;
  window.addEventListener("resize", () => { clearTimeout(t); t = setTimeout(render, 120); });
})();
