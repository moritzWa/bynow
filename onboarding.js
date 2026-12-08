import { parseProfile, parsePeople, extractJson } from "./lib/core.js";
import { chatPrompt, agentPrompt, peoplePrompt } from "./lib/prompts.js";
import { PEOPLE } from "./data/people.js";
import { getAll, setAll, clearAll } from "./lib/storage.js";

const $ = (id) => document.getElementById(id);
let stored = {};

const form = () => ({
  name: $("name").value.trim(),
  birthdate: $("birthdate").value,
  sex: $("sex").value,
  estDeathAge: $("eda").value,
});

function refreshPrompts() {
  const { birthdate } = form();
  $("prompt-chat").value = chatPrompt({ birthdate });
  $("prompt-agent").value = agentPrompt({ birthdate });
  $("prompt-people").value = peoplePrompt({ names: $("who").value });
}

function say(el, kind, text) { el.className = "status " + kind; el.textContent = text; }

async function copy(id, noteId) {
  await navigator.clipboard.writeText($(id).value);
  $(noteId).textContent = "Copied. Paste it into your assistant.";
  setTimeout(() => ($(noteId).textContent = ""), 4000);
}

function summarize(r) {
  const p = r.profile;
  let msg = "Looks good: " + p.events.length + " events (" + p.events.filter((e) => e.major).length + " major), born " + p.birthdate + ".";
  if (r.warnings.length) msg += "\nSkipped:\n- " + r.warnings.join("\n- ");
  return msg;
}

function checkPaste() {
  const text = $("paste").value.trim();
  if (!text) return say($("status"), "", "");
  const r = parseProfile(text, form());
  if (!r.ok) return say($("status"), "bad", r.errors.join("\n"));
  say($("status"), r.warnings.length ? "warn" : "ok", summarize(r));
}

async function saveProfile(profile) {
  const keep = (stored.profile && stored.profile.people) || [];
  const people = mergePeople(keep, profile.people || []);
  await setAll({ profile: { ...profile, ...(people.length ? { people } : {}) } });
}

function mergePeople(a, b) {
  const map = new Map(a.map((p) => [p.id, p]));
  for (const p of b) map.set(p.id, p);
  return [...map.values()];
}

async function onSave() {
  const r = parseProfile($("paste").value, form());
  if (!r.ok) return say($("status"), "bad", r.errors.join("\n"));
  await saveProfile(r.profile);
  await saveSettings();
  say($("status"), "ok", "Saved. Open a new tab.");
  if (typeof chrome !== "undefined" && chrome.tabs) chrome.tabs.create({});
}

async function onLoadFile() {
  try {
    const res = await fetch("profile.json");
    const r = parseProfile(await res.json(), form());
    if (!r.ok) return say($("status-file"), "bad", "profile.json is not ready yet:\n" + r.errors.join("\n"));
    await saveProfile(r.profile);
    say($("status-file"), r.warnings.length ? "warn" : "ok", "Loaded. " + summarize(r));
  } catch (e) {
    say($("status-file"), "bad", "Could not read profile.json: " + e.message);
  }
}

async function onAddPeople() {
  let raw;
  try { raw = extractJson($("paste-people").value); } catch (e) { return say($("status-people"), "bad", "Not valid JSON: " + e.message); }
  const r = parsePeople(Array.isArray(raw) ? raw : raw.people || []);
  if (!r.people.length) return say($("status-people"), "bad", ["No usable people found", ...r.warnings].join("\n"));
  const profile = stored.profile;
  if (!profile) return say($("status-people"), "bad", "Save your own timeline first (step 2).");
  profile.people = mergePeople(profile.people || [], r.people);
  stored.profile = profile;
  await setAll({ profile });
  say($("status-people"), r.warnings.length ? "warn" : "ok", "Added " + r.people.map((p) => p.name).join(", ") + (r.warnings.length ? "\nSkipped:\n- " + r.warnings.join("\n- ") : ""));
  renderPeople();
}

function renderPeople() {
  const pinned = new Set(stored.settings?.pinned || []);
  const all = [...PEOPLE, ...(stored.profile?.people || [])];
  $("people").innerHTML = all.map((p) =>
    `<label><input type="checkbox" value="${p.id}" ${pinned.has(p.id) ? "checked" : ""}> ${p.name} <small>${p.tagline || ""}</small></label>`
  ).join("");
}

async function saveSettings() {
  const pinned = [...document.querySelectorAll("#people input:checked")].map((i) => i.value);
  const settings = { count: +$("count").value, pinned };
  stored.settings = settings;
  const p = stored.profile;
  if (p) {
    const f = form();
    if (f.name) p.name = f.name;
    if (f.birthdate) p.birthdate = f.birthdate;
    p.sex = f.sex || null;
    p.estDeathAge = f.estDeathAge ? +f.estDeathAge : null;
    await setAll({ profile: p });
  }
  await setAll({ settings });
}

function setMode(mode) {
  document.querySelectorAll(".tab").forEach((t) => t.classList.toggle("on", t.dataset.mode === mode));
  $("mode-chat").hidden = mode !== "chat";
  $("mode-agent").hidden = mode !== "agent";
}

async function init() {
  stored = await getAll(["profile", "settings"]);
  const p = stored.profile;
  if (p) {
    $("name").value = p.name || ""; $("birthdate").value = p.birthdate || "";
    $("sex").value = p.sex || ""; $("eda").value = p.estDeathAge || "";
    $("status").textContent = ""; 
  }
  $("count").value = String(stored.settings?.count || 1);
  renderPeople(); refreshPrompts();

  ["name", "birthdate", "sex", "eda"].forEach((id) => $(id).addEventListener("input", () => { refreshPrompts(); checkPaste(); }));
  $("who").addEventListener("input", refreshPrompts);
  $("paste").addEventListener("input", checkPaste);
  $("copy-chat").onclick = () => copy("prompt-chat", "copied-chat");
  $("copy-agent").onclick = () => copy("prompt-agent", "copied-agent");
  $("copy-people").onclick = () => copy("prompt-people", "copied-people");
  $("save").onclick = onSave;
  $("load-file").onclick = onLoadFile;
  $("add-people").onclick = onAddPeople;
  $("saveSettings").onclick = async () => { await saveSettings(); $("saved").textContent = "Saved."; setTimeout(() => ($("saved").textContent = ""), 2500); };
  $("reset").onclick = async () => { if (confirm("Delete your timeline and settings from this browser?")) { await clearAll(); location.reload(); } };
  document.querySelectorAll(".tab").forEach((t) => (t.onclick = () => setMode(t.dataset.mode)));
}
init();
