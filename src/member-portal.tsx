import { releaseVersion } from "./release";
import { KTA_MOTTO } from "./kta-brand";
import React, { useEffect, useRef, useState } from "react";
import { supabase, demo, signOut, getRecords, saveRecord } from "./api";
import { Entry, Profile, Role, entry, rupiah } from "./model";
import {
  rpc,
  portalSnapshot,
  profileRequests,
  requestProfile,
  reviewProfile,
  linkBoard,
  InviteRow,
  ProfileRequest,
  PortalSnapshot,
} from "./member-api";
import { KtaModal } from "./extras";
import { Tagline } from "./public-guide";
import { roleLabels } from "./adart";
import QRCode from "qrcode";
const labels: Record<string, string> = {
  title: "Nama lengkap",
  contact: "Kontak",
  domicile: "Domisili",
  email: "Email kontak",
};
const msg = (e: unknown) => (e instanceof Error ? e.message : String(e));
const fmt = (s?: string | null) =>
  s
    ? new Date(s).toLocaleString("id-ID", {
        dateStyle: "medium",
        timeStyle: "short",
        timeZone: "Asia/Pontianak",
      })
    : "—";
const base = () => location.origin + location.pathname;
let recoveryReady = false;
let recoveryUid = "";
supabase?.auth.onAuthStateChange((event, session) => {
  if (event === "PASSWORD_RECOVERY") {
    recoveryReady = true;
    recoveryUid = session?.user.id || "";
  }
  if (
    event === "SIGNED_OUT" ||
    (recoveryUid && session?.user.id !== recoveryUid)
  ) {
    recoveryReady = false;
    recoveryUid = "";
  }
});
function Notice({ error, success }: { error: string; success?: string }) {
  return (
    <>
      {error && (
        <div role="alert" className="error">
          {error}
        </div>
      )}
      {success && (
        <div role="status" className="notice">
          {success}
        </div>
      )}
    </>
  );
}
function Field({
  label,
  value,
  set,
  type = "text",
  required = true,
}: {
  label: string;
  value: string;
  set: (v: string) => void;
  type?: string;
  required?: boolean;
}) {
  return (
    <label>
      {label}
      <input
        type={type}
        required={required}
        value={value}
        onChange={(e) => set(e.target.value)}
      />
    </label>
  );
}
function Empty({ children }: { children: React.ReactNode }) {
  return <p className="mp-empty">{children}</p>;
}
export function AdminMemberHub({
  records,
  refresh,
  go,
}: {
  records: Entry[];
  refresh: () => Promise<void>;
  go: (s: string) => void;
}) {
  const [enabled, E] = useState(false),
    [dir, D] = useState<InviteRow[]>([]),
    [requests, R] = useState<ProfileRequest[]>([]),
    [err, ER] = useState(""),
    [ok, O] = useState(""),
    [busy, B] = useState(false),
    [search, S] = useState(""),
    [selected, Sel] = useState(""),
    [email, Email] = useState(""),
    [link, L] = useState(""),
    [expires, Ex] = useState(""),
    [board, Board] = useState(""),
    [member, M] = useState(""),
    [contact, C] = useState(""),
    [domicile, Dom] = useState(""),
    [boardEmail, BE] = useState(""),
    [notes, N] = useState<Record<string, string>>({});
  const load = async () => {
    if (!demo) {
      const [en, rows, req] = await Promise.all([
        rpc<boolean>("bms_portal_config_v21"),
        rpc<InviteRow[]>("bms_invite_directory_v21"),
        profileRequests(),
      ]);
      E(en);
      D(rows);
      R(req);
    } else R(await profileRequests());
  };
  useEffect(() => {
    let active = true;
    const tick = () => load().catch((e) => active && ER(msg(e)));
    void tick();
    const t = setInterval(() => {
      if (document.visibilityState === "visible") void tick();
    }, 15000);
    return () => {
      active = false;
      clearInterval(t);
    };
  }, []);
  const run = async (fn: () => Promise<void>, success: string) => {
    B(true);
    ER("");
    O("");
    try {
      await fn();
      await load();
      O(success);
    } catch (e) {
      ER(msg(e));
    } finally {
      B(false);
    }
  };
  const members = records
    .filter((x) => x.kind === "member")
    .sort((a, b) => a.title.localeCompare(b.title, "id"));
  const boards = records
    .filter((x) => x.kind === "board")
    .sort((a, b) => a.title.localeCompare(b.title, "id"));
  const picked = boards.find((x) => x.id === board);
  const pending = requests.filter((q) => q.status === "Menunggu").length;
  return (
    <div className="mp-stack">
      <div className="desk-welcome">
        <div>
          <span className="kicker">SI-BMS {releaseVersion}</span>
          <h1>Akun & layanan Bala</h1>
          <p>
            Hubungkan pengurus, verifikasi keanggotaan, lalu aktifkan akun
            pribadi tanpa membuat akun satu per satu di Supabase.
          </p>
        </div>
        <button className="btn secondary" onClick={() => go("admin/member")}>
          Buka keanggotaan
        </button>
      </div>
      <Notice error={err} success={ok} />
      <section className="panel mp-stack">
        <h2>1. Hubungkan pengurus hasil impor</h2>
        <div className="mp-actions">
          <button
            className="btn secondary"
            onClick={() => go("admin/governance")}
          >
            Impor susunan pengurus
          </button>
          <button className="btn secondary" onClick={() => go("admin/guide")}>
            Panduan terbaru
          </button>
        </div>
        <p>
          Impor jabatan bukan persetujuan keanggotaan. Tautkan ke Bala yang
          sudah ada atau buat calon Bala dengan bantuan admin. Nama pengurus
          tidak perlu diketik ulang.
        </p>
        <div className="mp-metrics">
          <div>
            <strong>{boards.length}</strong> data jabatan
          </div>
          <div>
            <strong>{boards.filter((x) => !!x.data.memberId).length}</strong>{" "}
            jabatan terhubung
          </div>
          <div>
            <strong>{boards.filter((x) => !x.data.memberId).length}</strong>{" "}
            belum terhubung
          </div>
        </div>
        <form
          className="mp-stack"
          onSubmit={(e) => {
            e.preventDefault();
            if (!picked) return;
            if (
              !confirm(
                member
                  ? "Tautkan pengurus ini ke data Bala yang dipilih? Pastikan identitasnya sama."
                  : "Buat calon Bala yang masih menunggu verifikasi AD/ART?",
              )
            )
              return;
            void run(async () => {
              await linkBoard(picked, member, contact, domicile, boardEmail);
              await refresh();
              Board("");
              M("");
              C("");
              Dom("");
              BE("");
            }, "Data pengurus berhasil dihubungkan. Verifikasi calon Bala di menu Keanggotaan.");
          }}
        >
          <label>
            Nama pengurus / jabatan
            <select
              required
              value={board}
              onChange={(e) => {
                Board(e.target.value);
                M("");
                C("");
                Dom("");
                BE("");
              }}
            >
              <option value="">Pilih data pengurus belum terhubung</option>
              {boards
                .filter((x) => !x.data.memberId)
                .map((x) => (
                  <option key={x.id} value={x.id}>
                    {x.title} — {x.data.position || "Jabatan"}
                  </option>
                ))}
            </select>
          </label>
          {picked && (
            <>
              <label>
                Tautkan ke data Bala
                <select value={member} onChange={(e) => M(e.target.value)}>
                  <option value="">Buat calon Bala dari nama pengurus</option>
                  {[...members]
                    .sort(
                      (a, b) =>
                        Number(
                          b.title.toLowerCase() === picked.title.toLowerCase(),
                        ) -
                        Number(
                          a.title.toLowerCase() === picked.title.toLowerCase(),
                        ),
                    )
                    .map((x) => (
                      <option key={x.id} value={x.id}>
                        {x.title} · {x.member_number || x.status}
                      </option>
                    ))}
                </select>
              </label>
              {!member && (
                <div className="mp-grid">
                  <Field label="Kontak" value={contact} set={C} />
                  <Field label="Domisili" value={domicile} set={Dom} />
                  <Field
                    label="Email kontak (opsional)"
                    type="email"
                    required={false}
                    value={boardEmail}
                    set={BE}
                  />
                </div>
              )}
              {!member && (
                <p className="notice">
                  Status awal: Menunggu verifikasi. Tidak menerbitkan KTA atau
                  menetapkan jenis Bala secara otomatis. Verifikasi AD/ART dan
                  dasar persetujuan di menu Keanggotaan.
                </p>
              )}
              <button className="btn primary" disabled={busy}>
                Simpan tautan pengurus
              </button>
            </>
          )}
        </form>
      </section>
      <section className="panel mp-stack">
        <h2>2. Aktivasi akun pribadi</h2>
        <p>
          Terbitkan KTA terlebih dahulu melalui Keanggotaan setelah verifikasi.
          Uji satu undangan dan akun Bala sebelum dibagikan secara luas.
        </p>
        <div className="mp-actions">
          <button
            className="btn secondary"
            onClick={() => go("admin/member/pending")}
          >
            Antrean verifikasi & KTA
          </button>
        </div>
        <p>
          Untuk Bala aktif dengan nomor anggota. Admin mengirim tautan privat
          sekali pakai (7 hari) ke alamat email milik Bala; Bala menentukan kata
          sandi sendiri dan mengonfirmasi email.
        </p>
        {demo ? (
          <div className="notice">
            Pratinjau: penerbitan tautan nyata dinonaktifkan. Gunakan
            konfigurasi Supabase produksi.
          </div>
        ) : (
          <>
            <div className="mp-split">
              <div>
                <strong>Undangan {enabled ? "dibuka" : "dijeda"}</strong>
                <p>
                  Aktifkan hanya sesudah pengaturan email Auth, custom SMTP dan
                  redirect diuji.
                </p>
              </div>
              <button
                className="btn secondary"
                disabled={busy}
                onClick={() => {
                  if (
                    !enabled &&
                    !confirm(
                      "Saya sudah memastikan email konfirmasi Supabase, custom SMTP dan redirect SI-BMS berfungsi.",
                    )
                  )
                    return;
                  void run(
                    async () => {
                      await rpc("bms_set_invites_v21", { p_enabled: !enabled });
                      L("");
                    },
                    enabled ? "Undangan dijeda." : "Undangan dibuka.",
                  );
                }}
              >
                {enabled ? "Jeda undangan" : "Buka undangan"}
              </button>
            </div>
            <form
              className="mp-stack"
              onSubmit={(e) => {
                e.preventDefault();
                if (
                  !confirm(
                    "Pastikan email benar milik Bala yang dipilih. Terbitkan undangan privat?",
                  )
                )
                  return;
                L("");
                void run(async () => {
                  const x = await rpc<{ token: string; expires_at: string }>(
                    "bms_create_invite_v21",
                    { p_member: selected, p_email: email },
                  );
                  L(base() + "#activate/" + x.token);
                  Ex(x.expires_at);
                }, "Tautan dibuat. Kirim hanya kepada Bala terkait.");
              }}
            >
              <div className="mp-grid">
                <label>
                  Bala aktif
                  <select
                    required
                    value={selected}
                    onChange={(e) => {
                      Sel(e.target.value);
                      Email(
                        dir.find((x) => x.member_id === e.target.value)
                          ?.contact_email || "",
                      );
                      L("");
                    }}
                  >
                    <option value="">Pilih Bala</option>
                    {dir
                      .filter(
                        (x) =>
                          x.status === "Aktif" && x.number && !x.account_linked,
                      )
                      .map((x) => (
                        <option value={x.member_id} key={x.member_id}>
                          {x.title} · {x.number}
                        </option>
                      ))}
                  </select>
                </label>
                <Field
                  label="Email pribadi untuk login"
                  value={email}
                  set={Email}
                  type="email"
                />
              </div>
              <button
                className="btn primary"
                disabled={busy || !enabled || !selected}
              >
                Buat tautan aktivasi
              </button>
            </form>
            {link && (
              <div className="mp-stack notice">
                <strong>
                  Tautan hanya ditampilkan saat dibuat — berlaku sampai{" "}
                  {fmt(expires)}.
                </strong>
                <input
                  readOnly
                  value={link}
                  onFocus={(e) => e.target.select()}
                  aria-label="Tautan privat"
                />
                <button
                  className="btn secondary"
                  onClick={async () => {
                    try {
                      await navigator.clipboard.writeText(link);
                      O("Tautan disalin. Kirim secara pribadi.");
                    } catch {
                      O("Pilih teks tautan dan salin manual.");
                    }
                  }}
                >
                  Salin tautan
                </button>
              </div>
            )}
            <Field
              label="Cari nama / nomor / status akun"
              value={search}
              set={S}
              required={false}
            />
            <div className="mp-table">
              <table>
                <thead>
                  <tr>
                    <th>Bala</th>
                    <th>Keanggotaan</th>
                    <th>Akun / undangan</th>
                    <th>Tindakan</th>
                  </tr>
                </thead>
                <tbody>
                  {dir
                    .filter((x) =>
                      (x.title + " " + (x.number || "") + " " + x.invite_state)
                        .toLowerCase()
                        .includes(search.toLowerCase()),
                    )
                    .map((x) => (
                      <tr key={x.member_id}>
                        <td>
                          {x.title}
                          <small>{x.number || "Belum bernomor"}</small>
                        </td>
                        <td>{x.status}</td>
                        <td>
                          {x.account_linked ? "Terhubung" : x.invite_state}
                          <small>{x.target_email || ""}</small>
                        </td>
                        <td>
                          {!x.account_linked &&
                            x.invite_id &&
                            x.invite_state === "Menunggu" && (
                              <button
                                className="btn secondary"
                                disabled={busy}
                                onClick={() => {
                                  if (confirm("Cabut tautan aktivasi ini?"))
                                    void run(async () => {
                                      await rpc("bms_revoke_invite_v21", {
                                        p_id: x.invite_id,
                                      });
                                      L("");
                                    }, "Undangan dicabut.");
                                }}
                              >
                                Cabut
                              </button>
                            )}
                        </td>
                      </tr>
                    ))}
                </tbody>
              </table>
              {!dir.length && <Empty>Belum ada data Bala.</Empty>}
            </div>
          </>
        )}
      </section>
      <section className="panel mp-stack">
        <h2>3. Koreksi profil Bala ({pending} menunggu)</h2>
        <p>
          Perubahan alamat, kontak, email kontak, atau nama baru diterapkan
          setelah persetujuan.
        </p>
        {!requests.length && <Empty>Belum ada permintaan koreksi.</Empty>}
        {requests.map((q) => (
          <article className="mp-request" key={q.id}>
            <div className="mp-split">
              <strong>{q.title}</strong>
              <span className="mp-chip">{q.status}</span>
            </div>
            <small>{fmt(q.created_at)}</small>
            <p>{q.reason}</p>
            {Object.entries(q.changes).map(([k, v]) => (
              <div className="mp-diff" key={k}>
                <strong>{labels[k] || k}</strong>
                <span>{q.before[k] || "—"}</span>
                <span>→ {v || "—"}</span>
              </div>
            ))}
            {q.status === "Menunggu" ? (
              <>
                <Field
                  label="Catatan keputusan (wajib jika ditolak)"
                  value={notes[q.id] || ""}
                  set={(v) => N((x) => ({ ...x, [q.id]: v }))}
                  required={false}
                />
                <div className="mp-actions">
                  <button
                    className="btn primary"
                    disabled={busy}
                    onClick={() => {
                      if (confirm("Setujui perubahan data ini?"))
                        void run(async () => {
                          await reviewProfile(q.id, true, notes[q.id] || "");
                          await refresh();
                        }, "Koreksi disetujui.");
                    }}
                  >
                    Setujui
                  </button>
                  <button
                    className="btn secondary"
                    disabled={busy || !notes[q.id]?.trim()}
                    onClick={() =>
                      void run(async () => {
                        await reviewProfile(q.id, false, notes[q.id]);
                      }, "Koreksi ditolak.")
                    }
                  >
                    Tolak
                  </button>
                </div>
              </>
            ) : (
              <p>{q.response}</p>
            )}
          </article>
        ))}
      </section>
    </div>
  );
}
export function ActivationView({
  token: initialToken,
  go,
  onLogin,
}: {
  token: string;
  go: (s: string) => void;
  onLogin: (r: Role) => Promise<void>;
}) {
  const [token, T] = useState(initialToken),
    [email, E] = useState(""),
    [pass, P] = useState(""),
    [mode, M] = useState<"signup" | "signin">("signup"),
    [sessionEmail, SE] = useState(""),
    [busy, B] = useState(false),
    [err, ER] = useState(""),
    [ok, O] = useState("");
  useEffect(() => {
    T(initialToken);
  }, [initialToken]);
  useEffect(() => {
    let active = true;
    supabase?.auth.getSession().then(({ data }) => {
      if (active) SE(data.session?.user.email || "");
    });
    return () => {
      active = false;
    };
  }, []);
  const check = async () => {
    if (
      !(await rpc<boolean>("bms_invite_check_v21", {
        p_token: token.trim(),
        p_email: email.trim(),
      }))
    )
      throw Error(
        "Tautan/email tidak sesuai, sudah digunakan, kedaluwarsa, atau undangan dijeda. Hubungi admin.",
      );
  };
  const run = async (fn: () => Promise<void>) => {
    B(true);
    ER("");
    O("");
    try {
      await fn();
    } catch (e) {
      ER(msg(e));
    } finally {
      B(false);
    }
  };
  return (
    <div className="mp-public">
      <h1>Aktivasi akun Bala</h1>
      <p>
        Gunakan undangan pribadi dari Admin Utama. Ini bukan pendaftaran
        keanggotaan baru.
      </p>
      <div className="panel mp-stack">
        <Notice error={err} success={ok} />
        {demo ? (
          <Empty>Aktivasi nyata tidak tersedia dalam mode pratinjau.</Empty>
        ) : (
          <>
            <Field label="Kode undangan privat" value={token} set={T} />
            {sessionEmail ? (
              <>
                <p>
                  Anda sedang masuk sebagai <strong>{sessionEmail}</strong>.
                  Pastikan akun ini sesuai undangan. Jika bukan, keluar terlebih
                  dahulu.
                </p>
                <button
                  className="btn primary"
                  disabled={busy || !token}
                  onClick={() =>
                    void run(async () => {
                      await rpc("bms_redeem_invite_v21", {
                        p_token: token.trim(),
                      });
                      await onLogin("bala");
                    })
                  }
                >
                  Hubungkan akun Bala
                </button>
                <button
                  className="btn secondary"
                  disabled={busy}
                  onClick={() =>
                    void run(async () => {
                      await signOut();
                      SE("");
                    })
                  }
                >
                  Keluar dari sesi ini
                </button>
              </>
            ) : (
              <>
                <div className="mp-actions">
                  <button
                    className={
                      "btn " + (mode === "signup" ? "primary" : "secondary")
                    }
                    onClick={() => M("signup")}
                  >
                    Buat kata sandi
                  </button>
                  <button
                    className={
                      "btn " + (mode === "signin" ? "primary" : "secondary")
                    }
                    onClick={() => M("signin")}
                  >
                    Sudah konfirmasi email / sudah punya akun
                  </button>
                </div>
                <form
                  className="mp-stack"
                  onSubmit={(e) => {
                    e.preventDefault();
                    void run(async () => {
                      if (!supabase) return;
                      await check();
                      if (mode === "signup") {
                        if (pass.length < 10)
                          throw Error("Gunakan minimal 10 karakter.");
                        const { data, error } = await supabase.auth.signUp({
                          email: email.trim(),
                          password: pass,
                          options: {
                            emailRedirectTo: base() + "?bms_flow=activate",
                          },
                        });
                        if (error) throw error;
                        P("");
                        if (data.session) {
                          SE(data.session.user.email || email);
                          O(
                            "Periksa bahwa email sudah dikonfirmasi sebelum menautkan akun.",
                          );
                        } else
                          O(
                            "Periksa email konfirmasi. Setelah konfirmasi, buka lagi undangan privat ini, pilih sudah konfirmasi email, lalu hubungkan akun.",
                          );
                      } else {
                        const { data, error } =
                          await supabase.auth.signInWithPassword({
                            email: email.trim(),
                            password: pass,
                          });
                        if (error) throw error;
                        SE(data.user.email || email);
                        P("");
                        await rpc("bms_redeem_invite_v21", {
                          p_token: token.trim(),
                        });
                        await onLogin("bala");
                      }
                    });
                  }}
                >
                  <Field
                    label="Email yang diundang admin"
                    value={email}
                    set={E}
                    type="email"
                  />
                  <label>
                    Kata sandi
                    <input
                      value={pass}
                      onChange={(e) => P(e.target.value)}
                      type="password"
                      autoComplete={
                        mode === "signup" ? "new-password" : "current-password"
                      }
                      required
                      minLength={mode === "signup" ? 10 : 1}
                    />
                  </label>
                  <button className="btn primary" disabled={busy}>
                    {busy
                      ? "Memproses…"
                      : mode === "signup"
                        ? "Buat akun & kirim konfirmasi"
                        : "Masuk dan aktifkan akun"}
                  </button>
                </form>
              </>
            )}
          </>
        )}
        <button className="btn secondary" onClick={() => go("login")}>
          Kembali ke halaman masuk
        </button>
      </div>
    </div>
  );
}
export function RecoveryView({
  reset,
  go,
}: {
  reset: boolean;
  go: (p: string) => void;
}) {
  const [email, E] = useState(""),
    [password, P] = useState(""),
    [err, ER] = useState(""),
    [ok, O] = useState(""),
    [busy, B] = useState(false),
    [ready, Ready] = useState(recoveryReady),
    [done, Done] = useState(false);
  useEffect(() => {
    if (!reset) return;
    const timer = setInterval(() => Ready(recoveryReady), 300);
    return () => clearInterval(timer);
  }, [reset]);
  return (
    <div className="mp-public">
      <h1>{reset ? "Atur kata sandi baru" : "Lupa kata sandi"}</h1>
      <div className="panel mp-stack">
        <Notice error={err} success={ok} />
        {demo ? (
          <Empty>Pemulihan akun hanya tersedia di produksi.</Empty>
        ) : done ? (
          <button className="btn primary" onClick={() => go("login")}>
            Masuk kembali
          </button>
        ) : reset && !ready ? (
          <Empty>
            Menunggu verifikasi tautan pemulihan. Jika tautan tidak valid, minta
            kembali dari halaman lupa kata sandi.
          </Empty>
        ) : (
          <form
            className="mp-stack"
            onSubmit={async (e) => {
              e.preventDefault();
              if (!supabase) return;
              B(true);
              ER("");
              O("");
              try {
                if (reset) {
                  const { data: current } = await supabase.auth.getSession();
                  if (
                    !recoveryReady ||
                    !recoveryUid ||
                    current.session?.user.id !== recoveryUid
                  )
                    throw Error("Sesi pemulihan tidak valid.");
                  const { error } = await supabase.auth.updateUser({
                    password,
                  });
                  if (error) throw error;
                  await signOut();
                  recoveryReady = false;
                  Done(true);
                  O("Kata sandi diperbarui. Silakan masuk kembali.");
                } else {
                  const { error } = await supabase.auth.resetPasswordForEmail(
                    email.trim(),
                    { redirectTo: base() + "?bms_flow=recovery" },
                  );
                  if (error) throw error;
                  O(
                    "Jika alamat terdaftar, periksa email untuk tautan pemulihan.",
                  );
                }
              } catch (e) {
                ER(msg(e));
              } finally {
                B(false);
              }
            }}
          >
            {reset ? (
              <label>
                Kata sandi baru
                <input
                  type="password"
                  autoComplete="new-password"
                  minLength={10}
                  required
                  value={password}
                  onChange={(e) => P(e.target.value)}
                />
              </label>
            ) : (
              <Field label="Email akun" type="email" value={email} set={E} />
            )}
            <button className="btn primary" disabled={busy}>
              {reset ? "Simpan kata sandi" : "Kirim tautan pemulihan"}
            </button>
          </form>
        )}
        <button
          className="btn secondary"
          onClick={() => go(reset ? "forgot" : "login")}
        >
          {reset ? "Minta tautan baru" : "Kembali masuk"}
        </button>
      </div>
    </div>
  );
}
async function downloadKta(m: Entry, unit: string) {
  if (!m.verification_token || !m.member_number)
    throw Error("KTA belum tersedia.");
  const qr = await QRCode.toDataURL(
    base() + "#verify/" + m.verification_token,
    { width: 240, margin: 2 },
  );
  const img = new Image();
  await new Promise<void>((resolve, reject) => {
    img.onload = () => resolve();
    img.onerror = () => reject(Error("QR tidak dapat dibuat."));
    img.src = qr;
  });
  const c = document.createElement("canvas");
  c.width = 1100;
  c.height = 650;
  const ctx = c.getContext("2d");
  if (!ctx) throw Error("Gambar tidak tersedia.");
  ctx.fillStyle = "#111";
  ctx.fillRect(0, 0, 1100, 650);
  ctx.strokeStyle = "#d4af37";
  ctx.lineWidth = 8;
  ctx.strokeRect(14, 14, 1072, 622);
  ctx.fillStyle = "#d4af37";
  ctx.font = "bold 36px Arial";
  ctx.fillText("BALA MELAYU SENGANAN", 48, 72);
  ctx.font = "24px Arial";
  ctx.fillText("KARTU TANDA ANGGOTA" + (demo ? " · DEMO" : ""), 48, 112);
  ctx.fillStyle = "#e8d28b";
  ctx.font = "italic 20px Arial";
  ctx.fillText(KTA_MOTTO, 48, 144, 1000);
  ctx.fillStyle = "#fff";
  ctx.font = "22px Arial";
  ctx.fillText("NAMA ANGGOTA", 48, 180);
  ctx.font = "bold 37px Arial";
  const words = m.title.split(/\s+/);
  let line = "",
    y = 230;
  for (const word of words) {
    if (ctx.measureText(line + " " + word).width > 660 && line) {
      ctx.fillText(line, 48, y, 660);
      y += 45;
      line = word;
    } else line += (line ? " " : "") + word;
  }
  ctx.fillText(line, 48, y, 660);
  y += 65;
  ctx.font = "22px Arial";
  ctx.fillText("NOMOR ANGGOTA", 48, y);
  ctx.font = "bold 31px Arial";
  ctx.fillText(m.member_number, 48, y + 40, 655);
  ctx.font = "22px Arial";
  ctx.fillText("UNIT: " + (unit || "Belum ditentukan"), 48, y + 88, 660);
  ctx.drawImage(img, 790, 195, 255, 255);
  ctx.fillStyle = "#d4af37";
  ctx.font = "23px Arial";
  ctx.fillText("Pindai QR untuk memverifikasi status aktif", 48, 600);
  const a = document.createElement("a");
  a.href = c.toDataURL("image/png");
  a.download = "KTA-" + m.member_number + ".png";
  a.click();
}
export function BalaPortal({
  profile,
  published,
  go,
  logout,
}: {
  profile: Profile;
  published: Entry[];
  go: (s: string) => void;
  logout: () => Promise<void>;
}) {
  const [snapshot, S] = useState<PortalSnapshot | null>(null),
    [requests, R] = useState<ProfileRequest[]>([]),
    [complaints, CP] = useState<Entry[]>([]),
    [tab, T] = useState("home"),
    [err, ER] = useState(""),
    [ok, O] = useState(""),
    [busy, B] = useState(false),
    [kta, K] = useState(false),
    [form, F] = useState<Record<string, string>>({}),
    [reason, Reason] = useState(""),
    [recipient, Recipient] = useState(""),
    [subject, Subject] = useState(""),
    [description, Description] = useState("");
  const mounted = useRef(true),
    epoch = useRef(0);
  const load = async () => {
    const n = ++epoch.current;
    try {
      const s = await portalSnapshot();
      const [r, c] = s.active
        ? await Promise.all([
            profileRequests(),
            getRecords(["internal_complaint"]),
          ])
        : [[], []];
      if (!mounted.current || n !== epoch.current) return;
      S(s);
      R(r);
      CP(c);
      ER("");
      if (!s.active) K(false);
    } catch (e) {
      if (mounted.current && n === epoch.current) {
        S(null);
        R([]);
        CP([]);
        K(false);
        ER(msg(e));
      }
    }
  };
  useEffect(() => {
    mounted.current = true;
    void load();
    const tick = () => {
      if (document.visibilityState === "visible") void load();
    };
    const timer = setInterval(tick, 15000);
    window.addEventListener("focus", tick);
    return () => {
      mounted.current = false;
      epoch.current++;
      clearInterval(timer);
      window.removeEventListener("focus", tick);
    };
  }, []);
  const m = snapshot?.member;
  const pending = requests.some((q) => q.status === "Menunggu");
  const initForm = () => {
    if (m)
      F({
        title: m.title,
        contact: m.data.contact || "",
        domicile: m.data.domicile || "",
        email: m.data.email || "",
      });
    Reason("");
  };
  const act = async (fn: () => Promise<void>, success: string) => {
    B(true);
    ER("");
    O("");
    try {
      await fn();
      O(success);
      await load();
    } catch (e) {
      ER(msg(e));
    } finally {
      B(false);
    }
  };
  const tabs = [
    ["home", "Ringkasan"],
    ["profile", "Profil & koreksi"],
    ["kta", "KTA digital"],
    ["dues", "Iuran sukarela"],
    ["activities", "Kegiatan"],
    ["reports", "Laporan"],
    ["services", "Layanan"],
  ];
  return (
    <div className="mp-shell">
      <header className="mp-header">
        <div>
          <small>SI-BMS {releaseVersion}</small>
          <h2>Ruang Bala</h2>
        </div>
        <div className="mp-actions">
          <button className="btn secondary" onClick={() => go("home")}>
            Website publik
          </button>
          <button className="btn secondary" onClick={logout}>
            Keluar
          </button>
        </div>
      </header>
      <main className="mp-body mp-stack">
        <Notice error={err} success={ok} />
        {snapshot === null ? (
          <div className="panel">
            <p>
              {err
                ? "Data pribadi tidak ditampilkan sampai berhasil dimuat."
                : "Memuat ruang Bala…"}
            </p>
            <button className="btn secondary" onClick={() => void load()}>
              Muat ulang
            </button>
          </div>
        ) : !snapshot.active || !m ? (
          <div className="panel">
            <h2>Keanggotaan belum aktif</h2>
            <p>
              Hubungi sekretariat. Data pribadi, KTA, dan layanan internal hanya
              tersedia bagi Bala aktif.
            </p>
          </div>
        ) : (
          <>
            <section className="mp-hero">
              <span>Keanggotaan aktif</span>
              <h1>Selamat datang, {m.title}.</h1>
              <p>
                {m.member_number || "Nomor belum tersedia"} ·{" "}
                {m.data.memberType || "Bala"} ·{" "}
                {snapshot.unit || "Unit belum ditentukan"}
              </p>
            </section>
            <nav className="mp-tabs" aria-label="Menu Bala">
              {tabs.map(([id, label]) => (
                <button
                  key={id}
                  className={tab === id ? "active" : ""}
                  onClick={() => {
                    T(id);
                    O("");
                    if (id === "profile") initForm();
                  }}
                >
                  {label}
                </button>
              ))}
            </nav>
            {tab === "home" && (
              <>
                <div className="mp-grid">
                  <div className="panel">
                    <small>Iuran tercatat atas nama Anda</small>
                    <h2>
                      {rupiah(
                        (snapshot.dues || []).reduce(
                          (a, b) => a + Number(b.amount || 0),
                          0,
                        ),
                      )}
                    </h2>
                    <button className="text-btn" onClick={() => T("dues")}>
                      Lihat riwayat
                    </button>
                  </div>
                  <div className="panel">
                    <small>Koreksi data</small>
                    <h2>{pending ? "Menunggu" : "Tidak ada yang menunggu"}</h2>
                    <button
                      className="text-btn"
                      onClick={() => {
                        T("profile");
                        initForm();
                      }}
                    >
                      Buka profil
                    </button>
                  </div>
                </div>
                <section className="panel">
                  <h2>Informasi terbaru</h2>
                  {requests[0] && (
                    <p>
                      Koreksi profil terakhir: {requests[0].status}.{" "}
                      {requests[0].response}
                    </p>
                  )}
                  {published
                    .filter((x) => x.kind === "activity")
                    .slice(0, 3)
                    .map((x) => (
                      <p key={x.id}>{x.title}</p>
                    ))}
                  {(snapshot.reports || []).slice(0, 2).map((x) => (
                    <p key={x.id}>Laporan diterbitkan: {x.title}</p>
                  ))}
                  {!requests.length &&
                    !published.some((x) => x.kind === "activity") &&
                    !snapshot.reports?.length && (
                      <Empty>Belum ada informasi baru.</Empty>
                    )}
                  <button className="btn secondary" onClick={() => void load()}>
                    Perbarui data
                  </button>
                </section>
              </>
            )}
            {tab === "profile" && (
              <>
                <section className="panel mp-stack">
                  <h2>Profil terverifikasi</h2>
                  <div className="mp-grid">
                    {Object.entries(labels).map(([k, label]) => (
                      <div key={k}>
                        <small>{label}</small>
                        <p>{(k === "title" ? m.title : m.data[k]) || "—"}</p>
                      </div>
                    ))}
                    <div>
                      <small>Email login (berbeda dari email kontak)</small>
                      <p>{snapshot.accountEmail || "—"}</p>
                    </div>
                    <div>
                      <small>Jenis Bala</small>
                      <p>{m.data.memberType || "—"}</p>
                    </div>
                  </div>
                </section>
                <section className="panel mp-stack">
                  <h2>Ajukan koreksi data</h2>
                  {pending ? (
                    <Empty>
                      Permintaan sebelumnya masih menunggu pemeriksaan Admin
                      Utama.
                    </Empty>
                  ) : (
                    <form
                      className="mp-stack"
                      onSubmit={(e) => {
                        e.preventDefault();
                        void act(async () => {
                          await requestProfile(form, reason);
                          Reason("");
                        }, "Permintaan koreksi telah dikirim.");
                      }}
                    >
                      <div className="mp-grid">
                        {Object.entries(labels).map(([k, label]) => (
                          <Field
                            key={k}
                            label={label}
                            value={form[k] || ""}
                            set={(v) => F((f) => ({ ...f, [k]: v }))}
                            type={k === "email" ? "email" : "text"}
                            required={k !== "email"}
                          />
                        ))}
                      </div>
                      <label>
                        Alasan koreksi
                        <textarea
                          required
                          maxLength={1000}
                          value={reason}
                          onChange={(e) => Reason(e.target.value)}
                        />
                      </label>
                      <p className="notice">
                        Koreksi tidak mengubah email login, status, nomor
                        anggota, atau jenis Bala.
                      </p>
                      <button className="btn primary" disabled={busy}>
                        Ajukan koreksi
                      </button>
                    </form>
                  )}
                </section>
                <section className="panel">
                  <h2>Riwayat permintaan</h2>
                  {!requests.length && <Empty>Belum ada permintaan.</Empty>}
                  {requests.map((q) => (
                    <article key={q.id} className="mp-request">
                      <strong>{q.status}</strong>
                      <small> · {fmt(q.created_at)}</small>
                      <p>{q.reason}</p>
                      <p>{q.response}</p>
                    </article>
                  ))}
                </section>
              </>
            )}
            {tab === "kta" && (
              <section className="panel mp-stack">
                <h2>Kartu tanda anggota digital</h2>
                <div className="mp-hero">
                  <h2>{m.title}</h2>
                  <p>{m.member_number || "Nomor belum diterbitkan"}</p>
                  <p>{snapshot.unit || "Unit belum ditentukan"}</p>
                </div>
                <div className="mp-actions">
                  <button
                    className="btn primary"
                    disabled={!m.verification_token || !m.member_number}
                    onClick={() => K(true)}
                  >
                    Lihat / cetak PDF
                  </button>
                  <button
                    className="btn secondary"
                    disabled={!m.verification_token || !m.member_number || busy}
                    onClick={() =>
                      void act(
                        () => downloadKta(m, snapshot.unit || ""),
                        "KTA PNG disiapkan.",
                      )
                    }
                  >
                    Unduh KTA PNG
                  </button>
                </div>
                <p>
                  KTA cetak/PDF dan PNG memuat semboyan Satu Tanah, Satu Darah, Satu Hati.
                  QR KTA memeriksa status keanggotaan aktif. Jangan bagikan data
                  atau dokumen pribadi tanpa kebutuhan.
                </p>
              </section>
            )}
            {tab === "dues" && (
              <section className="panel mp-stack">
                <h2>Riwayat iuran sukarela</h2>
                <h1>
                  {rupiah(
                    (snapshot.dues || []).reduce(
                      (a, b) => a + Number(b.amount || 0),
                      0,
                    ),
                  )}
                </h1>
                <p>
                  Hanya penerimaan iuran sukarela yang tercatat atas nomor
                  anggota Anda, bukan tagihan wajib atau tunggakan.
                </p>
                {!snapshot.dues?.length ? (
                  <Empty>Belum ada iuran yang tercatat.</Empty>
                ) : (
                  <div className="mp-table">
                    <table>
                      <thead>
                        <tr>
                          <th>Tanggal</th>
                          <th>Nominal</th>
                        </tr>
                      </thead>
                      <tbody>
                        {snapshot.dues.map((x, i) => (
                          <tr key={i}>
                            <td>{x.date}</td>
                            <td>{rupiah(Number(x.amount))}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </section>
            )}
            {tab === "activities" && (
              <section className="panel mp-stack">
                <h2>Kegiatan organisasi</h2>
                {!published.some((x) => x.kind === "activity") && (
                  <Empty>Belum ada kegiatan yang dipublikasikan.</Empty>
                )}
                {published
                  .filter((x) => x.kind === "activity")
                  .map((x) => (
                    <article key={x.id} className="mp-request">
                      <strong>{x.title}</strong>
                      <p>
                        {x.data.date} · {x.data.location}
                      </p>
                      <p>{x.data.description}</p>
                    </article>
                  ))}
                <button className="btn secondary" onClick={() => go("agenda")}>
                  Buka agenda publik
                </button>
              </section>
            )}
            {tab === "reports" && (
              <section className="panel mp-stack">
                <h2>Laporan untuk Bala</h2>
                <p>
                  Ringkasan laporan yang telah disetujui dan ditetapkan untuk
                  dibagikan kepada Bala.
                </p>
                {!snapshot.reports?.length && (
                  <Empty>Belum ada laporan yang dibagikan.</Empty>
                )}
                {snapshot.reports?.map((r) => (
                  <article className="mp-request" key={r.id}>
                    <strong>{r.title}</strong>
                    <p>
                      {r.category} {r.year} {r.period}
                    </p>
                    <div className="preserve">{r.description}</div>
                  </article>
                ))}
              </section>
            )}
            {tab === "services" && (
              <>
                <section className="panel mp-stack">
                  <h2>Layanan masyarakat</h2>
                  <p>
                    Ajukan bantuan, pendampingan, atau aspirasi melalui layanan
                    publik. Simpan bukti penerimaan dan kode pelacakan.
                  </p>
                  <div className="mp-actions">
                    <button className="btn primary" onClick={() => go("guide")}>
                      Panduan & layanan
                    </button>
                    <button
                      className="btn secondary"
                      onClick={() => go("track")}
                    >
                      Lacak pengajuan
                    </button>
                  </div>
                </section>
                <section className="panel mp-stack">
                  <h2>Pengaduan internal rahasia</h2>
                  {!snapshot.recipients?.length ? (
                    <p className="notice">
                      Belum ada akun pihak berwenang untuk menerima pengaduan
                      internal. Hubungi sekretariat melalui jalur pribadi. Admin
                      umum tidak dapat membuka pengaduan rahasia Anda.
                    </p>
                  ) : (
                    <form
                      className="mp-stack"
                      onSubmit={(e) => {
                        e.preventDefault();
                        void act(async () => {
                          await saveRecord(
                            entry("internal_complaint", subject, "Diterima", {
                              recipient,
                              description,
                              evidence: "",
                            }),
                          );
                          Subject("");
                          Description("");
                          Recipient("");
                        }, "Pengaduan internal dikirim.");
                      }}
                    >
                      <label>
                        Penerima
                        <select
                          required
                          value={recipient}
                          onChange={(e) => Recipient(e.target.value)}
                        >
                          <option value="">Pilih penerima</option>
                          {snapshot.recipients.map((r) => (
                            <option key={r} value={r}>
                              {roleLabels[r as Role] || r}
                            </option>
                          ))}
                        </select>
                      </label>
                      <Field label="Judul" value={subject} set={Subject} />
                      <label>
                        Uraian
                        <textarea
                          required
                          value={description}
                          onChange={(e) => Description(e.target.value)}
                        />
                      </label>
                      <button className="btn primary" disabled={busy}>
                        Kirim secara rahasia
                      </button>
                    </form>
                  )}
                  {complaints.map((c) => (
                    <article className="mp-request" key={c.id}>
                      <strong>
                        {c.title} · {c.status}
                      </strong>
                      <p>{c.data.description}</p>
                      <p>{c.data.result}</p>
                    </article>
                  ))}
                </section>
              </>
            )}
          </>
        )}
      </main>
      <footer className="admin-footer">
        <Tagline />
      </footer>
      {kta && m && (
        <KtaModal
          entry={m}
          profile={profile}
          unit={snapshot?.unit || ""}
          onClose={() => K(false)}
        />
      )}
    </div>
  );
}
