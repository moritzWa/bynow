import { readFileSync } from "node:fs";
import test from "node:test";
import assert from "node:assert/strict";
import { parseDate, ageAt, formatDate, estDeathAge, normalizePerson, atAge, parseProfile, placeLabels, pickPeople, extractJson } from "../lib/core.js";
import { PEOPLE } from "../data/people.js";
import { chartMilestones } from "../lib/core.js";
import { chatPrompt } from "../lib/prompts.js";

const NOW = new Date(Date.UTC(2026, 11, 7));

test("parseDate precision and rejection", () => {
  assert.equal(parseDate("2020").precision, "year");
  assert.equal(parseDate("2020-04").precision, "month");
  assert.equal(parseDate("2020-04-09").precision, "day");
  assert.equal(parseDate("2020-02-31"), null);
  assert.equal(parseDate("2020-13"), null);
  assert.equal(parseDate("April 2020"), null);
});

test("formatDate", () => {
  assert.equal(formatDate("2002-10"), "Oct 2002");
  assert.equal(formatDate("2003"), "2003");
  assert.equal(formatDate("2002-10-09"), "9 Oct 2002");
});

test("ageAt", () => {
  const b = parseDate("1998-12-01").date;
  assert.ok(Math.abs(ageAt(b, NOW) - 28.02) < 0.05);
});

test("life expectancy is above current age and sane", () => {
  // Published SSA 2023 remaining-years values at exact ages 28 and 57.
  assert.equal(estDeathAge(28, "male"), 28 + 49.32);
  assert.equal(estDeathAge(28, "female"), 28 + 54);
  assert.equal(estDeathAge(28, null), 28 + (49.32 + 54) / 2);
  assert.equal(estDeathAge(57, "male"), 57 + 24.12);
  assert.ok(Math.abs(estDeathAge(28.5, "male") - (estDeathAge(28, "male") + estDeathAge(29, "male")) / 2) < 1e-10);
  const a = estDeathAge(28, "male");
  assert.ok(a > 74 && a < 80, a);
  assert.ok(estDeathAge(28, "female") > a);
  assert.ok(estDeathAge(96, "male") > 96 && estDeathAge(96, "male") < 100);
  assert.ok(estDeathAge(120, null) > 120);
});

test("built-in people all normalize, have sorted events and a sane death age", () => {
  for (const raw of PEOPLE) {
    const p = normalizePerson(raw, NOW);
    assert.ok(p.events.length >= 1, p.name);
    assert.equal(p.events.length, raw.events.length, p.name + " dropped events (before birth / after death?)");
    for (let i = 1; i < p.events.length; i++) assert.ok(p.events[i].age >= p.events[i - 1].age, p.name + " order");
    assert.ok(p.deathAge >= p.currentAge, p.name);
    assert.ok(p.events.some((x) => x.major), p.name + " has no major event");
  }
});

test("every built-in timeline has a sourced early milestone before a later achievement", () => {
  for (const person of PEOPLE) {
    const early = person.events.filter(e => e.early);
    assert.ok(early.length, person.name + " has no early milestone");
    for (const e of early) {
      assert.ok(["http:", "https:"].includes(new URL(e.source).protocol), person.name);
      assert.ok(person.events.some(later => parseDate(later.date).date > parseDate(e.date).date), person.name + ": " + e.title);
      assert.equal(person.events.filter(other => other.date === e.date && other.title === e.title).length, 1, person.name);
    }
  }
});

test("the chart summarizes a full profile without changing its saved milestones", () => {
  const all = normalizePerson(PEOPLE.find(p => p.id === "mark-zuckerberg"), NOW).events;
  const original = structuredClone(all);
  assert.deepEqual(chartMilestones(all).map(e => e.title), ["Launches Facebook", "Buys Instagram for $1B", "Facebook goes public", "Buys WhatsApp for $19B"]);
  assert.deepEqual(all, original);
  assert.deepEqual(chartMilestones(all.slice(0,2)), all.slice(0,2));
});

test("known ages", () => {
  const jobs = normalizePerson(PEOPLE.find((p) => p.id === "steve-jobs"), NOW);
  const apple = jobs.events.find((x) => x.title === "Co-founds Apple");
  assert.ok(Math.abs(apple.age - 21.1) < 0.2);
  assert.ok(Math.abs(jobs.deathAge - 56.6) < 0.1);
  const thiel = normalizePerson(PEOPLE.find((p) => p.id === "peter-thiel"), NOW);
  assert.ok(Math.abs(thiel.currentAge - 59.16) < 0.05);
});

test("atAge splits last and next", () => {
  const thiel = normalizePerson(PEOPLE.find((p) => p.id === "peter-thiel"), NOW);
  const { last, next } = atAge(thiel, 27.9);
  assert.equal(last.title, "Stanford law degree");
  assert.equal(next.title, "Starts Thiel Capital Management");
});

test("parseProfile accepts fenced JSON from a chat reply", () => {
  const reply = "Here you go:\n```json\n" + JSON.stringify({
    name: "Alex", birthdate: "1998-12-01", sex: "Male",
    events: [{ date: "2020-04", title: "Co-founds Acme", major: true }, { date: "2022", title: "Moves to SF" }],
  }) + "\n```\nLet me know!";
  const r = parseProfile(reply, {}, NOW);
  assert.ok(r.ok, JSON.stringify(r));
  assert.equal(r.profile.sex, "male");
  assert.equal(r.profile.events.length, 2);
});

test("parseProfile reports problems and keeps going", () => {
  const r = parseProfile({
    birthdate: "1998-12-01",
    events: [
      { date: "2020-04", title: "ok" },
      { date: "1990", title: "before birth" },
      { date: "2030", title: "future" },
      { date: "someday", title: "bad date" },
      { date: "2021" },
    ],
  }, {}, NOW);
  assert.ok(r.ok);
  assert.equal(r.profile.events.length, 1);
  assert.equal(r.warnings.length, 4);
});

test("parseProfile rejects bad input", () => {
  assert.equal(parseProfile("not json", {}, NOW).ok, false);
  assert.equal(parseProfile({ events: [{ date: "2020", title: "x" }] }, {}, NOW).ok, false);
  assert.equal(parseProfile({ birthdate: "1998-12" , events: [] }, {}, NOW).ok, false);
  assert.equal(parseProfile({ birthdate: "1998-12-01", events: [] }, {}, NOW).ok, false);
  assert.ok(parseProfile({ events: [{ date: "2020", title: "x" }] }, { birthdate: "1998-12-01" }, NOW).ok);
});

test("parseProfile imports custom people", () => {
  const r = parseProfile({
    birthdate: "1998-12-01",
    events: [{ date: "2020", title: "x" }],
    people: [{ name: "Ada Lovelace", born: "1815-12-10", died: "1852-11-27", sex: "female", events: [{ date: "1843", title: "Publishes the Notes", major: true }, { date: "1900", title: "after death" }] }],
  }, {}, NOW);
  assert.equal(r.profile.people.length, 1);
  assert.equal(r.profile.people[0].events.length, 1);
  assert.equal(r.profile.people[0].id, "ada-lovelace");
});

test("placeLabels: every clustered event gets a level without overlap", () => {
  const items = [
    { key: "a", x: 100, w: 120, priority: 0 },
    { key: "b", x: 130, w: 120, priority: 0 },
    { key: "c", x: 150, w: 120, priority: 0 },
    { key: "d", x: 170, w: 120, priority: 0 },
    { key: "m", x: 110, w: 80, priority: 1 },
  ];
  const r = placeLabels(items, { levels: 3, minX: 0, maxX: 1000 });
  const spans = {};
  for (const it of items) {
    const p = r.get(it.key);
    assert.ok(p);
    (spans[p.level] ||= []).push([it.x, it.x + it.w, it.key]);
  }
  for (const list of Object.values(spans)) {
    list.sort((a, b) => a[0] - b[0]);
    for (let i = 1; i < list.length; i++) assert.ok(list[i][0] >= list[i - 1][1], "overlap " + list[i - 1][2] + " " + list[i][2]);
  }
  assert.equal(r.get("d").level, 0);
  assert.equal(r.get("c").level, 1);
  assert.equal(r.get("b").level, 2);
  assert.ok(r.get("a").level > r.get("d").level);
  assert.equal(r.size, items.length);
});

test("placeLabels flips near the right edge", () => {
  const r = placeLabels([{ key: "z", x: 950, w: 120, priority: 0 }], { maxX: 1000 });
  assert.equal(r.get("z").anchor, "end");
});

test("pickPeople honors pins, count and no repeats", () => {
  const all = PEOPLE.map((p) => normalizePerson(p, NOW));
  const out = pickPeople(all, { count: 2, pinned: ["marie-curie"], rng: () => 0 });
  assert.equal(out.length, 2);
  assert.equal(out[0].id, "marie-curie");
  assert.notEqual(out[0].id, out[1].id);
});

test("extractJson without a fence", () => {
  assert.deepEqual(extractJson('sure {"a":1} thanks'), { a: 1 });
});

test("prompt embeds the birthdate when known", () => {
  assert.match(chatPrompt({ birthdate: "1998-12-01" }), /My birthdate is 1998-12-01/);
  assert.match(chatPrompt({}), /ask me for it/);
});

test("default pool includes the complete original roster and ByNow additions exactly once", () => {
  const original = readFileSync(new URL("./original-roster.txt", import.meta.url), "utf8").trim().split("\n");
  assert.equal(original.length,84);
  const names = new Set(PEOPLE.map(p => p.name));
  assert.equal(names.size, PEOPLE.length);
  assert.equal(new Set(PEOPLE.map(p => p.id)).size, PEOPLE.length);
  for (const name of [...original, "Brendan Foody", "Jensen Huang", "Peter Thiel", "Warren Buffett", "Scott Wu"]) assert.ok(names.has(name), name);
});
