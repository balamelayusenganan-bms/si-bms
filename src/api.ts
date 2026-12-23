import { createClient } from "@supabase/supabase-js";
import type {
  Entry,
  Profile,
  Role,
  Output,
  Template,
  Verification,
} from "./model";
import {
  initialProfile,
  modules,
  isPublic,
  publicFields,
  readLocal,
  writeLocal,
  entry,
  maskName,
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
    return rows
      .filter(isPublic)
      .map((e) =>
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
export async function getRecords() {
  if (!supabase) {const r=readLocal<Role|null>("role",null);return readLocal<Entry[]>("records",[]).filter(e=>r&&(modules[e.kind].roles.includes(r)||e.kind==="unit"||(r==="bendahara"&&e.kind==="program")));}
  let rows: Entry[] = [];
  for (let offset = 0; ; offset += 500) {
    const { data, error } = await supabase
      .from("records")
      .select("*")
      .order("created_at", { ascending: false })
      .order("id")
      .range(offset, offset + 499);
    check(error);
    rows.push(...(data || []));
    if ((data || []).length < 500) break;
  }
  return rows;
}
export async function saveRecord(e: Entry) {
  if(!e.title.trim())throw Error("Nama / judul wajib diisi.");
  if(e.kind==="finance"&&(!/^[0-9]{1,15}$/.test(e.data.amount||"")||Number(e.data.amount)<=0))throw Error("Jumlah transaksi wajib lebih dari nol.");
  if(e.kind==="program"&&!/^\d{4}$/.test(e.data.year||""))throw Error("Tahun program wajib 4 digit.");
  if (!supabase) {
    const rows = readLocal<Entry[]>("records", []);
    const old = rows.find((x) => x.id === e.id);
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
    auditLocal(old ? "Perbarui" : "Tambah", e);
    return;
  }
  const { error } = await supabase
    .from("records")
    .upsert({
      id: e.id,
      kind: e.kind,
      title: e.title.trim(),
      status: e.status,
      data: e.data,
    });
  check(error);
}
export async function deleteRecord(e: Entry) {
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
  const { error } = await supabase.from("records").delete().eq("id", e.id);
  check(error);
}
export async function getProfile(): Promise<Profile> {
  if (!supabase)
    return {
      ...initialProfile,
      registrationOpen: "Ya",
      aspirationOpen: "Ya",
      ...readLocal("profile", {}),
    };
  const { data, error } = await supabase.rpc("public_profile");
  check(error);
  return { ...initialProfile, ...data };
}
export async function getPrivateProfile(): Promise<Profile> {
  if (!supabase) return getProfile();
  const { data, error } = await supabase
    .from("organization")
    .select("data")
    .eq("id", 1)
    .single();
  check(error);
  return { ...initialProfile, ...data?.data };
}
export async function saveProfile(profile: Profile) {
  if (!supabase) {
    writeLocal("profile", profile);
    return;
  }
  const { error } = await supabase
    .from("organization")
    .update({ data: profile })
    .eq("id", 1);
  check(error);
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
    return saveRecord(
      entry(
        kind,
        title,
        kind === "member" ? "Menunggu verifikasi" : "Diterima",
        data,
      ),
    );
  }
  const response = await fetch("/api/submit", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ kind, title, data, token }),
  });
  const result = await response
    .json()
    .catch(() => ({ error: "Layanan formulir belum dikonfigurasi." }));
  if (!response.ok || !result.ok)
    throw Error(result.error || "Pengajuan tidak dapat dikirim.");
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
) {
  if (!supabase) {
    writeLocal("role", role);
    return role;
  }
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  check(error);
  const r = await currentRole();
  if (!r) {
    await supabase.auth.signOut();
    throw Error("Akun belum memiliki peran pengurus. Hubungi admin.");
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
