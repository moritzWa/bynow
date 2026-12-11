import { shortLabels } from "./data/short-labels.js";
import { countSetting, visibleCount } from "./lib/layout.js";
import {
  parseDate, ageAt, formatDate, formatAge, normalizePerson, placeLabels, parseProfile, chartMilestones,
} from "./lib/core.js";
import { PEOPLE } from "./data/people.js";
import { getAll, setAll, openSetup } from "./lib/storage.js";

const app = document.getElementById("app");
const tipEl = document.getElementById("tip");

const MR = 46, LH = 21;
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

const measureCtx = document.createElement("canvas").getContext("2d");
function textWidth(text, major) {
  measureCtx.font = (major ? "500 " : "400 ") + "13px Inter, system-ui, sans-serif";
  return measureCtx.measureText(text).width;
}

let state = null;   // { user, pool, settings }
let picks = [];     // people currently shown
let tips = [];      // tooltip registry, rebuilt every render

async function load() {
  const stored = await getAll(["profile", "settings", "profileFileStamp"]);
  let profile = stored.profile;
  const file = await fetchProfile("profile.json");
  if (file) {
    const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(JSON.stringify(file)));
    const stamp = Array.from(new Uint8Array(digest), b => b.toString(16).padStart(2,"0")).join("");
    if (stamp !== stored.profileFileStamp) {
      profile = { ...file, people: [...new Map([...(profile?.people || []), ...(file.people || [])].map(p => [p.id,p])).values()] };
      await setAll({ profile, profileFileStamp: stamp });
    }
  }
  if (profile) {
    // Optional local-only event omissions, also applied to an already imported timeline.
    const omissions = await fetch('local-omissions.json', {cache:'no-store'}).then(r => r.ok ? r.json() : []).catch(() => []);
    const events = profile.events.filter(e => !(Array.isArray(omissions) ? omissions : []).some(o => typeof o?.titleContains === "string" && o.birthdate === profile.birthdate && o.date === e.date && e.title.toLowerCase().includes(o.titleContains.toLowerCase())));
    if (events.length !== profile.events.length) { profile = {...profile,events}; await setAll({profile}); }
  }
  if (!profile && new URLSearchParams(location.search).has("demo")) profile = await fetchProfile("sample/sample-profile.json");
  const settings = stored.settings || {};
  return { profile, settings: { pinned: [], ...settings, count: countSetting(settings) } };
}
async function fetchProfile(url) {
  try {
    const res = await fetch(url, {cache:"no-store"});
    if (!res.ok) return null;
    const r = parseProfile(await res.json());
    return r.ok ? r.profile : null;
  } catch { return null; }
}

function build({ profile, settings }, now = new Date()) {
  const user = normalizePerson({ id: "you", name: profile.name, born: profile.birthdate, sex: profile.sex, estDeathAge: profile.estDeathAge, events: profile.events }, now);
  const custom = (profile.people || []);
  const pool = [...PEOPLE, ...custom].map((p) => normalizePerson(p, now));
  return { user, pool, settings };
}

function capacity() { return visibleCount(state.settings.count, window.innerHeight); }

async function shuffle(extend = false) {
  await navigator.locks.request('bynow-rotation', async () => {
    const { rotation = {} } = await getAll(['rotation']);
    const byId = new Map(state.pool.map(p => [p.id,p]));
    const shortlist = state.settings.pinned.filter(id => byId.has(id));
    const ids = [...new Set(shortlist.length ? shortlist : byId.keys())].sort();
    const signature = JSON.stringify(ids);
    let queue = rotation.signature === signature ? rotation.queue : [];
    const drawn = extend ? picks.map(p => p.id) : [];
    const target = Math.min(capacity(), ids.length);
    if (extend && drawn.length >= target) return;
    while (drawn.length < target) {
      if (!queue.length) {
        queue = [...ids];
        for (let i = queue.length - 1; i > 0; i--) {
          const j = Math.floor(Math.random() * (i+1));
          [queue[i],queue[j]] = [queue[j],queue[i]];
        }
        const rank = id => drawn.includes(id) ? 2 : Number((rotation.last || []).includes(id));
        queue.sort((a,b) => rank(a)-rank(b));
      }
      const id = queue.shift();
      if (!drawn.includes(id)) drawn.push(id);
    }
    await setAll({ rotation: { signature, queue, last: drawn } });
    picks = drawn.map(id => byId.get(id));
  });
}

function chart(user, width) {
  const people = [user, ...picks.slice(0, capacity())].map(person => ({...person, events: chartMilestones(person.events)}));
  const limit = Math.ceil(Math.max(80, ...people.map(p => p.deathAge)) / 10) * 10;
  const gutter = Math.min(185, Math.round(width * .15));
  const x = a => gutter + a / limit * (width - gutter - MR);
  const spacing = Math.min(140, Math.max(102, (window.innerHeight - 178) / people.length));
  const rows = people.map(person => {
    const items = person.events.map((e,key) => ({key, x:x(e.age), w:textWidth(shortLabels.get(e.title) ?? e.title,e.major)}));
    const placed = placeLabels(items,{minX:gutter,maxX:width-6});
    const highest = Math.max(0,...Array.from(placed.values(), p => p.level));
    return {minimum:64 + highest * LH,items,placed};
  });
  const required = rows.reduce((sum,row) => sum + row.minimum, 0);
  const desiredSlack = rows.reduce((sum,row) => sum + Math.max(0,spacing-row.minimum),0);
  const share = Math.min(1,Math.max(0,spacing * people.length-required) / (desiredSlack || 1));
  let bottom = 12;
  for (const row of rows) {
    bottom += row.minimum + share * Math.max(0,spacing-row.minimum);
    row.y = bottom;
  }
  const height = bottom + 28;
  const lineY = i => rows[i].y;
  let svg = '<svg class="chart" role="group" aria-label="Life timelines aligned by age" viewBox="0 0 '+width+' '+height+'">';
  svg += '<g class="ruler" aria-label="Age scale">';
  for (let age = 0; age <= limit; age += 5) {
    const px = x(age);
    if (age % 10 === 0) svg += '<text class="tick-lbl" x="'+px+'" y="16">'+age+'</text><line class="grid" x1="'+px+'" x2="'+px+'" y1="26" y2="'+lineY(people.length-1)+'"/>';
    else svg += '<path class="axis" d="M'+px+' 23v3"/>';
  }
  svg += '</g><line class="same" x1="'+x(user.currentAge)+'" x2="'+x(user.currentAge)+'" y1="26" y2="'+lineY(people.length-1)+'"/>';
  people.forEach((person,i) => {
    const who = i ? 'them' : 'you';
    const y = lineY(i);
    const name = i ? person.name : 'You';
    const lines = [''];
    for (const word of name.split(' ')) {
      const line = lines.at(-1);
      if (line && textWidth(line + ' ' + word,true) * 1.23 > gutter - 14) lines.push(word);
      else lines[lines.length-1] = [line,word].filter(Boolean).join(' ');
    }
    const label = lines.map((line,j) => '<tspan x="0" dy="'+(j ? 17 : 0)+'">'+esc(line)+'</tspan>').join('');
    svg += '<g class="person-row '+who+'" aria-label="'+esc(person.name)+'"><text class="row-name lbl-'+who+'" y="'+(y+5-8*(lines.length-1))+'">'+label+'</text>';
    svg += lane({person,who,dir:-1,x,...rows[i],W:width,now:person.deceased ? null : person.currentAge,user});
    svg += '</g>';
  });
  return svg + '</svg>';
}

function lane({ person, who, y, dir, x, items, placed, W, now, user }) {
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
  const endTxt = person.deceased ? "died at " + Math.floor(endAge) : person.endType === "override" ? "chosen age " + Math.round(endAge) : "life expectancy ≈ " + Math.round(endAge);
  const table = person.sex || "mean of male and female (sex unspecified)";
  const deathTip = tipId(person.deceased
    ? { who, name: person.name, title: "Died at " + formatAge(endAge), date: formatDate(person.died) }
    : person.endType === "override" ? { who, name: person.name, title: endTxt, note: "Set in your profile, not calculated from a life table." }
    : { who, name: person.name, title: endTxt, note: person.currentAge.toFixed(1) + " years old + " + (endAge - person.currentAge).toFixed(1) + " average years remaining.", date: "SSA 2023 period life table · " + table + (person.currentAge > 119 ? " · last available age: 119" : "") });
  s += `<g class="ev" tabindex="0" data-tip="${deathTip}"><line class="${cls}" stroke-width="2.5" x1="${dx}" x2="${dx}" y1="${y - 8}" y2="${y + 8}"/>`;
  s += `<text class="end-lbl lbl-${who}" x="${dx}" y="${gapY}" text-anchor="${dx > W - 70 ? "end" : "middle"}">${endTxt}</text><circle class="hit" cx="${dx}" cy="${y}" r="12"/></g>`;

  if (now !== null) {
    s += `<circle class="now-ring" cx="${x(now)}" cy="${y}" r="7" style="stroke:var(--${who})"/>`;
  }

  // Among equally important milestones, emphasize the one closest to your age.
  const majors = person.events.filter(e => e.major);
  const featured = (majors.length ? majors : person.events).reduce((best, e) =>
    !best || Math.abs(e.age - user.currentAge) < Math.abs(best.age - user.currentAge) ? e : best, null);
  let leaders = "", markers = "";
  person.events.forEach((e, i) => {
    const ex = x(e.age);
    const pl = placed.get(i);
    let g = `<g class="ev milestone ${e === featured ? "featured" : e.major ? "supporting" : "minor"}" tabindex="0" data-tip="${tipId(eventTip(person, e, who, user))}">`;
    const {anchor, tx, level} = pl;
    const bottom = y - 12 - level * LH;
    leaders += `<path class="lead ${cls}" fill="none" d="M${ex} ${y - 6} V${bottom + 2} H${tx + (anchor === "start" ? 1 : -1) * items[i].w}"/>`;
    g += `<text class="ttl${e.major ? " major" : ""}" x="${tx}" y="${bottom - 1}" text-anchor="${anchor}">${esc(shortLabels.get(e.title) ?? e.title)}</text>`;
    g += `<circle class="dot ${who}${e.major ? " major" : ""}" cx="${ex}" cy="${y}" r="${e.major ? 5.5 : 4}"/><circle class="hit" cx="${ex}" cy="${y}" r="11"/></g>`;
    markers += g;
  });
  return s + leaders + markers;
}


function eventTip(person, e, who, user) {
  let cmp = "";
  if (who === "them") {
    const d = e.age - user.currentAge;
    cmp = Math.abs(d) < 0.05 ? "That is exactly your age."
      : d > 0 ? "You reach this age in " + formatAge(d) + " years."
      : "You passed this age " + formatAge(-d) + " years ago.";
  }
  return { who, name: person.name, title: e.title, note: e.note, date: formatDate(e.date) + " · age " + formatAge(e.age), cmp };
}

function tipId(t) { tips.push(t); return tips.length - 1; }

// ---------- page ----------

function render() {
  tipEl.hidden = true;
  tips = [];
  const { user } = state;
  const W = Math.max(860, Math.min(1480, document.documentElement.clientWidth) - 64);
  const weeks = Math.round((user.deathAge - user.currentAge) * 52.18);
  app.innerHTML = `<header class="head"><div class="stats">
    <div class="stat"><div class="num you" id="age">${user.currentAge.toFixed(10)}</div><div class="lbl">Your age</div></div>
    <div class="stat"><div class="num">${weeks.toLocaleString()}</div><div class="lbl">Weeks left, est.</div></div>
  </div></header>
  <div class="chart-scroll">${chart(user,W)}</div>
  <nav class="actions" aria-label="Timeline controls"><button id="shuffle" aria-label="New comparison" title="New comparison"><svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M20 10a8.2 8.2 0 1 0-.6 6M20 4v6h-6"/></svg></button><button id="setup" aria-label="Setup" title="Setup"><svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="m10 3-.6 2.2-2 .9-2.1-.6-2 3.4L5 10.5v2.9l-1.7 1.7 2 3.4 2.2-.6 2 .9.5 2.2h4l.6-2.2 2-.9 2.1.6 2-3.4-1.7-1.7v-2.9l1.7-1.6-2-3.4-2.2.6-2-.9L14 3z"/><circle cx="12" cy="12" r="3"/></svg></button></nav>`;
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
  ticker = setInterval(() => { el.textContent = ageAt(born, new Date()).toFixed(10); }, 40);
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
  window.addEventListener("resize", () => { clearTimeout(t); t = setTimeout(async () => {
    if (capacity() > picks.length) await shuffle(true);
    render();
  }, 120); });
})();
