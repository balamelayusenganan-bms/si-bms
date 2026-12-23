// Referensi AD/ART 2026; nomenklatur Pasal 19/susunan pengurus.
// Nama bidang dapat dikonfirmasi melalui ketetapan organisasi; kode stabil.
export const bidang = [
  ["B01", "Sosial dan Kemasyarakatan"],
  ["B02", "Budaya dan Adat Istiadat"],
  ["B03", "Kepemudaan dan Olahraga"],
  ["B04", "Pendidikan dan Akhlak"],
  ["B05", "Ekonomi dan Kesejahteraan Masyarakat"],
  ["B06", "Keamanan dan Lingkungan Hidup"],
  ["B07", "Publikasi dan Dokumentasi"],
  ["B08", "Hukum dan Advokasi"],
  ["B09", "Hubungan Perbatasan dan Organisasi"],
  ["B10", "Keagamaan"],
  ["B11", "Peranan Wanita"],
  ["B12", "Teknologi dan Informasi"],
] as const;
export const bidangName = (code?: string) =>
  bidang.find((b) => b[0] === code)?.[1] || "Lintas bidang / belum ditentukan";
export const meetingTypes = [
  "Musyawarah Tahunan",
  "Rapat Pengurus",
  "Rapat Kerja",
  "Rapat Wilayah",
  "Musyawarah Luar Biasa",
  "Musyawarah Khusus Perubahan AD/ART",
  "Musyawarah Khusus Pembubaran",
];
export const dewan = ["ketua", "kehormatan", "pembina", "pakar"];
export const roleLabels = {
  admin: "Admin utama",
  editor: "Pengelola konten",
  reviewer: "Verifikator",
  bendahara: "Bendahara",
  ketua: "Ketua Umum",
  wakil: "Wakil Ketua",
  sekretaris: "Sekretaris",
  kehormatan: "Dewan Kehormatan",
  pembina: "Dewan Pembina",
  pakar: "Dewan Pakar",
  koordinator: "Koordinator Bidang",
  bala: "Bala",
} as const;
export function quorum(
  type: string,
  eligible: number,
  present: number,
  yes: number,
  valid: number,
) {
  if (
    !Number.isInteger(eligible) ||
    eligible <= 0 ||
    present < 0 ||
    present > eligible ||
    yes < 0 ||
    valid < yes ||
    valid > present
  )
    return { required: null, met: false, vote: false, valid: false };
  const required =
    type === "Rapat Pengurus"
      ? Math.floor(eligible / 2) + 1
      : type === "Musyawarah Khusus Pembubaran"
        ? Math.ceil((eligible * 3) / 4)
        : ["Musyawarah Tahunan", "Musyawarah Khusus Perubahan AD/ART"].includes(
              type,
            )
          ? Math.ceil((eligible * 2) / 3)
          : null;
  return {
    required,
    met: required !== null && present >= required,
    vote:
      valid > 0 &&
      (type.startsWith("Musyawarah Khusus")
        ? yes >= Math.ceil((present * 2) / 3)
        : yes > valid / 2),
    valid: true,
  };
}
// Estimasi Senin-Jumat. Kalender libur organisasi harus dikonfirmasi penerima.
export function workdayDeadline(date: string, n = 30, holidays: string[] = []) {
  const d = new Date(date + "T12:00:00Z");
  if (Number.isNaN(d.getTime())) return "";
  while (n > 0) {
    d.setUTCDate(d.getUTCDate() + 1);
    const iso = d.toISOString().slice(0, 10);
    if (d.getUTCDay() !== 0 && d.getUTCDay() !== 6 && !holidays.includes(iso))
      n--;
  }
  return d.toISOString().slice(0, 10);
}
export const localDate = () =>
  new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Pontianak",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
