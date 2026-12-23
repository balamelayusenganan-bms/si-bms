import { bidang, meetingTypes } from "./adart";
export type Role =
  | "admin"
  | "editor"
  | "bendahara"
  | "reviewer"
  | "ketua"
  | "wakil"
  | "sekretaris"
  | "kehormatan"
  | "pembina"
  | "pakar"
  | "koordinator"
  | "bala";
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
  | "unit"
  | "decision"
  | "cooperation"
  | "oversight"
  | "internal_complaint"
  | "member_event"
  | "annual_report";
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
    | "unit"
    | "member"
    | "meeting"
    | "decision";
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
const editorial: Role[] = ["admin", "editor", "sekretaris"];
const review: Role[] = ["admin", "reviewer", "sekretaris"];
const fieldCode = f(
  "bidang",
  "Bidang (kode master)",
  "select",
  false,
  bidang.map((b) => b[0]),
);
const decision = f("decisionId", "Keputusan organisasi terkait", "decision");
export const modules: Record<Kind, Module> = {
  member: {
    label: "Keanggotaan",
    single: "Anggota",
    summary: "Pendaftaran, verifikasi dan nomor anggota.",
    statuses: [
      "Menunggu verifikasi",
      "Aktif",
      "Ditolak",
      "Nonaktif",
      "Dibekukan",
      "Mengundurkan diri",
      "Meninggal",
      "Diberhentikan",
    ],
    roles: review,
    fields: [
      f("memberType", "Jenis Bala", "select", false, [
        "Bala Pendiri",
        "Bala Biasa",
        "Bala Kehormatan",
      ]),
      f("contact", "Nomor HP / kontak", "text", true),
      f("email", "Email", "email"),
      f("domicile", "Domisili", "text", true),
      f(
        "eligibleWni",
        "WNI dan memenuhi ketentuan domisili/kekerabatan",
        "select",
        false,
        ["Ya", "Belum dikonfirmasi"],
      ),
      f(
        "eligibleAge",
        "Berusia minimal 17 tahun atau sudah menikah",
        "select",
        false,
        ["Ya", "Belum dikonfirmasi"],
      ),
      f(
        "conduct",
        "Pernyataan kelakuan baik sesuai Pasal 13",
        "select",
        false,
        ["Ya", "Belum dikonfirmasi"],
      ),
      f("adartConsent", "Bersedia mematuhi AD/ART", "select", false, [
        "Ya",
        "Belum dikonfirmasi",
      ]),
      f("approvalRef", "Dasar persetujuan / keputusan / verifikasi pengurus"),
      f(
        "verificationNote",
        "Catatan verifikasi / alasan perubahan status",
        "textarea",
      ),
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
      fieldCode,
      f("memberId", "Relasi data Bala (periksa status)", "member"),
      f("term", "Periode berturut-turut", "select", false, ["1", "2"]),
      f("appointment", "Nomor SK / keputusan pengangkatan"),
      f("appointmentType", "Jenis pengangkatan", "select", false, [
        "Tetap",
        "Sementara / PAW",
      ]),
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
    roles: [...editorial, "koordinator"],
    fields: [
      fieldCode,
      decision,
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
    roles: [...editorial, "koordinator"],
    fields: [
      relate,
      fieldCode,
      f("budget", "Rencana biaya (Rp)", "number"),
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
    roles: ["admin", "reviewer"],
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
    label: "Musyawarah & rapat",
    single: "Rapat",
    summary: "Agenda, kehadiran dan notulen.",
    statuses: ["Rencana", "Selesai"],
    roles: editorial,
    fields: [
      date,
      f("place", "Tempat"),
      f("meetingType", "Jenis forum", "select", false, meetingTypes),
      f("invitation", "Tanggal undangan / penyampaian usulan", "date"),
      f("chair", "Pimpinan forum"),
      f("secretary", "Sekretaris forum"),
      f("eligibleCount", "Jumlah pemilik hak suara (register sah)", "number"),
      f("presentCount", "Jumlah hadir dengan hak suara", "number"),
      f("validVotes", "Suara sah (jika voting)", "number"),
      f("yesVotes", "Suara setuju (jika voting)", "number"),
      f("method", "Cara pengambilan keputusan", "select", false, [
        "Mufakat",
        "Pemungutan suara",
        "Belum diputuskan",
      ]),
      f("attendees", "Daftar peserta / register hadir", "textarea"),
      f(
        "quorumNote",
        "Catatan kuorum, penundaan, usulan dan pengecualian",
        "textarea",
      ),
      f("minutes", "Notulen dan keputusan", "textarea"),
    ],
  },
  finance: {
    label: "Keuangan",
    single: "Transaksi",
    summary: "Penerimaan, pengeluaran dan saldo kas.",
    statuses: ["Draf", "Menunggu persetujuan", "Disetujui", "Tercatat"],
    roles: ["admin", "bendahara"],
    fields: [
      f("direction", "Jenis transaksi", "select", true, [
        "Penerimaan",
        "Pengeluaran",
      ]),
      f("amount", "Jumlah (Rp)", "number", true),
      f("account", "Kas / rekening", "select", false, ["Tunai", "Bank"]),
      f("source", "Sumber / jenis transaksi", "select", false, [
        "Iuran sukarela",
        "Sumbangan sukarela",
        "Hasil usaha sah",
        "Bantuan sah",
        "Lainnya",
        "Belanja kegiatan",
        "Operasional",
      ]),
      f("memberId", "Bala terkait (opsional)", "member"),
      fieldCode,
      decision,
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
    roles: [...editorial, "bendahara"],
    fields: [
      f("number", "Kode aset"),
      f("spec", "Jenis / spesifikasi"),
      f("acquiredYear", "Tahun perolehan", "number"),
      f("checkDate", "Tanggal pemeriksaan fisik terakhir", "date"),
      f("checkResult", "Hasil pemeriksaan fisik", "textarea"),
      decision,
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
  decision: {
    label: "Keputusan organisasi",
    single: "Keputusan",
    summary: "Register keputusan, berita acara dan tindak lanjut Pasal 27.",
    statuses: ["Draf", "Ditetapkan", "Ditindaklanjuti", "Selesai"],
    roles: ["admin", "sekretaris"],
    fields: [
      f("meetingId", "Forum penetapan", "meeting"),
      f("number", "Nomor keputusan"),
      date,
      f("owner", "Penanggung jawab"),
      f("due", "Batas tindak lanjut", "date"),
      f("description", "Isi keputusan", "textarea", true),
      f("result", "Tindak lanjut", "textarea"),
    ],
  },
  cooperation: {
    label: "Kerja sama",
    single: "Kerja sama",
    summary: "Mitra, komitmen, keputusan rapat dan persetujuan Ketua.",
    statuses: ["Draf", "Menunggu persetujuan", "Disetujui", "Selesai"],
    roles: ["admin", "sekretaris", "editor"],
    fields: [
      f("party", "Mitra", "text", true),
      fieldCode,
      f("commitment", "Komitmen keuangan / jangka panjang", "select", true, [
        "Ya",
        "Tidak",
      ]),
      decision,
      f("strategic", "Pertimbangan Dewan Sesepuh (jika strategis)", "textarea"),
      f("start", "Awal", "date"),
      f("end", "Akhir", "date"),
      content,
    ],
  },
  oversight: {
    label: "Pengawasan & evaluasi",
    single: "Temuan / rekomendasi",
    summary: "Pemeriksaan, klarifikasi, rekomendasi dan tindak lanjut.",
    statuses: ["Terbuka", "Klarifikasi", "Tindak lanjut", "Selesai"],
    roles: ["admin", "pakar", "pembina", "kehormatan"],
    fields: [
      f("category", "Jenis", "select", true, [
        "Administrasi",
        "Keuangan",
        "Program",
        "Kepatuhan AD/ART",
        "Pembinaan",
        "Strategis",
      ]),
      date,
      relate,
      fieldCode,
      f("owner", "Penanggung jawab tindak lanjut"),
      f("description", "Temuan / arahan", "textarea", true),
      f("recommendation", "Rekomendasi", "textarea"),
      f("due", "Batas tindak lanjut", "date"),
      f("result", "Klarifikasi / bukti tindak lanjut", "textarea"),
    ],
  },
  internal_complaint: {
    label: "Pengaduan internal Bala",
    single: "Pengaduan internal",
    summary:
      "Pengaduan rahasia Pasal 39; hanya pelapor dan penerima berwenang.",
    statuses: ["Diterima", "Klarifikasi", "Pemeriksaan", "Selesai"],
    roles: ["ketua", "kehormatan", "pembina", "pakar", "bala"],
    fields: [
      f("recipient", "Penerima berwenang", "select", true, [
        "ketua",
        "kehormatan",
        "pembina",
        "pakar",
      ]),
      f("description", "Uraian dan fakta pendukung", "textarea", true),
      f("evidence", "Bukti / referensi pendukung", "textarea"),
      f("due", "Batas respons terkonfirmasi", "date"),
      f("extension", "Alasan perpanjangan (jika diperlukan)", "textarea"),
      f("result", "Hasil yang disampaikan kepada pelapor", "textarea"),
    ],
  },
  member_event: {
    label: "Riwayat kebalaan",
    single: "Peristiwa kebalaan",
    summary: "Peringatan, pembekuan, pengunduran diri dan keputusan.",
    statuses: ["Draf", "Tercatat"],
    roles: ["admin", "sekretaris", "reviewer"],
    fields: [
      f("memberId", "Bala", "member", true),
      f("category", "Peristiwa", "select", true, [
        "Peringatan lisan",
        "Peringatan tertulis",
        "Pembekuan",
        "Pengaktifan kembali",
        "Pengunduran diri",
        "Pemberhentian",
        "Koreksi data",
      ]),
      date,
      decision,
      f("description", "Dasar, penjelasan Bala dan tindakan", "textarea", true),
      f("end", "Akhir pembekuan (jika ada)", "date"),
    ],
  },
  annual_report: {
    label: "Laporan berkala & LPJ",
    single: "Laporan",
    summary:
      "Ringkasan yang disetujui untuk Bala; bukan data transaksi privat.",
    statuses: ["Draf", "Diperiksa", "Disetujui"],
    roles: ["admin", "sekretaris", "bendahara"],
    fields: [
      f("category", "Periode", "select", true, [
        "Bulanan",
        "Semesteran",
        "Tahunan",
      ]),
      f("year", "Tahun", "number", true),
      f("period", "Bulan / semester"),
      f("description", "Ringkasan untuk Bala", "textarea", true),
      f("review", "Referensi pemeriksaan Dewan Pakar"),
      decision,
      f("publicToMembers", "Bagikan ringkasan ke Bala", "select", false, [
        "Tidak",
        "Ya",
      ]),
    ],
  },
};
export const kinds = Object.keys(modules) as Kind[];
const monitor: Kind[] = [
  "board",
  "program",
  "activity",
  "meeting",
  "decision",
  "cooperation",
  "finance",
  "asset",
  "oversight",
  "annual_report",
];
export function canReadKind(k: Kind, r: Role) {
  return (
    modules[k].roles.includes(r) ||
    (k === "unit" && r !== "bala") ||
    (["ketua", "wakil", "pakar", "pembina", "kehormatan"].includes(r) &&
      monitor.includes(k)) ||
    (r === "bendahara" && ["program", "decision"].includes(k)) ||
    (r === "bala" && ["member", "annual_report"].includes(k))
  );
}
export function canWriteKind(k: Kind, r: Role) {
  return modules[k].roles.includes(r);
}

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
  expenseThreshold: string;
  expenseThresholdRef: string;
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
  expenseThreshold: "",
  expenseThresholdRef: "",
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
  !modules[e.kind].roles.includes(role) || role === "koordinator"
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
        ? ["position", "start", "end", "unitName", "bidang"].includes(k)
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
