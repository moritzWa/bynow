// Pure logic. No DOM, no chrome.* APIs, so it runs in node tests too.

export const MS_YEAR = 365.2425 * 24 * 3600 * 1000;
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

// "YYYY" -> mid-year, "YYYY-MM" -> mid-month, "YYYY-MM-DD" -> exact. UTC throughout.
export function parseDate(s) {
  if (typeof s !== "string") return null;
  const m = /^(\d{4})(?:-(\d{2})(?:-(\d{2}))?)?$/.exec(s.trim());
  if (!m) return null;
  const y = +m[1], mo = m[2] ? +m[2] : null, d = m[3] ? +m[3] : null;
  if (y < 1000 || y > 2200) return null;
  if (mo !== null && (mo < 1 || mo > 12)) return null;
  let date, precision;
  if (mo === null) { date = new Date(Date.UTC(y, 6, 1)); precision = "year"; }
  else if (d === null) { date = new Date(Date.UTC(y, mo - 1, 15)); precision = "month"; }
  else {
    date = new Date(Date.UTC(y, mo - 1, d));
    if (date.getUTCMonth() !== mo - 1) return null;
    precision = "day";
  }
  return { date, precision };
}

export function ageAt(birth, date) {
  return (date.getTime() - birth.getTime()) / MS_YEAR;
}

export function formatDate(s) {
  const p = parseDate(s);
  if (!p) return String(s);
  const [y, m, d] = s.split("-");
  if (p.precision === "year") return y;
  if (p.precision === "month") return MONTHS[+m - 1] + " " + y;
  return +d + " " + MONTHS[+m - 1] + " " + y;
}

export function formatAge(a) {
  return a < 0 ? "0" : a.toFixed(1).replace(/\.0$/, "");
}

// Remaining life expectancy (years) by current age. Approximate US period life table,
// rounded. It is a statistical average, not a prediction.
const AGES = [0, 20, 30, 40, 50, 60, 70, 80, 90, 100, 110];
const REMAIN = {
  male: [74.7, 56.1, 47.4, 38.4, 29.6, 21.7, 14.6, 8.2, 3.8, 1.9, 1.0],
  female: [80.2, 61.3, 51.9, 42.4, 33.2, 24.9, 17.2, 10.1, 4.7, 2.2, 1.0],
};

function interp(arr, age) {
  if (age <= AGES[0]) return arr[0];
  for (let i = 1; i < AGES.length; i++) {
    if (age <= AGES[i]) {
      const t = (age - AGES[i - 1]) / (AGES[i] - AGES[i - 1]);
      return arr[i - 1] + t * (arr[i] - arr[i - 1]);
    }
  }
  return arr[arr.length - 1];
}

export function remainingYears(age, sex) {
  if (sex === "male" || sex === "female") return interp(REMAIN[sex], age);
  return (interp(REMAIN.male, age) + interp(REMAIN.female, age)) / 2;
}

export function estDeathAge(age, sex) {
  return age + remainingYears(age, sex);
}

// ---------- people ----------

// raw: {id,name,born,died?,sex?,tagline?,events:[{date,title,note?,major?}]}
export function normalizePerson(raw, now = new Date()) {
  const born = parseDate(raw.born);
  if (!born) throw new Error("bad born date for " + raw.name);
  const died = raw.died ? parseDate(raw.died) : null;
  const end = died ? died.date : now;
  const currentAge = ageAt(born.date, end);
  const events = [];
  for (const e of raw.events || []) {
    const p = parseDate(e.date);
    if (!p) continue;
    const age = ageAt(born.date, p.date);
    if (age < 0 || p.date > end) continue;
    events.push({ date: e.date, title: e.title, note: e.note || "", major: !!e.major, age, precision: p.precision });
  }
  events.sort((a, b) => a.age - b.age);
  return {
    id: raw.id || String(raw.name).toLowerCase().replace(/[^a-z0-9]+/g, "-"),
    name: raw.name,
    tagline: raw.tagline || "",
    sex: raw.sex || null,
    born: raw.born,
    died: raw.died || null,
    deceased: !!died,
    currentAge,
    deathAge: died ? currentAge : (raw.estDeathAge || estDeathAge(currentAge, raw.sex)),
    events,
  };
}

// What this person had done by `age`, and what came next.
export function atAge(person, age) {
  let last = null, next = null;
  for (const e of person.events) {
    if (e.age <= age) last = e; else { next = e; break; }
  }
  return { last, next };
}

export function lastMajorAtAge(person, age) {
  let last = null;
  for (const e of person.events) if (e.age <= age && e.major) last = e;
  return last;
}

export function pickPeople(all, { count = 2, pinned = [], rng = Math.random, exclude = [] } = {}) {
  const byId = new Map(all.map((p) => [p.id, p]));
  const out = [];
  for (const id of pinned) if (byId.has(id) && out.length < count) out.push(byId.get(id));
  const pool = all.filter((p) => !out.includes(p) && !exclude.includes(p.id));
  while (out.length < count && pool.length) {
    out.push(pool.splice(Math.floor(rng() * pool.length), 1)[0]);
  }
  return out;
}

// ---------- user profile ----------

export function extractJson(text) {
  if (typeof text !== "string") return text;
  const fence = /```(?:json)?\s*([\s\S]*?)```/i.exec(text);
  const body = fence ? fence[1] : text.slice(text.indexOf("{"), text.lastIndexOf("}") + 1);
  return JSON.parse(body);
}

function cleanEvents(list, born, now, errors, label) {
  const out = [];
  if (!Array.isArray(list)) { errors.push(label + ": \"events\" must be a list"); return out; }
  list.forEach((e, i) => {
    const where = label + " event " + (i + 1);
    if (!e || typeof e.title !== "string" || !e.title.trim()) { errors.push(where + ": missing title"); return; }
    const p = parseDate(e.date);
    if (!p) { errors.push(where + " (" + e.title + "): date must be YYYY, YYYY-MM or YYYY-MM-DD"); return; }
    if (born && p.date < born) { errors.push(where + " (" + e.title + "): happens before birth"); return; }
    if (p.date > now) { errors.push(where + " (" + e.title + "): is in the future"); return; }
    out.push({
      date: e.date.trim(),
      title: e.title.trim().slice(0, 80),
      note: typeof e.note === "string" ? e.note.trim().slice(0, 140) : "",
      major: !!e.major,
    });
  });
  return out;
}

function normSex(s) {
  s = String(s || "").toLowerCase();
  return s === "male" || s === "female" ? s : null;
}

// Accepts a JSON string (possibly inside a markdown fence) or an object.
// defaults: values from the form, used when the JSON omits them.
export function parseProfile(input, defaults = {}, now = new Date()) {
  const errors = [];
  let raw;
  try { raw = typeof input === "string" ? extractJson(input) : input; }
  catch (e) { return { ok: false, errors: ["Not valid JSON: " + e.message] }; }
  if (!raw || typeof raw !== "object") return { ok: false, errors: ["Expected a JSON object"] };

  const birthdate = raw.birthdate || defaults.birthdate;
  const b = parseDate(birthdate);
  if (!b || b.precision !== "day") errors.push("\"birthdate\" must be a full date, YYYY-MM-DD");
  else if (b.date > now) errors.push("\"birthdate\" is in the future");
  if (errors.length) return { ok: false, errors };

  const profile = {
    name: (raw.name || defaults.name || "You").toString().trim().slice(0, 40) || "You",
    birthdate,
    sex: normSex(raw.sex || defaults.sex),
    estDeathAge: null,
    events: cleanEvents(raw.events, b.date, now, errors, "You"),
  };
  const eda = Number(raw.estDeathAge ?? defaults.estDeathAge);
  if (eda >= 40 && eda <= 120 && eda > ageAt(b.date, now)) profile.estDeathAge = Math.round(eda);

  const warnings = [...errors];
  errors.length = 0;
  if (!profile.events.length) return { ok: false, errors: ["No valid events found", ...warnings] };
  if (Array.isArray(raw.people) && raw.people.length) {
    const r = parsePeople(raw.people, now);
    profile.people = r.people;
    warnings.push(...r.warnings);
  }
  return { ok: true, profile, warnings };
}

export function parsePeople(list, now = new Date()) {
  const people = [], warnings = [];
  for (const p of list) {
    const born = p && parseDate(p.born);
    if (!p || typeof p.name !== "string" || !born) { warnings.push("Skipped a person without name or valid \"born\" date"); continue; }
    const died = p.died ? parseDate(p.died) : null;
    if (p.died && !died) { warnings.push(p.name + ": bad \"died\" date, skipped"); continue; }
    const events = cleanEvents(p.events, born.date, died ? died.date : now, warnings, p.name);
    if (!events.length) { warnings.push(p.name + ": no valid events, skipped"); continue; }
    people.push({
      id: (p.id || p.name).toString().toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, ""),
      name: p.name.trim().slice(0, 60),
      tagline: typeof p.tagline === "string" ? p.tagline.slice(0, 80) : "",
      sex: normSex(p.sex),
      born: p.born,
      ...(p.died ? { died: p.died } : {}),
      events,
    });
  }
  return { people, warnings };
}

// ---------- label placement ----------

// items: [{key, x, w, priority}] (lower priority number = placed first).
// Labels grow right from x (anchor "start"), or left if they would overflow maxX.
// A label on level L also reserves a thin pole at every lower level for its leader line.
export function placeLabels(items, { levels = 3, minX = 0, maxX = 1000, gap = 10, pole = 6 } = {}) {
  const taken = Array.from({ length: levels }, () => []);
  const overlaps = (list, a, b) => list.some(([s, e]) => a < e + gap && b > s - gap);
  const result = new Map();
  // Right to left within a priority: a label then stacks above the ones to its right,
  // so leader lines never cross a neighbour's text.
  const order = [...items].sort((a, b) => a.priority - b.priority || b.x - a.x);
  for (const it of order) {
    const anchor = it.x + it.w + 4 > maxX ? "end" : "start";
    const a = anchor === "start" ? it.x - 2 : it.x - it.w - 4;
    const b = anchor === "start" ? it.x + it.w + 4 : it.x + 2;
    if (a < minX - 2) { result.set(it.key, null); continue; }
    let placed = null;
    for (let L = 0; L < levels && placed === null; L++) {
      if (overlaps(taken[L], a, b)) continue;
      let ok = true;
      for (let l = 0; l < L; l++) if (overlaps(taken[l], it.x - pole / 2, it.x + pole / 2)) { ok = false; break; }
      if (ok) placed = L;
    }
    if (placed === null) { result.set(it.key, null); continue; }
    taken[placed].push([a, b]);
    for (let l = 0; l < placed; l++) taken[l].push([it.x - pole / 2, it.x + pole / 2]);
    result.set(it.key, { level: placed, anchor });
  }
  return result;
}
