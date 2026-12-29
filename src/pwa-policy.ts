// No credentials or organization records are read or saved by the updater.
export const PWA_CHECK_INTERVAL = 180_000;
export const PWA_RELOAD_COOLDOWN = 180_000;
export const PWA_ATTEMPT_KEY = "si-bms-version-reload";
const publicReadOnly = new Set(["home", "profile", "culture", "news", "agenda", "gallery", "contact", "guide", "privacy", "bala-sosialisasi"]);
export function parseVersion(value: unknown): string | null {
  if (!value || typeof value !== "object") return null;
  const version = (value as { version?: unknown }).version;
  return typeof version === "string" && /^\d{1,6}\.\d{1,6}\.\d{1,6}$/.test(version) ? version : null;
}
// The Bala portal has tabs within admin/dashboard, including unsaved forms.
// Never reload there, nor on any editor, account issuance or service form.
export function isSafeUpdatePage(page: string, role: string | null) {
  return publicReadOnly.has(page) ||
    (!!role && role !== "bala" && ["admin/dashboard", "admin/guide", "admin/role-guide"].includes(page));
}
export type ReloadAttempt = { from: string; to: string; at: number };
export function mayAutoReload(previous: string | null, from: string, to: string, now: number) {
  if (from === to) return false;
  if (!previous) return true;
  try {
    const x = JSON.parse(previous) as Partial<ReloadAttempt>;
    return !(x.from === from && x.to === to && typeof x.at === "number" && now >= x.at && now - x.at < PWA_RELOAD_COOLDOWN);
  } catch { return true; }
}
