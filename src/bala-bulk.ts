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
};
export const eligibleForBulk = (row: BalaAccountRow) =>
  row.status === "Aktif" &&
  !!row.number &&
  /^BMS-\d{4}-\d{6,}$/.test(row.number) &&
  !row.account_linked &&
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
) {
  const query = search.trim().toLocaleLowerCase("id");
  return rows.filter(
    (row) =>
      (unit === "all" || row.unitId === unit) &&
      (account === "all" ||
        (account === "eligible" && eligibleForBulk(row)) ||
        (account === "linked" && row.account_linked) ||
        (account === "blocked" &&
          !eligibleForBulk(row) &&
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
) {
  const set = new Set(selected);
  for (const row of visible.filter(eligibleForBulk)) {
    if (checked) set.add(row.member_id);
    else set.delete(row.member_id);
  }
  return [...set];
}
export function selectedBulkRows(rows: BulkRow[], ids: string[]) {
  const requested = new Set(ids);
  return [
    ...new Map(
      rows
        .filter((row) => eligibleForBulk(row) && requested.has(row.member_id))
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
export function privateCredentialMessage(
  row: Pick<BalaAccountRow, "title" | "number">,
  password: string,
  loginUrl: string,
) {
  const oneLine = (s: string) => s.replace(/[\r\n\t]+/g, " ").trim();
  return [
    "SI-BMS — akses pribadi",
    "Nama: " + oneLine(row.title),
    "Username: " + oneLine(row.number || ""),
    "Kata sandi sementara: " + password,
    "Masuk: " + loginUrl,
    "Ganti kata sandi saat pertama masuk. Jangan teruskan pesan ini.",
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
      !eligibleForBulk(live) ||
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
    let password = generate();
    while (used.has(password)) password = generate();
    used.add(password);
    update({ row, status: "processing" });
    // Stop can be requested during an API call. That call is allowed to settle.
    try {
      await create(password, row.member_id);
      update({ row, status: "created", password });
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
