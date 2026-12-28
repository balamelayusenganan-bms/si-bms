import { supabase } from "./api";
export type BalaAccountRow = {
  member_id: string;
  title: string;
  number: string | null;
  status: string;
  account_linked: boolean;
  account_conflict: boolean;
  must_change: boolean;
  social_enabled?: boolean;
  social_last_login_at?: string | null;
};
export type PasswordStatus = {
  active: boolean;
  must_change: boolean;
  stale_session: boolean;
};
export const normalizeNumber = (s: string) => s.trim().toUpperCase();
export const isMemberNumber = (s: string) =>
  /^BMS-\d{4}-\d{6,}$/.test(normalizeNumber(s));
// Keep validation and its visible explanations in sync.
export function passwordRequirements(p: string) {
  return [
    { label: "Minimal 12 karakter", met: p.length >= 12 },
    { label: "Maksimal 72 byte", met: new TextEncoder().encode(p).length <= 72 },
    { label: "Huruf besar", met: /[A-Z]/.test(p) },
    { label: "Huruf kecil", met: /[a-z]/.test(p) },
    { label: "Angka", met: /\d/.test(p) },
    { label: "Simbol", met: /[^a-zA-Z0-9\s]/.test(p) },
  ];
}
export function validPassword(p: string) {
  return passwordRequirements(p).every((rule) => rule.met);
}
export function generatePassword(): string {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789!@#$%";
  // Rejection sampling; fixed classes ensure password policy.
  let result = "";
  while (result.length < 16) {
    const bytes = crypto.getRandomValues(new Uint8Array(24));
    for (const b of bytes)
      if (b < 256 - (256 % chars.length) && result.length < 16)
        result += chars[b % chars.length];
  }
  return validPassword(result) ? result : generatePassword();
}
export async function accountAction(
  action:
    | "create"
    | "reset"
    | "change"
    | "create_private"
    | "reset_private"
    | "social_revoke",
  password: string,
  memberId?: string,
  current?: string,
) {
  if (!supabase)
    throw Error("Pengelolaan akun nyata hanya tersedia di produksi.");
  const {
    data: { session },
  } = await supabase.auth.getSession();
  if (!session) throw Error("Sesi tidak tersedia. Masuk kembali.");
  const response = await fetch("/api/bala-account", {
    method: "POST",
    headers: {
      "content-type": "application/json",
      Authorization: "Bearer " + session.access_token,
    },
    body: JSON.stringify({ action, password, memberId, current }),
    cache: "no-store",
  });
  const data = await response
    .json()
    .catch(() => ({ error: "Layanan akun belum dapat dihubungi." }));
  if (!response.ok || !data.ok)
    throw Error(data.error || "Operasi akun gagal.");
}
// Strict projection: collective WhatsApp text never contains account or QR details.
export function collectiveKta(rows: BalaAccountRow[]) {
  const list = rows
    .filter((x) => x.status === "Aktif" && x.number)
    .sort((a, b) =>
      a.number!.localeCompare(b.number!, "id", { numeric: true }),
    );
  const clean = (s: string) => s.replace(/[\r\n\t]+/g, " ").trim();
  return {
    count: list.length,
    text: [
      "DAFTAR NOMOR KTA BALA MELAYU SENGANAN",
      "Anggota aktif — " + list.length + " Bala",
      "",
      ...list.map(
        (r, i) => i + 1 + ". " + clean(r.title) + " — " + clean(r.number!),
      ),
      "",
      "Nomor KTA adalah username login SI-BMS jika akun sudah dibuat admin.",
      "Masuk: https://si-bms.pages.dev/#login",
      "Masuk menggunakan nomor KTA masing-masing dan password pribadi dari Admin Utama. Password pribadi disampaikan secara terpisah, bukan di grup. Tidak wajib mengganti password saat login pertama.",
      "Satu Tanah • Satu Darah • Satu Hati",
    ].join("\n"),
  };
}
