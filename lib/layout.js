// Reserve room for counters, ruler and controls, plus the user's own row.
export function visibleCount(setting, height) {
  return setting === 'auto' ? Math.max(1, Math.min(5, Math.floor((height - 150) / 150) - 1)) : setting;
}

export function countSetting(settings = {}) {
  const n = settings.count;
  if (settings.layoutVersion === 3 && Number.isInteger(n) && n >= 1 && n <= 5) return n;
  if (n === 1 || (settings.layoutVersion === 2 && n === 2)) return n;
  return 'auto'; // Three was the previous default.
}
