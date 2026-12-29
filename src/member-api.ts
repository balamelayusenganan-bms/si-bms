import { supabase, demo, saveRecord } from "./api";
import { Entry, entry, readLocal, writeLocal } from "./model";
import { cardOffices, type CardOffice } from "./card-model";
export type InviteRow = {
  member_id: string;
  title: string;
  number: string | null;
  status: string;
  contact_email: string;
  account_linked: boolean;
  invite_id: string | null;
  target_email: string | null;
  expires_at: string | null;
  invite_state: string;
};
export type ProfileRequest = {
  id: string;
  member_id: string;
  title: string;
  before: Record<string, string>;
  changes: Record<string, string>;
  reason: string;
  status: string;
  created_at: string;
  response: string;
};
export type PortalSnapshot = {
  active: boolean;
  member?: Entry;
  unit?: string;
  accountEmail?: string;
  dues?: { date: string; amount: string }[];
  reports?: {
    id: string;
    title: string;
    category: string;
    year: string;
    period: string;
    description: string;
  }[];
  recipients?: string[];
};
export async function rpc<T>(
  name: string,
  args: Record<string, unknown> = {},
): Promise<T> {
  if (!supabase)
    throw Error("Fitur autentikasi nyata memerlukan konfigurasi Supabase.");
  const { data, error } = await supabase.rpc(name, args);
  if (error) throw Error(error.message);
  return data as T;
}
export async function ownCardOffices(member: Entry): Promise<CardOffice[]> {
  if (!demo) return rpc("bms_own_card_offices_v224");
  return cardOffices(member, readLocal<Entry[]>("records", []));
}
export async function portalSnapshot(): Promise<PortalSnapshot> {
  if (!demo) return rpc("bms_portal_snapshot_v21");
  const rows = readLocal<Entry[]>("records", []);
  const m = rows.find((e) => e.kind === "member" && e.status === "Aktif");
  if (!m) return { active: false };
  return {
    active: true,
    member: m,
    unit: rows.find((e) => e.id === m.data.unitId)?.title || "",
    accountEmail: "Demo",
    dues: rows
      .filter(
        (e) =>
          e.kind === "finance" &&
          e.status === "Tercatat" &&
          e.data.memberId === m.id &&
          e.data.source === "Iuran sukarela" &&
          e.data.direction === "Penerimaan",
      )
      .map((e) => ({ date: e.data.date, amount: e.data.amount })),
    reports: rows
      .filter(
        (e) =>
          e.kind === "annual_report" &&
          e.status === "Disetujui" &&
          e.data.publicToMembers === "Ya",
      )
      .map((e) => ({
        id: e.id,
        title: e.title,
        category: e.data.category,
        year: e.data.year,
        period: e.data.period,
        description: e.data.description,
      })),
    recipients: [],
  };
}
export async function profileRequests(): Promise<ProfileRequest[]> {
  if (!demo) return rpc("bms_profile_requests_v21");
  const rows = readLocal<ProfileRequest[]>("profile_requests_v21", []);
  if (readLocal<string>("role", "") === "admin") return rows;
  const m = (await portalSnapshot()).member;
  return rows.filter((q) => q.member_id === m?.id);
}
export async function requestProfile(
  changes: Record<string, string>,
  reason: string,
) {
  if (!demo)
    return rpc("bms_request_profile_v21", {
      p_changes: changes,
      p_reason: reason,
    });
  const m = (await portalSnapshot()).member;
  if (!m) throw Error("Tidak ada Bala aktif.");
  const rows = readLocal<ProfileRequest[]>("profile_requests_v21", []);
  if (rows.some((q) => q.member_id === m.id && q.status === "Menunggu"))
    throw Error("Permintaan sebelumnya masih menunggu.");
  const before = {
    title: m.title,
    contact: m.data.contact || "",
    domicile: m.data.domicile || "",
    email: m.data.email || "",
  };
  const changed = Object.fromEntries(
    Object.entries(changes).filter(
      ([k, v]) => before[k as keyof typeof before] !== v,
    ),
  );
  if (!Object.keys(changed).length) throw Error("Tidak ada perubahan.");
  writeLocal("profile_requests_v21", [
    {
      id: crypto.randomUUID(),
      member_id: m.id,
      title: m.title,
      before,
      changes: changed,
      reason,
      status: "Menunggu",
      created_at: new Date().toISOString(),
      response: "",
    },
    ...rows,
  ]);
}
export async function reviewProfile(
  id: string,
  approve: boolean,
  note: string,
) {
  if (!demo)
    return rpc("bms_review_profile_v21", {
      p_id: id,
      p_approve: approve,
      p_response: note,
    });
  const rows = readLocal<ProfileRequest[]>("profile_requests_v21", []),
    q = rows.find((x) => x.id === id);
  if (!q || q.status !== "Menunggu") throw Error("Permintaan tidak tersedia");
  if (!approve && !note.trim()) throw Error("Isi alasan penolakan.");
  if (approve) {
    const m = readLocal<Entry[]>("records", []).find(
      (x) => x.id === q.member_id && x.status === "Aktif",
    );
    if (!m) throw Error("Bala tidak aktif.");
    const { title, ...data } = q.changes;
    await saveRecord({
      ...m,
      title: title || m.title,
      data: { ...m.data, ...data },
    });
  }
  writeLocal(
    "profile_requests_v21",
    rows.map((x) =>
      x.id === id
        ? { ...x, status: approve ? "Disetujui" : "Ditolak", response: note }
        : x,
    ),
  );
}
export async function linkBoard(
  board: Entry,
  member: string,
  contact: string,
  domicile: string,
  email: string,
) {
  if (!demo)
    return rpc("bms_board_member_v21", {
      p_board: board.id,
      p_member: member || null,
      p_contact: contact,
      p_domicile: domicile,
      p_email: email,
    });
  if (board.data.memberId) throw Error("Pengurus sudah terhubung.");
  if (!member) {
    if (!contact.trim() || !domicile.trim())
      throw Error("Kontak dan domisili wajib diisi.");
    if (
      readLocal<Entry[]>("records", []).some(
        (e) =>
          e.kind === "member" &&
          e.title.trim().toLowerCase() === board.title.trim().toLowerCase(),
      )
    )
      throw Error("Periksa data yang sudah ada.");
    const m = entry("member", board.title, "Menunggu verifikasi", {
      contact,
      domicile,
      email,
      description:
        "Input dibantu dari kepengurusan. Verifikasi AD/ART diperlukan.",
    });
    await saveRecord(m);
    member = m.id;
  }
  await saveRecord({ ...board, data: { ...board.data, memberId: member } });
}
