import { parseProfile, parsePeople, extractJson } from "./lib/core.js";
import { chatPrompt, agentPrompt, peoplePrompt } from "./lib/prompts.js";
import { PEOPLE } from "./data/people.js";
import { countSetting } from "./lib/layout.js";
import { getAll, setAll, clearAll } from "./lib/storage.js";

const $ = (id) => document.getElementById(id);
const fields = { name: "name", birthdate: "birthdate", sex: "sex", eda: "estDeathAge" };
let stored = {}, pending = Promise.resolve();
function queue(action, status = "saved") {
  pending = pending.then(action).catch(e => say(status, "bad", e.message));
  return pending;
}
function say(id, kind, text) {
  $(id).className = "status " + kind;
  $(id).textContent = text;
}
function form() {
  return Object.fromEntries(Object.entries(fields).map(([id, key]) => [key, $(id).value.trim()]));
}
function refreshPrompts() {
  $("prompt-chat").value = chatPrompt(form());
  $("prompt-agent").value = agentPrompt(form());
  $("prompt-people").value = peoplePrompt({ names: $("who").value });
}
function mergePeople(a, b) {
  return [...new Map([...a, ...b].map(p => [p.id, p])).values()];
}
function renderPeople() {
  const all = mergePeople(PEOPLE, stored.profile?.people || []);
  const pinned = new Set(stored.settings?.pinned || []);
  const shortlist = all.some(p => pinned.has(p.id));
  $("people").replaceChildren(...all.map(p => {
    const label = document.createElement("label"), input = document.createElement("input"), small = document.createElement("small");
    input.type = "checkbox"; input.value = p.id; input.checked = !shortlist || pinned.has(p.id);
    small.textContent = p.tagline || "";
    label.append(input, p.name, small);
    return label;
  }));
  selectionSummary();
}
function selectionSummary() {
  const n = $("people").querySelectorAll("input:checked").length;
  $("selection").textContent = n === $("people").children.length ? "Everyone selected (" + n + ")" : n + " selected";
}
function displayProfile() {
  const p = stored.profile;
  const details = p || stored.profileDraft || {};
  for (const [id, key] of Object.entries(fields)) $(id).value = details[key] ?? "";
  refreshPrompts(); renderPeople();
  $("preview").hidden = !p;
  if (!p) return;
  $("profile-summary").textContent = p.name + " · " + p.events.length + " events · born " + p.birthdate;
  $("events").replaceChildren(...p.events.map((event, index) => {
    const li = document.createElement("li"), button = document.createElement("button");
    button.className = "btn danger"; button.textContent = "Remove";
    button.setAttribute("aria-label", "Remove " + event.title);
    button.onclick = () => queue(async () => {
      const { profile } = await getAll(["profile"]);
      if (!profile || JSON.stringify(profile.events[index]) !== JSON.stringify(event)) {
        stored.profile = profile; displayProfile();
        return say("saved", "warn", "The timeline changed. Choose the event again.");
      }
      profile.events.splice(index, 1);
      await setAll({ profile }); stored.profile = profile; displayProfile();
      say("saved", "ok", "Event removed from this browser.");
    });
    li.append(event.date + " · " + event.title, button);
    return li;
  }));
}
let revision = 0;
function importPaste() {
  const rev = ++revision, text = $("paste").value.trim();
  if (!text) return say("status", "", "");
  let raw;
  try { raw = extractJson(text); }
  catch (e) { return say("status", "bad", "Not valid JSON: " + e.message); }
  saveImport(raw, rev, "status");
}
async function importFile() {
  const input = $("profile-file"), file = input.files[0];
  if (!file) return;
  input.value = ""; // Allow selecting the same file again after an edit.
  const rev = ++revision;
  say("status-file", "", "Reading " + file.name + "…");
  try {
    const raw = JSON.parse(await file.text());
    if (rev === revision) saveImport(raw, rev, "status-file");
  } catch (e) {
    if (rev === revision) say("status-file", "bad", "Could not import " + file.name + ": " + e.message);
  }
}
function saveImport(raw, rev, status) {
  const defaults = form();
  // A supplied null means average life expectancy or automatic death age.
  for (const key of ["sex", "estDeathAge"]) if (raw && Object.hasOwn(raw, key)) delete defaults[key];
  const r = parseProfile(raw, defaults);
  if (!r.ok) return say(status, "bad", r.errors.join("\n"));
  say(status, "", "Saving…");
  queue(async () => {
    if (rev !== revision) return;
    const latest = await getAll(["profile"]);
    const profile = r.profile;
    const people = mergePeople(latest.profile?.people || [], profile.people || []);
    if (people.length) profile.people = people;
    await setAll({ profile }); stored.profile = profile; displayProfile();
    if (rev === revision) say(status, r.warnings.length ? "warn" : "ok", ["Saved. " + profile.events.length + " events.", ...r.warnings].join("\n"));
  }, status);
}
function saveSettings(e) {
  const boxes = [...$("people").querySelectorAll("input")];
  const checked = boxes.filter(i => i.checked);
  if (!checked.length) {
    e.target.checked = true;
    $("selection").textContent = "Keep at least one person selected.";
    return;
  }
  selectionSummary();
  const update = { count: $("count").value === 'auto' ? 'auto' : Number($("count").value), layoutVersion: 3,
    pinned: checked.length === boxes.length ? [] : checked.map(i => i.value) };
  stored.settings = { ...stored.settings, ...update };
  queue(async () => {
    const { settings } = await getAll(["settings"]);
    await setAll({ settings: { ...settings, ...update } }); say("saved", "ok", "Settings saved.");
  });
}
function changeDetail(id, key) {
  const input = $(id), value = input.value.trim();
  if (!input.checkValidity() || (id === "birthdate" && (!value || new Date(value) > new Date()))) {
    return say("saved", "bad", "Enter a valid " + (id === "eda" ? "expected age" : "birthdate") + ".");
  }
  queue(async () => {
    const { profile, profileDraft } = await getAll(["profile", "profileDraft"]);
    const target = profile ? "profile" : "profileDraft";
    const details = { ...(profile || profileDraft), [key]: id === "eda" ? (value ? +value : null) : id === "sex" ? value || null : value || "You" };
    await setAll({ [target]: details }); stored[target] = details;
    if (profile) $("profile-summary").textContent = details.name + " · " + details.events.length + " events · born " + details.birthdate;
    say("saved", "ok", "Details saved.");
  });
}
async function addPeople() {
  const raw = extractJson($("paste-people").value);
  const r = parsePeople(Array.isArray(raw) ? raw : raw?.people || []);
  if (!r.people.length) return say("status-people", "bad", ["No usable people found.", ...r.warnings].join("\n"));
  const { profile } = await getAll(["profile"]);
  if (!profile) return say("status-people", "bad", "Set up your timeline first.");
  profile.people = mergePeople(profile.people || [], r.people);
  await setAll({ profile }); stored.profile = profile; renderPeople();
  say("status-people", r.warnings.length ? "warn" : "ok", ["Added " + r.people.map(p => p.name).join(", "), ...r.warnings].join("\n"));
}
async function init() {
  stored = await getAll(["profile", "settings", "profileDraft"]);
  const old = stored.settings || {};
  const count = countSetting(old);
  if (old.layoutVersion !== 3) {
    stored.settings = { ...old, count, pinned: old.pinned || [], layoutVersion: 3 };
    await setAll({ settings: stored.settings });
  }
  $("count").value = String(count); displayProfile();
  window.addEventListener("focus", () => queue(async () => {
    const { profile } = await getAll(["profile"]);
    if (JSON.stringify(stored.profile) !== JSON.stringify(profile)) {
      stored.profile = profile; displayProfile();
    }
  }));
  for (const [id, key] of Object.entries(fields)) {
    $(id).oninput = refreshPrompts;
    $(id).onchange = () => changeDetail(id, key);
  }
  $("who").oninput = refreshPrompts; $("paste").oninput = importPaste;
  $("profile-file").onchange = importFile;
  for (const mode of ["chat", "agent", "people"]) $("copy-" + mode).onclick = async () => {
    try { await navigator.clipboard.writeText($("prompt-" + mode).value); $("copied-" + mode).textContent = "Copied."; }
    catch { $("prompt-" + mode).select(); $("copied-" + mode).textContent = "Copy the selected prompt."; }
  };
  $("select-all").onclick = e => {
    for (const box of $("people").querySelectorAll("input")) box.checked = true;
    saveSettings(e);
  };
  $("people").onchange = saveSettings; $("count").onchange = saveSettings;
  $("add-people").onclick = () => queue(addPeople, "status-people");
  $("reset").onclick = () => { if (confirm("Delete your timeline and settings from this browser?")) queue(async () => { await clearAll(); location.reload(); }); };
  const tabs = document.querySelectorAll(".tab");
  for (const tab of tabs) tab.onclick = () => {
    for (const t of tabs) {
      const active = t === tab;
      t.classList.toggle("on", active); t.setAttribute("aria-pressed", String(active));
      $("mode-" + t.dataset.mode).hidden = !active;
    }
  };
}
init().catch(e => say("saved", "bad", e.message));
