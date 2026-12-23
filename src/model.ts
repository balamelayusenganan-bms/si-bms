export type Role = "admin" | "editor" | "bendahara" | "reviewer";
export type Kind =
  | "member"
  | "board"
  | "program"
  | "activity"
  | "article"
  | "aspiration"
  | "letter"
  | "meeting"
  | "finance"
  | "asset"
  | "document"
  | "unit";
export type Entry = {
  id: string;
  kind: Kind;
  title: string;
  status: string;
  data: Record<string, string>;
  created_at: string;
  updated_at?: string;
  program_id?: string | null;
  unit_id?: string | null;
  member_number?: string | null;
  verification_token?: string | null;
};
export type Field = {
  name: string;
  label: string;
  type?:
    | "text"
    | "textarea"
    | "date"
    | "number"
    | "email"
    | "select"
    | "program"
    | "unit";
  options?: string[];
  required?: boolean;
};
type Module = {
  label: string;
  single: string;
  summary: string;
  statuses: string[];
  fields: Field[];
  roles: Role[];
};
const f = (
  name: string,
  label: string,
  type: Field["type"] = "text",
  required = false,
  options?: string[],
): Field => ({ name, label, type, required, options });
const content = f("description", "Uraian", "textarea");
const date = f("date", "Tanggal", "date");
const relate = f("programId", "Program kerja terkait", "program");
const editorial: Role[] = ["admin", "editor"];
const review: Role[] = ["admin", "reviewer"];
export const modules: Record<Kind, Module> = {
  member: {
    label: "Keanggotaan",
    single: "Anggota",
    summary: "Pendaftaran, verifikasi dan nomor anggota.",
    statuses: ["Menunggu verifikasi", "Aktif", "Ditolak", "Nonaktif"],
    roles: review,
    fields: [
      f("contact", "Nomor HP / kontak", "text", true),
      f("email", "Email", "email"),
      f("domicile", "Domisili", "text", true),
      f("unitId", "Unit organisasi", "unit"),
      content,
    ],
  },
  board: {
    label: "Kepengurusan",
    single: "Pengurus",
    summary: "Jabatan, unit organisasi dan masa bakti.",
    statuses: ["Aktif", "Nonaktif"],
    roles: editorial,
    fields: [
      f("position", "Jabatan", "text", true),
      f("unitId", "Unit organisasi", "unit"),
      f(
        "public",
        "Tampilkan nama & jabatan di portal publik",
        "select",
        false,
        ["Tidak", "Ya"],
      ),
      f("start", "Awal masa bakti", "date"),
      f("end", "Akhir masa bakti", "date"),
      content,
    ],
  },
  program: {
    label: "Program kerja",
    single: "Program",
    summary: "Rencana, target dan evaluasi program kerja.",
    statuses: ["Rencana", "Berjalan", "Selesai", "Ditunda"],
    roles: editorial,
    fields: [
      f("year", "Tahun", "number", true),
      f("owner", "Penanggung jawab"),
      f("target", "Target / indikator", "textarea", true),
      f("budget", "Rencana anggaran (Rp)", "number"),
      f("unitId", "Unit penanggung jawab", "unit"),
      content,
    ],
  },
  activity: {
    label: "Kegiatan",
    single: "Kegiatan",
    summary: "Agenda, pelaksanaan dan dokumentasi kegiatan.",
    statuses: ["Draf", "Terjadwal", "Selesai", "Dipublikasikan"],
    roles: editorial,
    fields: [
      relate,
      date,
      f("place", "Lokasi"),
      f("owner", "Penanggung jawab"),
      f("category", "Kategori", "select", true, [
        "Sosial",
        "Adat dan budaya",
        "Organisasi",
        "Pendidikan",
        "Lainnya",
      ]),
      f("photo", "URL foto publik"),
      f("result", "Hasil / capaian kegiatan", "textarea"),
      f("public", "Tampilkan di portal publik", "select", false, [
        "Tidak",
        "Ya",
      ]),
      content,
    ],
  },
  article: {
    label: "Publikasi",
    single: "Artikel",
    summary: "Berita, adat, budaya dan informasi publik.",
    statuses: ["Draf", "Dipublikasikan"],
    roles: editorial,
    fields: [
      f("category", "Kategori", "select", true, [
        "Berita",
        "Adat dan budaya",
        "Pengumuman",
      ]),
      date,
      f("photo", "URL foto publik"),
      f("description", "Isi artikel", "textarea", true),
    ],
  },
  aspiration: {
    label: "Aspirasi masyarakat",
    single: "Aspirasi",
    summary: "Penerimaan aspirasi dan tindak lanjut.",
    statuses: ["Diterima", "Diproses", "Ditindaklanjuti", "Ditutup"],
    roles: review,
    fields: [
      f("sender", "Nama pengirim"),
      f("contact", "Kontak"),
      f("description", "Isi aspirasi", "textarea", true),
    ],
  },
  letter: {
    label: "Surat-menyurat",
    single: "Surat",
    summary: "Register surat dan dokumen administrasi.",
    statuses: ["Draf", "Tercatat", "Diarsipkan"],
    roles: editorial,
    fields: [
      f("direction", "Jenis surat", "select", true, ["Masuk", "Keluar"]),
      f("number", "Nomor surat"),
      date,
      f("party", "Asal / tujuan"),
      content,
    ],
  },
  meeting: {
    label: "Rapat",
    single: "Rapat",
    summary: "Agenda, kehadiran dan notulen.",
    statuses: ["Rencana", "Selesai"],
    roles: editorial,
    fields: [
      date,
      f("place", "Tempat"),
      f("attendees", "Daftar peserta", "textarea"),
      f("minutes", "Notulen dan keputusan", "textarea"),
    ],
  },
  finance: {
    label: "Keuangan",
    single: "Transaksi",
    summary: "Penerimaan, pengeluaran dan saldo kas.",
    statuses: ["Draf", "Tercatat"],
    roles: ["admin", "bendahara"],
    fields: [
      f("direction", "Jenis transaksi", "select", true, [
        "Penerimaan",
        "Pengeluaran",
      ]),
      f("amount", "Jumlah (Rp)", "number", true),
      date,
      relate,
      f("reference", "Nomor bukti"),
      content,
    ],
  },
  asset: {
    label: "Inventaris",
    single: "Aset",
    summary: "Register aset dan kondisi barang.",
    statuses: ["Baik", "Rusak", "Hilang", "Dihapus"],
    roles: editorial,
    fields: [
      f("number", "Kode aset"),
      f("qty", "Jumlah", "number", true),
      f("place", "Lokasi"),
      f("owner", "Penanggung jawab"),
      content,
    ],
  },
  unit: {
    label: "Unit organisasi",
    single: "Unit",
    summary: "Master wilayah, cabang dan relasi induk organisasi.",
    statuses: ["Aktif", "Nonaktif"],
    roles: ["admin"],
    fields: [
      f("level", "Tingkat / jenis unit", "text", true),
      f("unitId", "Unit induk", "unit"),
      f("code", "Kode unit"),
      f("address", "Alamat / wilayah"),
      content,
    ],
  },
  document: {
    label: "Arsip digital",
    single: "Arsip",
    summary: "Register bukti dan tautan dokumen.",
    statuses: ["Aktif", "Diarsipkan"],
    roles: editorial,
    fields: [
      f("number", "Nomor dokumen"),
      f("type", "Jenis arsip", "select", false, [
        "AD/ART",
        "SK",
        "Surat",
        "Bukti kegiatan",
        "Laporan",
        "Lainnya",
      ]),
      date,
      relate,
      f("url", "Tautan dokumen"),
      content,
    ],
  },
};
export const kinds = Object.keys(modules) as Kind[];
export type Profile = {
  tagline: string;
  about: string;
  vision: string;
  mission: string;
  address: string;
  contact: string;
  logo: string;
  legal: string;
  adart: string;
  privacy: string;
  signatory: string;
  position: string;
  place: string;
  registrationOpen: string;
  aspirationOpen: string;
  primary: string;
  gold: string;
};
export const initialProfile: Profile = {
  tagline: "Merawat identitas, memperkuat kebersamaan.",
  about: "",
  vision: "",
  mission: "",
  address: "",
  contact: "",
  logo: "",
  legal: "",
  adart: "",
  privacy: "",
  signatory: "",
  position: "",
  place: "",
  registrationOpen: "Tidak",
  aspirationOpen: "Tidak",
  primary: "#111111",
  gold: "#d4af37",
};
export const rupiah = (n: number) =>
  new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  }).format(n);
export function readableDate(v?: string) {
  if (!v) return "—";
  const d = new Date(v.length === 10 ? v + "T00:00:00" : v);
  return Number.isNaN(d.getTime())
    ? "—"
    : new Intl.DateTimeFormat("id-ID", { dateStyle: "medium" }).format(d);
}
export function isPublic(e: Entry) {
  return (
    (e.kind === "article" && e.status === "Dipublikasikan") ||
    (e.kind === "activity" &&
      (e.status === "Dipublikasikan" ||
        (["Terjadwal", "Selesai"].includes(e.status) &&
          e.data.public === "Ya"))) ||
    (e.kind === "board" && e.status === "Aktif" && e.data.public === "Ya")
  );
}
export function entry(
  kind: Kind,
  title: string,
  status: string,
  data: Entry["data"],
): Entry {
  return {
    id: crypto.randomUUID(),
    kind,
    title,
    status,
    data,
    created_at: new Date().toISOString(),
  };
}
export function readLocal<T>(key: string, fallback: T): T {
  try {
    return (
      JSON.parse(localStorage.getItem("bms_v1_" + key) || "null") ?? fallback
    );
  } catch {
    return fallback;
  }
}
export function writeLocal(key: string, data: unknown) {
  localStorage.setItem("bms_v1_" + key, JSON.stringify(data));
}
export function safeUrl(v?: string) {
  if (!v) return "";
  if (/^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(v)) return v;
  try {
    const u = new URL(v);
    return u.protocol === "https:" || u.protocol === "http:" ? u.href : "";
  } catch {
    return "";
  }
}

export type Template =
  "member" | "letter" | "meeting" | "activity" | "program" | "finance";
export const templateNames: Record<Template, string> = {
  member: "Surat keterangan keanggotaan",
  letter: "Lembar administrasi surat",
  meeting: "Notulen rapat",
  activity: "Laporan kegiatan",
  program: "Draf LPJ program",
  finance: "Bukti transaksi",
};
export const templateFor = (e: Entry, role: Role): Template | null =>
  !modules[e.kind].roles.includes(role)
    ? null
    : e.kind === "member"
      ? e.status === "Aktif"
        ? "member"
        : null
      : e.kind === "program"
        ? role === "admin"
          ? "program"
          : null
        : ["letter", "meeting", "activity", "finance"].includes(e.kind)
          ? (e.kind as Template)
          : null;
export type Output = {
  id: string;
  number: string;
  template: Template;
  source_id: string;
  source_kind: Kind;
  snapshot: {
    source: Entry;
    related: Entry[];
    profile: Profile;
    unit?: string;
  };
  created_at: string;
};
export type Verification = {
  number: string;
  initials: string;
  unit: string;
  active: boolean;
};
export function maskName(name: string) {
  return name
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .map((w) => w[0] + ".")
    .join(" ");
}
export const publicFields = (e: Entry): Entry => ({
  ...e,
  member_number: null,
  verification_token: null,
  data: Object.fromEntries(
    Object.entries(e.data).filter(([k]) =>
      e.kind === "board"
        ? ["position", "start", "end", "unitName"].includes(k)
        : ["description", "category", "date", "photo", "place"].includes(k),
    ),
  ),
});

// New marwah colors: legacy default values are upgraded at read time, without a database write.
export function normalizeMarwahProfile(p: Profile): Profile {
  return {
    ...p,
    privacy: typeof p.privacy === "string" ? p.privacy : "",
    registrationOpen: p.registrationOpen === "Ya" ? "Ya" : "Tidak",
    aspirationOpen: p.aspirationOpen === "Ya" ? "Ya" : "Tidak",
    primary:
      typeof p.primary !== "string" ||
      !/^#[a-f0-9]{6}$/i.test(p.primary) ||
      p.primary.toLowerCase() === "#164b3c"
        ? "#111111"
        : p.primary,
    gold:
      typeof p.gold !== "string" ||
      !/^#[a-f0-9]{6}$/i.test(p.gold) ||
      p.gold.toLowerCase() === "#d5b46e"
        ? "#d4af37"
        : p.gold,
  };
}
