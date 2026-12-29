import React, { useEffect, useMemo, useState } from "react";
import {
  UserPlus,
  ShieldCheck,
  KeyRound,
  RefreshCw,
  Search,
  Eye,
  EyeOff,
} from "lucide-react";
import { demo, supabase } from "./api";
import { Entry, Role } from "./model";
import { bidang, roleLabels } from "./adart";
import { rpc } from "./member-api";

type StaffRole = Exclude<Role, "admin" | "bala">;
type StaffRow = {
  user_id: string;
  email: string | null;
  role: Role;
  bidang_code?: string | null;
  linked_member_id?: string | null;
  display_name?: string;
  enabled: boolean;
  password_ready?: boolean;
  reset_state?: "ready" | "pending" | "locked";
  updated_at?: string;
  operation_at?: string;
  protected: boolean;
};
type StaffForm = {
  name: string;
  email: string;
  role: StaffRole;
  bidang: string;
  memberId: string;
  password: string;
  repeat: string;
};
const priority: StaffRole[] = [
  "ketua",
  "sekretaris",
  "bendahara",
  "wakil",
  "koordinator",
  "pakar",
  "pembina",
  "kehormatan",
  "editor",
  "reviewer",
];
const fresh = (): StaffForm => ({
  name: "",
  email: "",
  role: "sekretaris",
  bidang: "B01",
  memberId: "",
  password: "",
  repeat: "",
});
const status = (r: StaffRow) =>
  r.protected
    ? "Dilindungi"
    : r.reset_state === "pending"
      ? "Reset diproses"
      : r.reset_state === "locked" || !r.password_ready
        ? "Perlu reset"
        : r.enabled
          ? "Aktif"
          : "Nonaktif";
const strong = (p: string) =>
  p.length >= 12 &&
  new TextEncoder().encode(p).length <= 72 &&
  /[a-z]/.test(p) &&
  /[A-Z]/.test(p) &&
  /\d/.test(p) &&
  /[^a-zA-Z0-9\s]/.test(p);
export async function staffAction(data: Record<string, unknown>) {
  if (demo || !supabase)
    throw Error(
      "Manajemen akun tersedia pada SI-BMS yang terhubung Supabase, bukan mode demo.",
    );
  const {
    data: { session },
  } = await supabase.auth.getSession();
  if (!session) throw Error("Sesi berakhir. Login kembali.");
  const res = await fetch("/api/staff-account", {
    method: "POST",
    headers: {
      "content-type": "application/json",
      Authorization: "Bearer " + session.access_token,
    },
    cache: "no-store",
    body: JSON.stringify(data),
  });
  const result = await res
    .json()
    .catch(() => ({ error: "Layanan akun belum tersedia." }));
  if (!res.ok || !result.ok)
    throw Error(result.error || "Operasi belum terkonfirmasi.");
  return result;
}
function PasswordFields({
  password,
  repeat,
  setPassword,
  setRepeat,
  label = "Password baru",
}: {
  password: string;
  repeat: string;
  setPassword: (v: string) => void;
  setRepeat: (v: string) => void;
  label?: string;
}) {
  const [show, S] = useState(false);
  return (
    <>
      <label>
        {label}
        <div className="staff-password">
          <input
            type={show ? "text" : "password"}
            autoComplete="new-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
            maxLength={72}
          />
          <button
            type="button"
            className="btn secondary"
            aria-label={show ? "Sembunyikan password" : "Tampilkan password"}
            onClick={() => S(!show)}
          >
            {show ? <EyeOff size={16} /> : <Eye size={16} />}
          </button>
        </div>
        <small>
          Minimal 12 karakter, huruf besar, kecil, angka, simbol; maks. 72 byte.
          Gunakan password unik.
        </small>
      </label>
      <label>
        Ulangi password
        <input
          required
          type={show ? "text" : "password"}
          autoComplete="new-password"
          value={repeat}
          onChange={(e) => setRepeat(e.target.value)}
          maxLength={72}
        />
      </label>
    </>
  );
}
export function StaffAccounts({
  records,
  go,
}: {
  records: Entry[];
  go: (path: string) => void;
}) {
  const [rows, R] = useState<StaffRow[]>([]),
    [filter, F] = useState(""),
    [roleFilter, RF] = useState(""),
    [stateFilter, SF] = useState(""),
    [busy, B] = useState(false),
    [loading, L] = useState(true),
    [message, M] = useState(""),
    [error, E] = useState(""),
    [mode, Mode] = useState<"create" | "adopt" | "edit" | "reset" | null>(null),
    [selected, Selected] = useState<StaffRow | null>(null),
    [form, Form] = useState<StaffForm>(fresh);
  const members = useMemo(
    () =>
      records
        .filter((e) => e.kind === "member" && e.status === "Aktif")
        .sort(
          (a, b) =>
            (a.member_number || "").localeCompare(b.member_number || "") ||
            a.title.localeCompare(b.title),
        ),
    [records],
  );
  const memberTitle = (id?: string | null) =>
    records.find((e) => e.id === id)?.title || "—";
  const change = (k: keyof StaffForm, v: string) =>
    Form((old) => ({ ...old, [k]: v }));
  async function load() {
    L(true);
    try {
      R(demo ? [] : await rpc<StaffRow[]>("bms_staff_list_v227"));
    } catch (e) {
      E((e as Error).message);
    } finally {
      L(false);
    }
  }
  useEffect(() => {
    void load();
  }, []);
  function open(m: "create" | "adopt" | "edit" | "reset", r?: StaffRow) {
    E("");
    M("");
    Selected(r || null);
    Form(
      r
        ? {
            ...fresh(),
            name: r.display_name || "",
            email: r.email || "",
            role: r.role as StaffRole,
            bidang: r.bidang_code || "B01",
            memberId: r.linked_member_id || "",
          }
        : fresh(),
    );
    Mode(m);
  }
  function close() {
    Mode(null);
    Selected(null);
    Form(fresh());
    E("");
  }
  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (busy || !mode) return;
    M("");
    E("");
    if (
      (mode === "create" || mode === "reset") &&
      (!strong(form.password) || form.password !== form.repeat)
    ) {
      E("Password harus memenuhi ketentuan dan kedua isian harus sama.");
      return;
    }
    if (
      mode === "edit" &&
      selected &&
      (form.role !== selected.role ||
        (form.role === "koordinator" &&
          form.bidang !== selected.bidang_code)) &&
      !confirm(
        "Perubahan peran/bidang menutup akses sesi lama. Pengurus harus login ulang. Lanjut?",
      )
    )
      return;
    if (
      mode === "adopt" &&
      !confirm(
        "Pastikan akun Auth lama benar milik pengurus. Akun akan ditautkan nonaktif dan harus direset sebelum diaktifkan.",
      )
    )
      return;
    B(true);
    try {
      await staffAction({
        action: mode,
        userId: selected?.user_id,
        email: form.email,
        role: form.role,
        bidang: form.role === "koordinator" ? form.bidang : null,
        memberId: form.memberId || null,
        name: form.name,
        ...(mode === "create" || mode === "reset"
          ? { password: form.password }
          : {}),
      });
      const msg =
        mode === "create"
          ? "Akun pengurus berhasil dibuat. Bagikan email dan password awal melalui jalur pribadi."
          : mode === "adopt"
            ? "Akun Auth lama berhasil ditautkan nonaktif. Lakukan Reset password, lalu Aktifkan."
            : mode === "reset"
              ? "Password berhasil direset. Sesi sebelumnya tidak lagi berhak mengakses SI-BMS; bagikan password baru secara pribadi."
              : "Data dan hak akses berhasil diperbarui.";
      close();
      M(msg);
      await load();
    } catch (e) {
      E((e as Error).message);
      Form((old) => ({ ...old, password: "", repeat: "" }));
      await load();
    } finally {
      B(false);
    }
  }
  async function toggle(r: StaffRow) {
    if (busy) return;
    const action = r.enabled ? "disable" : "enable";
    if (
      !confirm(
        action === "disable"
          ? "Nonaktifkan akses pengurus ini? Sesi lama langsung tidak dapat mengakses data SI-BMS. Data dan akun pribadi Bala tetap."
          : "Aktifkan kembali akun? Pengurus harus login ulang.",
      )
    )
      return;
    B(true);
    E("");
    M("");
    try {
      await staffAction({ action, userId: r.user_id });
      M(
        action === "disable"
          ? "Akun berhasil dinonaktifkan."
          : "Akun berhasil diaktifkan.",
      );
      await load();
    } catch (e) {
      E((e as Error).message);
      await load();
    } finally {
      B(false);
    }
  }
  const visible = rows.filter(
    (r) =>
      (!roleFilter || r.role === roleFilter) &&
      (!stateFilter || status(r) === stateFilter) &&
      [
        r.email,
        r.display_name,
        memberTitle(r.linked_member_id),
        roleLabels[r.role],
      ].some((v) => (v || "").toLowerCase().includes(filter.toLowerCase())),
  );
  const canReset = (r: StaffRow) =>
    r.reset_state !== "pending" ||
    (!!r.operation_at &&
      Date.now() - new Date(r.operation_at).getTime() > 300000);
  return (
    <>
      <div className="desk-welcome">
        <div>
          <span className="kicker">Pengelolaan akses</span>
          <h1>Manajemen Akun Pengurus</h1>
          <p>
            Buat akun dan kelola peran pengurus tanpa membuka Supabase. Akun
            pribadi Bala tetap terpisah.
          </p>
        </div>
      </div>
      {demo && (
        <div className="notice">
          Mode demo. Pembuatan akun nyata hanya tersedia pada aplikasi produksi.
        </div>
      )}
      <div className="metric-grid">
        <div className="metric">
          <span>Pengurus aktif</span>
          <strong>
            {rows.filter((r) => !r.protected && status(r) === "Aktif").length}
          </strong>
        </div>
        <div className="metric">
          <span>Nonaktif</span>
          <strong>
            {rows.filter((r) => !r.protected && !r.enabled).length}
          </strong>
        </div>
        <div className="metric">
          <span>Perlu reset</span>
          <strong>
            {
              rows.filter((r) => !r.protected && status(r) === "Perlu reset")
                .length
            }
          </strong>
        </div>
        <div className="metric">
          <span>Admin dilindungi</span>
          <strong>{rows.filter((r) => r.protected).length}</strong>
        </div>
      </div>
      <section className="panel">
        <div className="guide-actions">
          <button
            className="btn primary"
            disabled={busy || demo || loading}
            onClick={() => open("create")}
          >
            <UserPlus size={17} /> Buat akun pengurus
          </button>
          <button
            className="btn secondary"
            disabled={busy || demo || loading}
            onClick={() => open("adopt")}
          >
            Tautkan akun Auth lama
          </button>
          <button
            className="btn secondary"
            disabled={busy || loading}
            onClick={() => {
              E("");
              void load();
            }}
          >
            <RefreshCw size={16} /> Muat ulang
          </button>
          <button
            className="btn secondary"
            onClick={() => go("admin/role-guide")}
          >
            Panduan kerja
          </button>
        </div>
        <p className="notice">
          Mulai dari Ketua Umum, Sekretaris, dan Bendahara; peran lain dapat
          disiapkan saat diperlukan. Nama Bala tertaut hanya menjadi referensi
          identitas, bukan pemberian jabatan baru. Admin Utama dan akun pribadi
          Bala tidak bisa diubah dari halaman ini.
        </p>
        {message && (
          <p className="notice" role="status">
            {message}
          </p>
        )}
        {error && !mode && (
          <p className="error" role="alert">
            {error}
          </p>
        )}
        <div className="filters">
          <label>
            <Search size={15} /> Cari nama / email
            <input value={filter} onChange={(e) => F(e.target.value)} />
          </label>
          <label>
            Peran
            <select value={roleFilter} onChange={(e) => RF(e.target.value)}>
              <option value="">Semua peran</option>
              {["admin", ...priority].map((r) => (
                <option key={r} value={r}>
                  {roleLabels[r as Role]}
                </option>
              ))}
            </select>
          </label>
          <label>
            Status
            <select value={stateFilter} onChange={(e) => SF(e.target.value)}>
              <option value="">Semua status</option>
              {[
                "Aktif",
                "Nonaktif",
                "Perlu reset",
                "Reset diproses",
                "Dilindungi",
              ].map((s) => (
                <option key={s}>{s}</option>
              ))}
            </select>
          </label>
        </div>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Nama & email login</th>
                <th>Peran / bidang</th>
                <th>Relasi Bala</th>
                <th>Status</th>
                <th>Tindakan</th>
              </tr>
            </thead>
            <tbody>
              {visible.map((r) => (
                <tr key={r.user_id}>
                  <td>
                    <strong>
                      {r.display_name || memberTitle(r.linked_member_id)}
                    </strong>
                    <br />
                    {r.email || "Email tidak tersedia"}
                  </td>
                  <td>
                    {roleLabels[r.role]}
                    {r.bidang_code && (
                      <>
                        <br />
                        <small>
                          {bidang.find((b) => b[0] === r.bidang_code)?.[1] ||
                            r.bidang_code}
                        </small>
                      </>
                    )}
                  </td>
                  <td>{memberTitle(r.linked_member_id)}</td>
                  <td>{status(r)}</td>
                  <td>
                    {r.protected ? (
                      <small>
                        <ShieldCheck size={15} /> Dilindungi
                      </small>
                    ) : (
                      <div className="guide-actions staff-row-actions">
                        <button
                          className="btn secondary"
                          disabled={busy || r.reset_state === "pending"}
                          onClick={() => open("edit", r)}
                        >
                          Ubah
                        </button>
                        <button
                          className="btn secondary"
                          disabled={busy || !canReset(r)}
                          onClick={() => open("reset", r)}
                        >
                          <KeyRound size={14} /> Reset password
                        </button>
                        <button
                          className="btn secondary"
                          disabled={
                            busy ||
                            r.reset_state === "pending" ||
                            (!r.enabled && status(r) !== "Nonaktif")
                          }
                          onClick={() => toggle(r)}
                        >
                          {r.enabled ? "Nonaktifkan" : "Aktifkan"}
                        </button>
                      </div>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {loading ? (
          <p>Memuat daftar akun…</p>
        ) : !visible.length ? (
          <p>Belum ada akun sesuai filter.</p>
        ) : null}
        <p>
          <small>
            Tidak ada password yang tersimpan atau ditampilkan dalam daftar.
            Jika lupa, gunakan reset. Riwayat tindakan tersedia di Riwayat
            aktivitas.
          </small>
        </p>
      </section>
      {mode && (
        <div className="modal-backdrop">
          <form className="modal" onSubmit={submit}>
            <header>
              <h2>
                {mode === "create"
                  ? "Buat akun pengurus"
                  : mode === "adopt"
                    ? "Tautkan akun Auth lama"
                    : mode === "edit"
                      ? "Ubah data & hak akses"
                      : "Reset password pengurus"}
              </h2>
              <button
                type="button"
                className="btn secondary"
                disabled={busy}
                onClick={close}
              >
                Tutup
              </button>
            </header>
            <div className="modal-fields">
              {mode !== "reset" && (
                <>
                  <label>
                    Nama pengurus
                    <input
                      value={form.name}
                      maxLength={150}
                      onChange={(e) => change("name", e.target.value)}
                      placeholder="Nama untuk daftar akun"
                    />
                  </label>
                  <label>
                    Email login
                    <input
                      type="email"
                      required
                      disabled={mode === "edit"}
                      value={form.email}
                      onChange={(e) => change("email", e.target.value)}
                      placeholder="sekretaris@bms.example"
                      maxLength={254}
                      autoComplete="off"
                    />
                  </label>
                  <label>
                    Peran
                    <select
                      value={form.role}
                      onChange={(e) => change("role", e.target.value)}
                    >
                      {priority.map((r) => (
                        <option key={r} value={r}>
                          {roleLabels[r]}
                        </option>
                      ))}
                    </select>
                  </label>
                  {form.role === "koordinator" && (
                    <label>
                      Bidang
                      <select
                        value={form.bidang}
                        onChange={(e) => change("bidang", e.target.value)}
                      >
                        {bidang.map(([c, n]) => (
                          <option key={c} value={c}>
                            {c} · {n}
                          </option>
                        ))}
                      </select>
                    </label>
                  )}
                  <label>
                    Tautkan anggota (opsional)
                    <select
                      value={form.memberId}
                      onChange={(e) => change("memberId", e.target.value)}
                    >
                      <option value="">Tidak ditautkan</option>
                      {form.memberId &&
                        !members.some((m) => m.id === form.memberId) && (
                          <option value={form.memberId}>
                            Relasi lama — Bala tidak aktif; pilih ulang atau
                            lepas
                          </option>
                        )}
                      {members
                        .filter(
                          (m) =>
                            !rows.some(
                              (r) =>
                                r.user_id !== selected?.user_id &&
                                r.linked_member_id === m.id,
                            ),
                        )
                        .map((m) => (
                          <option key={m.id} value={m.id}>
                            {m.member_number} · {m.title}
                          </option>
                        ))}
                    </select>
                  </label>
                </>
              )}
              {mode === "reset" && (
                <p>
                  Reset untuk <strong>{selected?.email}</strong>. Password lama
                  tidak dapat dilihat. Akun yang nonaktif tetap nonaktif setelah
                  reset.
                </p>
              )}
              {(mode === "create" || mode === "reset") && (
                <PasswordFields
                  password={form.password}
                  repeat={form.repeat}
                  setPassword={(v) => change("password", v)}
                  setRepeat={(v) => change("repeat", v)}
                  label={mode === "create" ? "Password awal" : "Password baru"}
                />
              )}
              {mode === "adopt" && (
                <p className="notice">
                  Untuk akun Auth yang pernah dibuat tetapi belum mempunyai
                  peran SI-BMS. Setelah tautkan, reset password dan aktifkan
                  dari daftar. Akun yang sudah berperan otomatis tampil dan
                  tidak perlu ditautkan lagi.
                </p>
              )}
              {mode === "create" && (
                <p className="notice">
                  Email digunakan sebagai identitas login; boleh email
                  internal/non-mailbox yang unik, tetapi tidak digunakan untuk
                  menerima OTP. Bagikan password secara pribadi, bukan grup.
                </p>
              )}
              {mode === "edit" && (
                <p>
                  Perubahan peran/bidang mewajibkan login ulang. Email tidak
                  diubah; untuk pergantian pemegang jabatan, nonaktifkan akun
                  lama dan buat akun orang baru.
                </p>
              )}
              {error && (
                <p className="error" role="alert">
                  {error}
                </p>
              )}
            </div>
            <footer>
              <button
                className="btn secondary"
                type="button"
                disabled={busy}
                onClick={close}
              >
                Batal
              </button>
              <button className="btn primary" disabled={busy}>
                {busy
                  ? "Memproses…"
                  : mode === "create"
                    ? "Buat akun"
                    : mode === "adopt"
                      ? "Tautkan nonaktif"
                      : mode === "reset"
                        ? "Simpan reset"
                        : "Simpan perubahan"}
              </button>
            </footer>
          </form>
        </div>
      )}
    </>
  );
}
export function StaffSecurity({
  role,
  onDone,
}: {
  role: Role;
  onDone: () => void;
}) {
  const [current, C] = useState(""),
    [password, P] = useState(""),
    [repeat, R] = useState(""),
    [busy, B] = useState(false),
    [error, E] = useState(""),
    [done, D] = useState(false);
  if (role === "admin")
    return (
      <section className="panel">
        <h2>Keamanan Admin Utama</h2>
        <p>
          Akun Admin Utama dilindungi dari reset atau perubahan peran melalui
          pengelola akun. Gunakan Supabase Authentication atau jalur pemulihan
          yang sah untuk mengganti password sendiri. Jangan berbagi password.
        </p>
      </section>
    );
  return (
    <section className="panel">
      <h1>Keamanan akun pengurus</h1>
      <p>
        Ganti password sendiri tanpa mengubah peran. Setelah berhasil, login
        kembali dengan email dan password baru. Jangan bagikan password.
      </p>
      {done ? (
        <>
          <p className="notice" role="status">
            Password berhasil diganti. Silakan masuk kembali.
          </p>
          <button className="btn primary" onClick={onDone}>
            Kembali ke login
          </button>
        </>
      ) : (
        <form
          className="gov-form"
          onSubmit={async (e) => {
            e.preventDefault();
            E("");
            if (
              !strong(password) ||
              password !== repeat ||
              password === current
            ) {
              E(
                "Password baru harus kuat, sama dengan konfirmasi, dan berbeda dari password lama.",
              );
              return;
            }
            B(true);
            try {
              await staffAction({ action: "change", current, password });
              D(true);
              C("");
              P("");
              R("");
            } catch (e) {
              E((e as Error).message);
              C("");
              P("");
              R("");
            } finally {
              B(false);
            }
          }}
        >
          <label>
            Password saat ini
            <input
              type="password"
              autoComplete="current-password"
              required
              value={current}
              onChange={(e) => C(e.target.value)}
            />
          </label>
          <PasswordFields
            password={password}
            repeat={repeat}
            setPassword={P}
            setRepeat={R}
          />
          <button className="btn primary" disabled={busy || demo}>
            {busy ? "Menyimpan…" : "Ubah password"}
          </button>
          {error && (
            <p className="error" role="alert">
              {error}
            </p>
          )}
        </form>
      )}
    </section>
  );
}
