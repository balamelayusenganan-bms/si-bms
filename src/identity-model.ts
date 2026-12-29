import type { Entry } from "./model";
import { bidang } from "./adart";
export function normalizedName(value?: string) {
  return (value || "")
    .normalize("NFKC")
    .toLocaleLowerCase("id-ID")
    .replace(/[\p{P}\p{S}]+/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
}
export function normalizedPhone(value?: string) {
  const raw = (value || "").trim();
  if (!/^[+\d().\s-]+$/.test(raw)) return "";
  let digits = raw.replace(/\D/g, "");
  if (digits.startsWith("62")) digits = "0" + digits.slice(2);
  return digits.length >= 7 ? digits : "";
}
export function duplicateReasons(a: Entry, b: Entry) {
  if (a.id === b.id) return [];
  const keys: string[] = [];
  const n = normalizedName(a.title),
    p = normalizedPhone(a.data.contact),
    em = (a.data.email || "").trim().toLowerCase();
  if (n && n === normalizedName(b.title)) keys.push("Nama sama");
  if (p && p === normalizedPhone(b.data.contact)) keys.push("Nomor HP sama");
  if (em && em === b.data.email?.trim().toLowerCase()) keys.push("Email sama");
  return keys;
}
export const eligibleDuplicate = (e: Entry) =>
  e.kind === "member" &&
  ["Menunggu verifikasi", "Ditolak"].includes(e.status) &&
  !e.member_number &&
  !e.verification_token;
export const eligibleMain = (e: Entry) =>
  e.kind === "member" &&
  e.status === "Aktif" &&
  !!e.member_number &&
  !!e.verification_token;
export type BoardGroup =
  | "kehormatan"
  | "pembina"
  | "pakar"
  | "ketua"
  | "wakil"
  | "sekretaris"
  | "bendahara"
  | "bidang"
  | "lain";
export function boardGroup(e: Entry): BoardGroup {
  const title = normalizedName(e.data.position);
  if (bidang.some(([code]) => code === e.data.bidang)) return "bidang";
  if (
    /\b(dewan|sesepuh)\b/.test(title) ||
    /^(pembina|pakar|penasihat|penasehat|kehormatan)/.test(title)
  ) {
    if (
      /\b(kehormatan|sesepuh)\b/.test(title) &&
      !/\b(pembina|pakar)\b/.test(title)
    )
      return "kehormatan";
    if (/\bpembina\b/.test(title)) return "pembina";
    if (/\bpakar\b/.test(title)) return "pakar";
    return "lain";
  }
  if (/\b(bidang|seksi|divisi)\b/.test(title)) return "lain";
  if (/\bwakil\s+ketua\b/.test(title)) return "wakil";
  if (/^ketua(\s|$)/.test(title)) return "ketua";
  if (/\bsekretaris\b/.test(title) || /\bsekretariat\b/.test(title))
    return "sekretaris";
  if (/\bbendahara\b/.test(title)) return "bendahara";
  return "lain";
}
// Display order only; do not change stored records, publication, or permissions.
// Match the diagram's group order and the existing AD/ART bidang order.
const publicBoardOrder: BoardGroup[] = [
  "kehormatan", "pembina", "pakar", "ketua", "wakil", "sekretaris",
  "bendahara", "bidang", "lain",
];
function fieldPositionOrder(position?: string) {
  const label = normalizedName(position);
  if (/^koordinator\b/.test(label)) return 0;
  if (/^wakil\s+koordinator\b/.test(label)) return 1;
  if (/^anggota\b/.test(label)) return 2;
  return 3;
}
export function publicBoardRows(rows: Entry[]): Entry[] {
  // Incoming public feed is ordered by linked KTA (numbers never sent).
  // Preserve that order among records of the same bidang and rank.
  const ranked = rows.map((entry, index) => {
    const group = boardGroup(entry);
    return {
      entry, index, group: publicBoardOrder.indexOf(group),
      field: group === "bidang" ? bidang.findIndex(([code]) => code === entry.data.bidang) : 0,
      rank: group === "bidang" ? fieldPositionOrder(entry.data.position) : 0,
    };
  });
  return ranked.sort((a, b) =>
    a.group - b.group || a.field - b.field || a.rank - b.rank || a.index - b.index
  ).map(({entry}) => entry);
}
// For local demo only: order before publicFields removes private data.
// Production performs an equivalent ordering in public_feed without returning KTA.
export function demoPublicBoardFeed(visible: Entry[], records: Entry[]): Entry[] {
  const numbers = new Map(records.filter(eligibleMain).map(m => [
    m.id, /^BMS-(\d{4})-(\d{6})$/.exec(m.member_number || ""),
  ]));
  const boards = visible.filter(e => e.kind === "board").map(entry => {
    const match = numbers.get(entry.data.memberId);
    return {entry, sequence: match ? Number(match[2]) : Number.MAX_SAFE_INTEGER,
      year: match ? Number(match[1]) : Number.MAX_SAFE_INTEGER};
  });
  boards.sort((a, b) => a.sequence - b.sequence || a.year - b.year ||
    a.entry.title.localeCompare(b.entry.title, "id") ||
    (b.entry.created_at || "").localeCompare(a.entry.created_at || "") ||
    a.entry.id.localeCompare(b.entry.id));
  return [...visible.filter(e => e.kind !== "board"), ...boards.map(x => x.entry)];
}
export function hierarchyUnits(rows: Entry[]) {
  const groups = new Map<string, Entry[]>();
  for (const e of rows.filter(
    (x) => x.kind === "board" && x.status === "Aktif",
  )) {
    const unit = e.data.unitName?.trim() || "Unit belum ditentukan";
    if (!groups.has(unit)) groups.set(unit, []);
    groups.get(unit)!.push(e);
  }
  return [...groups.entries()]
    .sort(([a], [b]) => a.localeCompare(b, "id"))
    .map(([unit, entries]): [string, Entry[]] => [unit, publicBoardRows(entries)]);
}
// ID pengurus is a display of recorded office, not an independent credential.
// It is printable only for a linked active Bala and active board record.
export function linkedBoardMember(board: Entry, rows: Entry[]) {
  if (
    board.kind !== "board" ||
    board.status !== "Aktif" ||
    !board.data.memberId
  )
    return undefined;
  const day = new Date().toLocaleDateString("sv-SE", {
    timeZone: "Asia/Pontianak",
  });
  if (
    (board.data.start && board.data.start > day) ||
    (board.data.end && board.data.end < day)
  )
    return undefined;
  return rows.find((e) => e.id === board.data.memberId && eligibleMain(e));
}
