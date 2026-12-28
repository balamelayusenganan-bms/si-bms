import type { BalaAccountRow } from "./bala-accounts";
import type { Entry } from "./model";

export type BulkRow = BalaAccountRow & {
  unitId: string;
  unitName: string;
  contact: string;
};
export type BulkResult = {
  row: BulkRow;
  status: "pending" | "processing" | "created" | "failed" | "skipped";
  password?: string;
  detail?: string;
  delivered?: boolean;
};
export type BulkMode = "private" | "social";
export const eligibleForBulk = (
  row: BalaAccountRow,
  mode: BulkMode = "private",
) =>
  row.status === "Aktif" &&
  !!row.number &&
  /^BMS-\d{4}-\d{6,}$/.test(row.number) &&
  (mode === "social" || !row.account_linked) &&
  !row.account_conflict;
export function enrichDirectory(
  rows: BalaAccountRow[],
  records: Entry[],
): BulkRow[] {
  const members = new Map(
    records.filter((r) => r.kind === "member").map((r) => [r.id, r]),
  );
  const units = new Map(
    records.filter((r) => r.kind === "unit").map((r) => [r.id, r.title]),
  );
  return rows.map((row) => {
    const member = members.get(row.member_id);
    const unitId = member?.unit_id || member?.data.unitId || "";
    return {
      ...row,
      unitId,
      unitName:
        units.get(unitId) || (unitId ? "Unit belum tersedia" : "Tanpa unit"),
      contact: member?.data.contact || "",
    };
  });
}
export function filterBulkRows(
  rows: BulkRow[],
  search: string,
  unit: string,
  account: string,
  mode: BulkMode = "private",
) {
  const query = search.trim().toLocaleLowerCase("id");
  return rows.filter(
    (row) =>
      (unit === "all" || row.unitId === unit) &&
      (account === "all" ||
        (account === "eligible" && eligibleForBulk(row, mode)) ||
        (account === "linked" && row.account_linked) ||
        (account === "restricted" && row.status === "Aktif" && row.account_linked && row.must_change) ||
        (account === "social" && row.social_enabled) ||
        (account === "social_pending" &&
          row.social_enabled &&
          !row.social_last_login_at) ||
        (account === "blocked" &&
          !eligibleForBulk(row, mode) &&
          !row.account_linked)) &&
      [row.title, row.number || "", row.status, row.unitName]
        .join(" ")
        .toLocaleLowerCase("id")
        .includes(query),
  );
}
export function toggleVisibleSelection(
  selected: string[],
  visible: BulkRow[],
  checked: boolean,
  mode: BulkMode = "private",
) {
  const set = new Set(selected);
  for (const row of visible.filter((row) => eligibleForBulk(row, mode))) {
    if (checked) set.add(row.member_id);
    else set.delete(row.member_id);
  }
  return [...set];
}
export function selectedBulkRows(
  rows: BulkRow[],
  ids: string[],
  mode: BulkMode = "private",
) {
  const requested = new Set(ids);
  return [
    ...new Map(
      rows
        .filter(
          (row) => eligibleForBulk(row, mode) && requested.has(row.member_id),
        )
        .map((row) => [row.member_id, row]),
    ).values(),
  ];
}
// Accept only one unambiguous Indonesian mobile contact. No guessed recipients.
export function whatsappNumber(contact: string): string | null {
  let n = contact.trim();
  if (!/^[+\d][\d ()-]*$/.test(n)) return null;
  n = n.replace(/[ ()-]/g, "");
  if (n.startsWith("+62")) n = n.slice(1);
  else if (n.startsWith("08")) n = "62" + n.slice(1);
  if (!/^628\d{8,11}$/.test(n)) return null;
  return n;
}
// Never auto-open an ambiguous or stale directory contact.
export function deliveryContact(row: BulkRow, current: BulkRow[]) {
  const live = current.find(r => r.member_id === row.member_id);
  const phone = whatsappNumber(row.contact);
  if (!phone) return { phone: null, reason: "Kontak WhatsApp belum valid." };
  if (!live || live.number !== row.number || live.title !== row.title || live.status !== "Aktif" ||
      !live.account_linked || live.must_change || live.account_conflict || whatsappNumber(live.contact) !== phone)
    return { phone: null, reason: "Data kontak atau keanggotaan berubah." };
  if (current.some(r => r.member_id !== row.member_id && whatsappNumber(r.contact) === phone))
    return { phone: null, reason: "Nomor kontak dipakai lebih dari satu anggota." };
  return { phone, reason: "" };
}
export function deliverySummary(results: BulkResult[]) {
  return {
    ready: results.filter(r => r.status === "created" && !!r.password).length,
    sent: results.filter(r => r.status === "created" && r.delivered === true).length,
  };
}
export function markCredentialSent(results: BulkResult[], id: string): BulkResult[] {
  return results.map(r => r.row.member_id === id && r.status === "created" && r.password
    ? { ...r, password: undefined, delivered: true } : r);
}
export function privateCredentialMessage(
  row: Pick<BalaAccountRow, "title" | "number">,
  password: string,
  loginUrl: string,
) {
  const oneLine = (s: string) => s.replace(/[\r\n\t]+/g, " ").trim();
  return [
    "SI-BMS — AKUN LAYANAN ANGGOTA",
    "Nama: " + oneLine(row.title),
    "Username: " + oneLine(row.number || ""),
    "Kata sandi pribadi awal: " + password,
    "Masuk: " + loginUrl,
    "Gunakan nomor KTA dan kata sandi pribadi ini untuk membuka profil, KTA digital, iuran dan layanan anggota. Tidak wajib mengganti kata sandi saat login pertama. Jangan teruskan pesan ini.",
    "Satu Tanah • Satu Darah • Satu Hati",
  ].join("\n");
}
export function bulkSummary(results: BulkResult[]) {
  return {
    total: results.length,
    created: results.filter((x) => x.status === "created").length,
    failed: results.filter((x) => x.status === "failed").length,
    skipped: results.filter((x) => x.status === "skipped").length,
    pending: results.filter(
      (x) => x.status === "pending" || x.status === "processing",
    ).length,
    secrets: results.filter((x) => !!x.password).length,
  };
}
export type BulkFeedback = {
  kind: "success" | "warning" | "error";
  title: string;
  message: string;
  result?: boolean;
};
export function bulkFeedback(results: BulkResult[], processIssue: boolean, refreshIssue: boolean): BulkFeedback {
  const s = bulkSummary(results);
  const counts = `${s.created} berhasil · ${s.failed} gagal/belum terkonfirmasi · ${s.skipped} dilewati · ${s.pending} belum diproses.`;
  const all = s.total > 0 && s.created === s.total;
  if (all && !processIssue && !refreshIssue)
    return { kind: "success", title: "Aktivasi kolektif berhasil", message: counts + " Daftar akun telah diperbarui. Lihat hasil untuk menyiapkan pesan.", result: true };
  const kind = s.created > 0 || s.skipped > 0 || (!processIssue && !refreshIssue && !s.failed) ? "warning" : "error";
  const title = processIssue || s.failed
    ? (s.created ? "Aktivasi berhasil sebagian" : "Aktivasi belum berhasil")
    : refreshIssue ? "Hasil aktivasi perlu diperiksa"
    : s.pending ? "Aktivasi dijeda" : "Aktivasi selesai dengan catatan";
  return {
    kind, title, result: true,
    message: counts
      + (processIssue ? " Ada kendala saat menjalankan proses; lihat rincian di hasil." : "")
      + (refreshIssue ? " Daftar terbaru belum berhasil dimuat. Jangan ulangi aktivasi sebelum memeriksa status." : " Daftar akun telah dimuat ulang.")
      + (s.failed ? " Periksa baris gagal/belum terkonfirmasi. Tidak ada pengulangan otomatis." : "")
      + (s.pending ? " Lihat hasil dan lanjutkan antrean yang tersisa jika sudah siap." : ""),
  };
}

// Sequential requests reuse the authenticated, server-authorized v2.1.4 create flow.
// A failure pauses the queue; failed/ambiguous requests are never retried automatically.
export async function processBulkAccounts(
  pending: BulkRow[],
  freshRows: BalaAccountRow[],
  create: (password: string, memberId: string) => Promise<void>,
  generate: () => string,
  used: Set<string>,
  stopped: () => boolean,
  update: (result: BulkResult) => void,
  options?: { mode: BulkMode; sharedPassword?: string; passwordMode?: "unique" | "shared" },
) {
  const fresh = new Map(freshRows.map((row) => [row.member_id, row]));
  const seen = new Set<string>();
  for (const row of pending) {
    if (stopped()) break;
    if (seen.has(row.member_id)) continue;
    seen.add(row.member_id);
    const live = fresh.get(row.member_id);
    if (
      !live ||
      !eligibleForBulk(live, options?.mode) ||
      live.number !== row.number ||
      live.title !== row.title
    ) {
      update({
        row,
        status: "skipped",
        detail:
          "Data berubah, akun sudah terhubung, atau anggota tidak lagi memenuhi syarat. Periksa daftar terbaru.",
      });
      continue;
    }
    let password: string;
    if (options?.mode === "social" || options?.passwordMode === "shared") {
      if (!options.sharedPassword)
        throw Error("Kata sandi seragam diperlukan.");
      password = options.sharedPassword;
    } else {
      password = generate();
      while (used.has(password)) password = generate();
      used.add(password);
    }
    update({ row, status: "processing" });
    // Stop can be requested during an API call. That call is allowed to settle.
    try {
      await create(password, row.member_id);
      update({
        row,
        status: "created",
        ...(options?.mode === "social" ? {} : { password }),
      });
    } catch (error) {
      update({
        row,
        status: "failed",
        detail:
          error instanceof Error
            ? error.message.slice(0, 300)
            : "Operasi belum terkonfirmasi.",
      });
      break;
    }
  }
}

// The only group message that may contain a password is for public-only social access.
// Strict projection of successful rows; private passwords, contact, QR and tokens are never included.
export function socialGroupMessage(
  results: BulkResult[],
  password: string,
  loginUrl: string,
) {
  const clean = (x: string) => x.replace(/[\r\n\t]+/g, " ").trim();
  const list = results.filter((r) => r.status === "created" && r.row.number);
  return {
    count: list.length,
    text: [
      "SI-BMS — SOSIALISASI INTERNAL BMS",
      "Gunakan nomor KTA masing-masing untuk masuk ke ruang sosialisasi.",
      "Kata sandi sosialisasi bersama: " + password,
      "Masuk: " + loginUrl,
      "",
      ...list.map(
        (r, i) =>
          i + 1 + ". " + clean(r.row.title) + " — " + clean(r.row.number!),
      ),
      "",
      "Tidak wajib mengganti kata sandi untuk sosialisasi. Akses pribadi (KTA digital, profil dan iuran) memerlukan akun pribadi dari admin.",
      "Jangan bagikan kata sandi pribadi di grup.",
      "Satu Tanah • Satu Darah • Satu Hati",
    ].join("\n"),
  };
}
