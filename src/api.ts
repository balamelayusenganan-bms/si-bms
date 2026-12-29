import { demoPublicBoardFeed } from "./identity-model";
import { createClient } from "@supabase/supabase-js";
import type {
  ServiceReceipt,
  ServiceCase,
  ServiceEvent,
  ServiceAssignee,
  ServiceTracking,
} from "./service-model";
import { serviceStatuses } from "./service-model";
import type {
  Entry,
  Kind,
  Profile,
  Role,
  Output,
  Template,
  Verification,
} from "./model";
import { workdayDeadline, localDate } from "./adart";
import {
  initialProfile,
  normalizeMarwahProfile,
  modules,
  isPublic,
  publicFields,
  readLocal,
  writeLocal,
  entry,
  maskName,
  canReadKind,
  canWriteKind,
} from "./model";
const url = import.meta.env.VITE_SUPABASE_URL,
  key =
    import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY ||
    import.meta.env.VITE_SUPABASE_ANON_KEY;
export const supabase = url && key ? createClient(url, key) : null;
export const demo = !supabase;
export const captchaSiteKey = import.meta.env.VITE_TURNSTILE_SITE_KEY || "";
const check = (err: { message: string } | null) => {
  if (err) throw Error(err.message);
};
export async function getPublic(): Promise<Entry[]> {
  if (!supabase) {
    const rows = readLocal<Entry[]>("records", []);
    return demoPublicBoardFeed(rows.filter(isPublic), rows).map((e) =>
      publicFields({
        ...e,
        data: {
          ...e.data,
          unitName: rows.find((x) => x.id === e.data.unitId)?.title || "",
        },
      }),
    );
  }
  const { data, error } = await supabase.rpc("public_feed");
  check(error);
  return data || [];
}
export async function getRecords(onlyKinds?: Kind[], signal?: AbortSignal) {
  if (!supabase) {
    const r = readLocal<Role | null>("role", null);
    return readLocal<Entry[]>("records", []).filter(
      (e) =>
        r &&
        (!onlyKinds || onlyKinds.includes(e.kind)) &&
        canReadKind(e.kind, r) &&
        (r !== "koordinator" ||
          !["program", "activity"].includes(e.kind) ||
          e.data.bidang === "B01") &&
        (e.kind !== "internal_complaint" ||
          (r === "bala"
            ? e.data.demoOwner === "bala"
            : e.data.recipient === r)) &&
        (r !== "bala" ||
          (e.kind === "member"
            ? e.id ===
              readLocal<Entry[]>("records", []).find(
                (x) => x.kind === "member" && x.status === "Aktif",
              )?.id
            : e.kind === "annual_report"
              ? e.status === "Disetujui" && e.data.publicToMembers === "Ya"
              : e.kind === "internal_complaint")),
    );
  }
  let rows: Entry[] = [];
  for (let offset = 0; ; offset += 500) {
    let query = supabase.from("records").select("*");
    if (onlyKinds) query = query.in("kind", onlyKinds);
    const paged = query
      .order("created_at", { ascending: false })
      .order("id")
      .range(offset, offset + 499);
    const { data, error } = await (signal ? paged.abortSignal(signal) : paged);
    check(error);
    rows.push(...(data || []));
    if ((data || []).length < 500) break;
  }
  return rows;
}
export async function saveRecord(e: Entry) {
  if (!e.title.trim()) throw Error("Nama / judul wajib diisi.");
  if (
    e.kind === "finance" &&
    (!/^[0-9]{1,15}$/.test(e.data.amount || "") || Number(e.data.amount) <= 0)
  )
    throw Error("Jumlah transaksi wajib lebih dari nol.");
  if (e.kind === "program" && !/^\d{4}$/.test(e.data.year || ""))
    throw Error("Tahun program wajib 4 digit.");
  if (!supabase) {
    const rows = readLocal<Entry[]>("records", []);
    const old = rows.find((x) => x.id === e.id);
    const role = readLocal<Role>("role", "admin");
    if (
      e.kind === "member" &&
      e.status === "Aktif" &&
      old?.status !== "Aktif"
    ) {
      if (!e.data.memberType || !e.data.approvalRef)
        throw Error("Isi jenis Bala dan dasar persetujuan.");
      if (
        e.data.memberType === "Bala Biasa" &&
        ["eligibleWni", "eligibleAge", "conduct", "adartConsent"].some(
          (k) => e.data[k] !== "Ya",
        )
      )
        throw Error("Verifikasi semua syarat Pasal 13.");
    }
    if (e.kind === "internal_complaint") {
      if (role === "bala") {
        if (old) throw Error("Pengaduan sudah dikirim.");
        if (!rows.some((x) => x.kind === "member" && x.status === "Aktif"))
          throw Error("Relasi Bala aktif wajib.");
        e = {
          ...e,
          status: "Diterima",
          data: {
            recipient: e.data.recipient,
            description: e.data.description,
            evidence: e.data.evidence || "",
            estimatedDue: workdayDeadline(localDate()),
            demoOwner: "bala",
          },
        };
      } else if (role !== e.data.recipient) throw Error("Akses ditolak.");
    }
    if (e.data.programId && ["activity", "finance"].includes(e.kind))
      e = {
        ...e,
        data: {
          ...e.data,
          bidang:
            rows.find((x) => x.id === e.data.programId)?.data.bidang || "",
        },
      };
    if (role === "koordinator" && !old && !e.data.bidang) e.data.bidang = "B01";
    if (role === "koordinator" && e.data.bidang !== "B01")
      throw Error("Akses bidang ditolak.");
    if (
      e.kind === "finance" &&
      e.status === "Tercatat" &&
      e.data.direction === "Pengeluaran" &&
      !["Disetujui", "Tercatat"].includes(old?.status || "")
    )
      throw Error("Pengeluaran memerlukan persetujuan Ketua.");
    if (
      ["finance", "cooperation", "annual_report"].includes(e.kind) &&
      e.status === "Disetujui" &&
      old?.status !== "Disetujui"
    )
      throw Error("Gunakan persetujuan dari akun Ketua.");
    if (
      old &&
      ["finance", "cooperation", "annual_report"].includes(e.kind) &&
      ["Disetujui", "Tercatat", "Selesai", "Diperiksa"].includes(old.status) &&
      JSON.stringify(e.data) !== JSON.stringify(old.data)
    )
      throw Error("Data telah dikunci, buat revisi terpisah.");
    e = {
      ...e,
      title: e.title.trim(),
      program_id: e.data.programId || null,
      unit_id: e.data.unitId || null,
    };
    if (e.kind === "unit") {
      let parent = e.unit_id;
      const seen = new Set([e.id]);
      while (parent) {
        if (seen.has(parent))
          throw Error("Relasi induk unit tidak boleh melingkar.");
        seen.add(parent);
        parent = rows.find((r) => r.id === parent)?.data.unitId || null;
      }
    }
    if (e.kind === "member") {
      e.member_number = old?.member_number || null;
      e.verification_token = old?.verification_token || null;
      if (e.status === "Aktif") {
        if (!e.member_number) {
          const seq = readLocal("member_seq", 0) + 1;
          writeLocal("member_seq", seq);
          e.member_number =
            "BMS-" +
            new Date().getFullYear() +
            "-" +
            String(seq).padStart(6, "0");
        }
        if (!e.verification_token) e.verification_token = crypto.randomUUID();
      } else e.verification_token = null;
    }
    writeLocal("records", [e, ...rows.filter((x) => x.id !== e.id)]);
    if (e.kind === "aspiration") {
      const c = ensureLocalCase(e);
      if (old && old.status !== e.status) {
        localServiceEvent(e.id, "status", e.status);
        updateLocalCase(c, {});
      }
    }
    auditLocal(old ? "Perbarui" : "Tambah", e);
    return;
  }
  const { data, error } = await supabase
    .from("records")
    .upsert({
      id: e.id,
      kind: e.kind,
      title: e.title.trim(),
      status: e.status,
      data: e.data,
    })
    .select("id")
    .maybeSingle();
  check(error);
  if (!data) throw Error("Data tidak tersimpan. Periksa hak akses.");
}
export async function deleteRecord(e: Entry) {
  if (
    [
      "aspiration",
      "internal_complaint",
      "member",
      "board",
      "member_event",
      "finance",
      "decision",
      "oversight",
      "cooperation",
      "annual_report",
    ].includes(e.kind)
  )
    throw Error("Pengajuan memiliki riwayat register. Gunakan status Ditutup.");
  if (!supabase) {
    const rows = readLocal<Entry[]>("records", []);
    if (
      rows.some((x) => x.data.programId === e.id || x.data.unitId === e.id) ||
      readLocal<Output[]>("outputs", []).some((x) => x.source_id === e.id)
    )
      throw Error("Data masih dirujuk oleh modul lain.");
    if ((await listFiles(e)).length) throw Error("Hapus lampiran lebih dulu.");
    writeLocal(
      "records",
      rows.filter((x) => x.id !== e.id),
    );
    auditLocal("Hapus", e);
    return;
  }
  const { data, error } = await supabase
    .from("records")
    .delete()
    .eq("id", e.id)
    .select("id")
    .maybeSingle();
  check(error);
  if (!data) throw Error("Penghapusan ditolak.");
}
export async function getProfile(): Promise<Profile> {
  if (!supabase)
    return normalizeMarwahProfile({
      ...initialProfile,
      registrationOpen: "Ya",
      aspirationOpen: "Ya",
      ...readLocal("profile", {}),
    });
  const { data, error } = await supabase.rpc("public_profile");
  check(error);
  return normalizeMarwahProfile({ ...initialProfile, ...data });
}
export async function getPrivateProfile(): Promise<Profile> {
  if (!supabase) return getProfile();
  const { data, error } = await supabase
    .from("organization")
    .select("data")
    .eq("id", 1)
    .single();
  check(error);
  return normalizeMarwahProfile({ ...initialProfile, ...data?.data });
}
export async function saveProfile(profile: Profile): Promise<Profile> {
  if (
    profile.expenseThreshold &&
    (!/^\d{1,15}$/.test(profile.expenseThreshold) ||
      !profile.expenseThresholdRef.trim())
  )
    throw Error(
      "Batas nominal harus berupa rupiah bulat dan memiliki nomor keputusan BMS.",
    );
  if (
    (profile.registrationOpen === "Ya" || profile.aspirationOpen === "Ya") &&
    !profile.privacy.trim()
  )
    throw Error("Isi kebijakan privasi sebelum membuka formulir.");
  if (!supabase) {
    writeLocal("profile", profile);
    return normalizeMarwahProfile(profile);
  }
  // Request the saved row: an UPDATE blocked by RLS can otherwise return
  // without an error while changing zero rows.
  const { data, error } = await supabase
    .from("organization")
    .update({ data: profile })
    .eq("id", 1)
    .select("data")
    .maybeSingle();
  check(error);
  if (!data?.data)
    throw Error(
      "Profil tidak tersimpan. Periksa akses Admin utama atau masuk kembali, lalu coba lagi.",
    );
  return normalizeMarwahProfile({ ...initialProfile, ...data.data });
}
export async function submitPublic(
  kind: "member" | "aspiration",
  title: string,
  data: Record<string, string>,
  token = "",
) {
  if (!supabase) {
    const p = await getProfile();
    if ((kind === "member" ? p.registrationOpen : p.aspirationOpen) !== "Ya")
      throw Error("Formulir sedang ditutup.");
    const e = entry(
      kind,
      title,
      kind === "member" ? "Menunggu verifikasi" : "Diterima",
      data,
    );
    await saveRecord(e);
    if (kind === "aspiration") {
      const c = ensureLocalCase(e);
      return { number: c.number, code: c.tracking_code } as ServiceReceipt;
    }
    return null;
  }
  const response = await fetch("/api/submit", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ kind, title, data, token }),
  });
  const result = await response.json().catch(() => ({
    error:
      "Layanan pengajuan belum dapat dihubungi. Hubungi pengurus; jangan kirim ulang sebelum memastikan status pengajuan.",
  }));
  if (!response.ok || !result.ok)
    throw Error(result.error || "Pengajuan tidak dapat dikirim.");
  if (
    kind === "aspiration" &&
    typeof result.receipt?.number === "string" &&
    typeof result.receipt?.code === "string"
  )
    return result.receipt as ServiceReceipt;
  return null;
}
export async function currentRole(): Promise<Role | null> {
  if (!supabase) return readLocal<Role | null>("role", null);
  const {
    data: { session },
  } = await supabase.auth.getSession();
  if (!session) return null;
  const { data, error } = await supabase
    .from("app_users")
    .select("role")
    .eq("user_id", session.user.id)
    .maybeSingle();
  check(error);
  return data?.role ?? null;
}
export async function signIn(
  email: string,
  password: string,
  role: Role = "admin",
  token = "",
) {
  if (!supabase) {
    writeLocal("role", role);
    return role;
  }
  const identity = email.trim();
  const isNumber = /^BMS-\d{4}-\d{6,}$/i.test(identity);
  if (isNumber) {
    const res = await fetch("/api/bala-account", {
      method: "POST",
      headers: { "content-type": "application/json" },
      cache: "no-store",
      body: JSON.stringify({
        action: "login",
        number: identity.toUpperCase(),
        password,
        token,
      }),
    });
    const result = await res
      .json()
      .catch(() => ({ error: "Layanan login Bala belum tersedia." }));
    if (res.ok && result.social === true) {
      // Shared login must not inherit any existing personal/admin Auth session.
      const {
        data: { session },
      } = await supabase.auth.getSession();
      if (session)
        check((await supabase.auth.signOut({ scope: "local" })).error);
      return "social" as const;
    }
    if (!res.ok || !result.access_token || !result.refresh_token)
      throw Error(result.error || "Login Bala gagal.");
    const { error } = await supabase.auth.setSession({
      access_token: result.access_token,
      refresh_token: result.refresh_token,
    });
    check(error);
  } else {
    const { error } = await supabase.auth.signInWithPassword({
      email: identity,
      password,
    });
    check(error);
  }
  const r = await currentRole();
  if (isNumber && r !== "bala") {
    await supabase.auth.signOut();
    throw Error("Akun Bala tidak tersedia.");
  }
  if (!r) {
    await supabase.auth.signOut();
    throw Error("Akun belum memiliki akses aktif atau sesi lama sudah dicabut. Hubungi Admin Utama.");
  }
  return r;
}
export async function signOut() {
  if (!supabase) {
    writeLocal("role", null);
    return;
  }
  const { error } = await supabase.auth.signOut();
  check(error);
}
type Audit = {
  action: string;
  kind: string;
  record_id: string;
  created_at: string;
  actor?: string;
};
function auditLocal(action: string, e: Entry) {
  const a = readLocal<Audit[]>("audit", []);
  a.unshift({
    action,
    kind: e.kind,
    record_id: e.id,
    created_at: new Date().toISOString(),
  });
  writeLocal("audit", a);
}
export async function getAudit() {
  if (!supabase) return readLocal<Audit[]>("audit", []);
  const { data, error } = await supabase
    .from("audit_log")
    .select("action,kind,record_id,created_at,actor")
    .order("created_at", { ascending: false })
    .limit(200);
  check(error);
  return data as Audit[];
}
export async function verifyMember(
  token: string,
): Promise<Verification | null> {
  if (!/^([a-f0-9-]{36})$/i.test(token)) return null;
  if (!supabase) {
    const rows = readLocal<Entry[]>("records", []);
    const e = rows.find(
      (r) =>
        r.kind === "member" &&
        r.status === "Aktif" &&
        r.verification_token === token,
    );
    return e
      ? {
          number: e.member_number || "",
          initials: maskName(e.title),
          unit: rows.find((r) => r.id === e.data.unitId)?.title || "",
          active: true,
        }
      : null;
  }
  const { data, error } = await supabase.rpc("verify_member", {
    p_token: token,
  });
  check(error);
  return data;
}
export async function getOutputs(): Promise<Output[]> {
  if (!supabase) return readLocal("outputs", []);
  const { data, error } = await supabase
    .from("document_outputs")
    .select("*")
    .order("created_at", { ascending: false });
  check(error);
  return data || [];
}
export async function createOutput(
  e: Entry,
  template: Template,
): Promise<Output> {
  if (!supabase) {
    const rows = readLocal<Entry[]>("records", []),
      p = await getPrivateProfile(),
      out = readLocal<Output[]>("outputs", []);
    const seq = readLocal("document_seq", 0) + 1;
    writeLocal("document_seq", seq);
    const o: Output = {
      id: crypto.randomUUID(),
      number:
        "BMS/REG/" +
        new Date().getFullYear() +
        "/" +
        String(seq).padStart(6, "0"),
      template,
      source_id: e.id,
      source_kind: e.kind,
      snapshot: {
        source: e,
        related:
          template === "program"
            ? rows.filter(
                (x) =>
                  x.data.programId === e.id &&
                  ["activity", "finance"].includes(x.kind),
              )
            : [],
        profile: p,
        unit: rows.find((r) => r.id === e.data.unitId)?.title || "",
      },
      created_at: new Date().toISOString(),
    };
    writeLocal("outputs", [o, ...out]);
    auditLocal("Buat draf", e);
    return o;
  }
  const { data, error } = await supabase.rpc("create_document_output", {
    p_source: e.id,
    p_template: template,
  });
  check(error);
  return data;
}
export type Attachment = { name: string; display: string; size: number };
type DemoFile = Attachment & { content: string };
const privateBucket = "bms-private",
  publicBucket = "bms-public";
const fileName = (f: File) =>
  f.name.replace(/[^a-zA-Z0-9_.-]/g, "_").slice(-90);
const base64 = (f: File) =>
  new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = reject;
    reader.readAsDataURL(f);
  });
function validFile(file: File, publicMedia = false) {
  if (file.size === 0 || file.size > 6 * 1024 * 1024)
    throw Error("Ukuran file maksimal 6 MB.");
  const allowed = publicMedia
    ? ["image/jpeg", "image/png", "image/webp"]
    : [
        "application/pdf",
        "image/jpeg",
        "image/png",
        "image/webp",
        "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      ];
  if (!allowed.includes(file.type)) throw Error("Jenis file tidak diizinkan.");
}
export async function listFiles(e: Entry): Promise<Attachment[]> {
  if (!supabase)
    return readLocal<DemoFile[]>("files_" + e.id, []).map(
      ({ content, ...f }) => f,
    );
  const { data, error } = await supabase.storage
    .from(privateBucket)
    .list(e.id, { limit: 100, sortBy: { column: "name", order: "desc" } });
  check(error);
  return (data || []).map((f) => ({
    name: f.name,
    display: f.name.slice(37),
    size: Number(f.metadata?.size || 0),
  }));
}
export async function uploadFile(e: Entry, f: File) {
  validFile(f);
  const name = crypto.randomUUID() + "_" + fileName(f);
  if (!supabase) {
    if (f.size > 1024 * 1024) throw Error("Demo maksimal 1 MB per file.");
    const rows = readLocal<DemoFile[]>("files_" + e.id, []);
    writeLocal("files_" + e.id, [
      { name, display: f.name, size: f.size, content: await base64(f) },
      ...rows,
    ]);
    return;
  }
  const { error } = await supabase.storage
    .from(privateBucket)
    .upload(e.id + "/" + name, f, { upsert: false });
  check(error);
}
export async function downloadFile(e: Entry, f: Attachment) {
  if (!supabase) {
    const data = readLocal<DemoFile[]>("files_" + e.id, []).find(
      (x) => x.name === f.name,
    )?.content;
    if (!data) throw Error("File tidak tersedia.");
    return data;
  }
  const { data, error } = await supabase.storage
    .from(privateBucket)
    .createSignedUrl(e.id + "/" + f.name, 60, { download: f.display });
  check(error);
  return data!.signedUrl;
}
export async function removeFile(e: Entry, f: Attachment) {
  if (!supabase) {
    writeLocal(
      "files_" + e.id,
      readLocal<DemoFile[]>("files_" + e.id, []).filter(
        (x) => x.name !== f.name,
      ),
    );
    return;
  }
  const { error } = await supabase.storage
    .from(privateBucket)
    .remove([e.id + "/" + f.name]);
  check(error);
}
export async function uploadPublicImage(
  file: File,
  folder: "logo" | "media",
): Promise<string> {
  validFile(file, true);
  if (!supabase) {
    if (file.size > 1024 * 1024) throw Error("Demo maksimal 1 MB.");
    return await base64(file);
  }
  const path = folder + "/" + crypto.randomUUID() + "_" + fileName(file);
  const { error } = await supabase.storage
    .from(publicBucket)
    .upload(path, file, { upsert: false });
  check(error);
  return supabase.storage.from(publicBucket).getPublicUrl(path).data.publicUrl;
}

// Service monitoring. The simulated store is for demo only; real data is server/RLS controlled.
type LocalCase = ServiceCase & { tracking_code: string };
function localServiceEvent(
  id: string,
  event_type: ServiceEvent["event_type"],
  status: string,
  note = "",
  assignee_name = "",
) {
  const events = readLocal<ServiceEvent[]>("service_events", []);
  writeLocal("service_events", [
    {
      id: Math.max(0, ...events.map((e) => e.id)) + 1,
      record_id: id,
      event_type,
      status,
      note,
      assignee_name,
      created_at: new Date().toISOString(),
    },
    ...events,
  ]);
}
function ensureLocalCase(e: Entry): LocalCase {
  const cases = readLocal<LocalCase[]>("service_cases", []);
  const found = cases.find((c) => c.record_id === e.id);
  if (found) return found;
  const seq = readLocal("service_seq", 0) + 1;
  writeLocal("service_seq", seq);
  const now = new Date().toISOString();
  const c = {
    record_id: e.id,
    number:
      "BMS-LAY-" +
      new Date(e.created_at).getFullYear() +
      "-" +
      String(seq).padStart(6, "0"),
    tracking_code: crypto.randomUUID(),
    assignee_id: null,
    created_at: e.created_at,
    updated_at: now,
  };
  writeLocal("service_cases", [c, ...cases]);
  localServiceEvent(e.id, "status", e.status);
  return c;
}
function updateLocalCase(c: LocalCase, patch: Partial<LocalCase>) {
  writeLocal(
    "service_cases",
    readLocal<LocalCase[]>("service_cases", []).map((x) =>
      x.record_id === c.record_id
        ? { ...x, ...patch, updated_at: new Date().toISOString() }
        : x,
    ),
  );
}
function ensureServiceRole() {
  const r = readLocal<Role | null>("role", null);
  if (r !== "admin" && r !== "reviewer") throw Error("Akses ditolak");
}
export async function getServiceCases(): Promise<ServiceCase[]> {
  if (!supabase) {
    ensureServiceRole();
    return readLocal<Entry[]>("records", [])
      .filter((e) => e.kind === "aspiration")
      .map((e) => {
        const { tracking_code, ...c } = ensureLocalCase(e);
        return c;
      });
  }
  const all: ServiceCase[] = [];
  for (let offset = 0; ; offset += 500) {
    const { data, error } = await supabase
      .from("service_cases")
      .select("record_id,number,assignee_id,created_at,updated_at")
      .order("record_id")
      .range(offset, offset + 499);
    check(error);
    all.push(...(data || []));
    if ((data || []).length < 500) break;
  }
  return all;
}
export async function getServiceReceipt(id: string): Promise<ServiceReceipt> {
  if (!supabase) {
    ensureServiceRole();
    const e = readLocal<Entry[]>("records", []).find(
      (e) => e.id === id && e.kind === "aspiration",
    );
    if (!e) throw Error("Pengajuan tidak ditemukan");
    const c = ensureLocalCase(e);
    return { number: c.number, code: c.tracking_code };
  }
  const { data, error } = await supabase
    .from("service_cases")
    .select("number,tracking_code")
    .eq("record_id", id)
    .single();
  check(error);
  return { number: data!.number, code: data!.tracking_code };
}
export async function getServiceEvents(id: string): Promise<ServiceEvent[]> {
  if (!supabase) {
    ensureServiceRole();
    return readLocal<ServiceEvent[]>("service_events", []).filter(
      (e) => e.record_id === id,
    );
  }
  const all: ServiceEvent[] = [];
  for (let offset = 0; ; offset += 500) {
    const { data, error } = await supabase
      .from("service_events")
      .select("*")
      .eq("record_id", id)
      .order("created_at", { ascending: false })
      .order("id", { ascending: false })
      .range(offset, offset + 499);
    check(error);
    all.push(...(data || []));
    if ((data || []).length < 500) break;
  }
  return all;
}
export async function getServiceAssignees(): Promise<ServiceAssignee[]> {
  if (!supabase) {
    ensureServiceRole();
    return readLocal<Entry[]>("records", [])
      .filter((e) => e.kind === "board")
      .map((e) => ({
        id: e.id,
        name: e.title,
        position: e.data.position || "",
        active: e.status === "Aktif",
      }));
  }
  const { data, error } = await supabase.rpc("service_assignees_v130");
  check(error);
  return data || [];
}
export async function updateService(
  id: string,
  status: string,
  assignee: string,
  note: string,
) {
  if (!supabase) {
    ensureServiceRole();
    if (!serviceStatuses.includes(status) || note.trim().length > 4000)
      throw Error("Isian tidak valid");
    const e = readLocal<Entry[]>("records", []).find(
      (e) => e.id === id && e.kind === "aspiration",
    );
    if (!e) throw Error("Pengajuan tidak ditemukan");
    const c = ensureLocalCase(e);
    const a = (await getServiceAssignees()).find((a) => a.id === assignee);
    if (assignee && (!a || (!a.active && assignee !== c.assignee_id)))
      throw Error("Penanggung jawab tidak valid");
    if (status !== e.status) await saveRecord({ ...e, status });
    if ((assignee || null) !== c.assignee_id) {
      updateLocalCase(c, { assignee_id: assignee || null });
      localServiceEvent(id, "assignment", status, "", a?.name || "");
    }
    if (note.trim()) {
      localServiceEvent(id, "note", status, note.trim());
      updateLocalCase(c, {});
    }
    return;
  }
  const { error } = await supabase.rpc("service_update_v130", {
    p_id: id,
    p_status: status,
    p_assignee: assignee || null,
    p_note: note,
  });
  check(error);
}
export async function trackService(
  number: string,
  code: string,
): Promise<ServiceTracking | null> {
  if (!supabase) {
    const c = readLocal<LocalCase[]>("service_cases", []).find(
      (c) =>
        c.number === number.toUpperCase().trim() &&
        c.tracking_code === code.toLowerCase().trim(),
    );
    if (!c) return null;
    const e = readLocal<Entry[]>("records", []).find(
      (e) => e.id === c.record_id && e.kind === "aspiration",
    );
    if (!e) return null;
    const events = readLocal<ServiceEvent[]>("service_events", [])
      .filter((x) => x.record_id === c.record_id && x.event_type === "status")
      .map((x) => ({ status: x.status, created_at: x.created_at }))
      .reverse();
    return {
      number: c.number,
      status: e.status,
      created_at: e.created_at,
      status_at: events.at(-1)?.created_at || c.created_at,
      events,
    };
  }
  const { data, error } = await supabase.rpc("track_service_v130", {
    p_number: number,
    p_code: code,
  });
  check(error);
  return data;
}

export type UserAssignment = {
  user_id: string;
  role: Role;
  bidang_code: string | null;
  member_id: string | null;
};
export async function listAssignments(): Promise<UserAssignment[]> {
  if (!supabase) return readLocal("assignments", []);
  const { data, error } = await supabase.rpc("bms_roles_list");
  check(error);
  return data || [];
}
export async function assignRole(u: UserAssignment) {
  if (!supabase) {
    writeLocal("assignments", [
      ...readLocal<UserAssignment[]>("assignments", []).filter(
        (x) => x.user_id !== u.user_id,
      ),
      u,
    ]);
    return;
  }
  const { error } = await supabase.rpc("bms_assign_role", {
    p_user: u.user_id,
    p_role: u.role,
    p_bidang: u.bidang_code,
    p_member: u.member_id,
  });
  check(error);
}
export async function approveRecord(
  e: Entry,
  action: "approve" | "review" | "return",
) {
  if (!supabase) {
    const r = readLocal<Role>("role", "admin");
    if (
      (action === "review" && r !== "pakar") ||
      (action !== "review" && r !== "ketua")
    )
      throw Error("Peran tidak berwenang.");
    const rows = readLocal<Entry[]>("records", []);
    if (
      e.kind === "finance" &&
      action === "approve" &&
      e.data.direction === "Pengeluaran"
    ) {
      const threshold = readLocal<Profile>(
        "profile",
        initialProfile,
      ).expenseThreshold;
      if (!/^\d{1,15}$/.test(threshold || ""))
        throw Error("Tetapkan batas nominal pengeluaran di Profil website.");
      if (Number(e.data.amount) > Number(threshold) && !e.data.decisionId)
        throw Error("Referensi keputusan Rapat Pengurus wajib.");
    }
    if (
      e.kind === "cooperation" &&
      action === "approve" &&
      e.data.commitment === "Ya" &&
      !e.data.decisionId
    )
      throw Error("Referensi keputusan Rapat Pengurus wajib.");
    if (
      e.kind === "annual_report" &&
      e.data.category === "Tahunan" &&
      action === "approve" &&
      e.status !== "Diperiksa"
    )
      throw Error("LPJ perlu pemeriksaan Pakar.");
    writeLocal(
      "records",
      rows.map((x) =>
        x.id === e.id
          ? {
              ...x,
              status:
                action === "return"
                  ? "Draf"
                  : action === "review"
                    ? "Diperiksa"
                    : "Disetujui",
              updated_at: new Date().toISOString(),
            }
          : x,
      ),
    );
    auditLocal(action, e);
    return;
  }
  const { error } = await supabase.rpc("bms_approval", {
    p_id: e.id,
    p_action: action,
  });
  check(error);
}
export async function importBoard(rows: Entry[]) {
  if (!supabase) {
    const old = readLocal<Entry[]>("records", []);
    writeLocal("records", [...rows, ...old]);
    return;
  }
  const { data, error } = await supabase
    .from("records")
    .insert(
      rows.map((e) => ({
        id: e.id,
        kind: e.kind,
        title: e.title,
        status: e.status,
        data: e.data,
      })),
    )
    .select("id");
  check(error);
  if (data?.length !== rows.length) throw Error("Jumlah impor tidak sesuai.");
}
