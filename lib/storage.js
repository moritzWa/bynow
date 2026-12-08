// chrome.storage.local in the extension, localStorage when previewed as a plain web page.
const hasChrome = typeof chrome !== "undefined" && chrome.storage && chrome.storage.local;

export async function getAll(keys) {
  if (hasChrome) return chrome.storage.local.get(keys);
  const out = {};
  for (const k of keys) {
    const v = localStorage.getItem("meanwhile." + k);
    if (v !== null) out[k] = JSON.parse(v);
  }
  return out;
}

export async function setAll(obj) {
  if (hasChrome) return chrome.storage.local.set(obj);
  for (const [k, v] of Object.entries(obj)) localStorage.setItem("meanwhile." + k, JSON.stringify(v));
}

export async function clearAll() {
  if (hasChrome) return chrome.storage.local.clear();
  Object.keys(localStorage).filter((k) => k.startsWith("meanwhile.")).forEach((k) => localStorage.removeItem(k));
}

export async function openSetup() {
  if (hasChrome && chrome.runtime.openOptionsPage) return chrome.runtime.openOptionsPage();
  location.href = "onboarding.html";
}
