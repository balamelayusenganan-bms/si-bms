import { IdentityCardModal } from "./identity";
import { IdentityPhotoProfile } from "./identity-card";
import { MemberEngagement } from "./engagement";
import { releaseVersion } from "./release";
import { requestPwaUpdateCheck } from "./pwa-update";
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
  ProfileRequest,
  PortalSnapshot,
} from "./member-api";
import { KtaModal } from "./extras";
import {
  accountAction,
  collectiveKta,
  generatePassword,
  validPassword,
  type BalaAccountRow,
  type PasswordStatus,
} from "./bala-accounts";
import { Tagline } from "./public-guide";
import { BalaAccountDirectory } from "./bala-bulk-ui";
import { SocialContent } from "./bala-social";
import { privateCredentialMessage, deliveryContact, enrichDirectory } from "./bala-bulk";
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
  const [messageRecipient, MR] = useState<BalaAccountRow | null>(null);
  const [dir, D] = useState<BalaAccountRow[]>([]),
    [requests, R] = useState<ProfileRequest[]>([]),
    [err, ER] = useState(""),
    [ok, O] = useState(""),
    [busy, B] = useState(false),
    [selected, Sel] = useState(""),
    [password, PW] = useState(""),
    [show, Show] = useState(false),
    [privateMessage, Private] = useState(""),
    [board, Board] = useState(""),
    [member, M] = useState(""),
    [contact, C] = useState(""),
    [domicile, Dom] = useState(""),
    [boardEmail, BE] = useState(""),
    [notes, N] = useState<Record<string, string>>({});
  const load = async () => {
    if (!demo) {
      const [rows, req] = await Promise.all([
        rpc<BalaAccountRow[]>("bms_bala_directory_v216"),
        profileRequests(),
      ]);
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
  const demoDir: BalaAccountRow[] = members.map((x) => ({
    member_id: x.id,
    title: x.title,
    number: x.member_number || null,
    status: x.status,
    account_linked: false,
    account_conflict: false,
    must_change: false,
  }));
  const directory = demo ? demoDir : dir;
  const selectedRow = directory.find(
    (x) =>
      x.member_id === selected &&
      x.status === "Aktif" &&
      x.number &&
      !x.account_conflict,
  );
  const collective = collectiveKta(directory);
  const enriched = enrichDirectory(directory, records);
  const privateTargetRow = messageRecipient
    ? enrichDirectory([messageRecipient], records)[0] : null;
  const privatePhone = privateTargetRow
    ? deliveryContact(privateTargetRow, enriched).phone : null;
  useEffect(() => {
    if (selected)
      document
        .getElementById("bala-password-admin")
        ?.scrollIntoView({ block: "nearest" });
  }, [selected]);
  useEffect(() => {
    if (!privateMessage) return;
    const warn = (e: BeforeUnloadEvent) => { e.preventDefault(); e.returnValue = ""; };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [privateMessage]);
  useEffect(() => {
    if (privateMessage)
      document
        .getElementById("bala-private-message")
        ?.scrollIntoView({ block: "nearest" });
  }, [privateMessage]);
  const picked = boards.find((x) => x.id === board);
  const pending = requests.filter((q) => q.status === "Menunggu").length;
  return (
    <div className="mp-stack">
      <div className="desk-welcome">
        <div>
          <span className="kicker">SI-BMS {releaseVersion}</span>
          <h1>Akun & layanan Bala</h1>
          <p>
            Hubungkan pengurus, kelola akun berdasarkan nomor anggota, bagikan
            daftar KTA dan tinjau koreksi profil.
          </p>
        </div>
        <button className="btn secondary" onClick={() => go("admin/member")}>
          Buka keanggotaan
        </button>
      </div>
      <Notice error={err} success={ok} />
      <div className="mp-actions">
        <button
          className="btn secondary"
          onClick={() =>
            document
              .getElementById("bala-accounts-section")
              ?.scrollIntoView({ behavior: "smooth" })
          }
        >
          Kelola akun
        </button>
        <button
          className="btn secondary"
          onClick={() =>
            document
              .getElementById("bala-share-section")
              ?.scrollIntoView({ behavior: "smooth" })
          }
        >
          Bagikan nomor KTA
        </button>
        <button
          className="btn secondary"
          onClick={() =>
            document
              .getElementById("bala-correction-section")
              ?.scrollIntoView({ behavior: "smooth" })
          }
        >
          Koreksi profil
        </button>
      </div>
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
      <section className="panel mp-stack" id="bala-accounts-section">
        <h2>2. Buat & kelola akun Bala</h2>
        <p>
          Aktifkan akun layanan pribadi untuk semua Bala aktif bernomor KTA.
          Pilih satu password awal seragam yang ditentukan admin atau password unik otomatis. Tanpa email, OTP,
          undangan, atau kewajiban ganti password saat login pertama.
          Akun sosialisasi lama hanya untuk peralihan; tidak perlu membuat akses bersama baru.
        </p>
        <div className="mp-metrics">
          <div>
            <strong>
              {directory.filter((x) => x.status === "Aktif" && x.number).length}
            </strong>{" "}
            Bala aktif bernomor
          </div>
          <div>
            <strong>
              {
                directory.filter(
                  (x) => x.status === "Aktif" && x.account_linked,
                ).length
              }
            </strong>{" "}
            akun pribadi terhubung
          </div>
          <div>
            <strong>
              {
                directory.filter(
                  (x) =>
                    x.status === "Aktif" && x.must_change && x.account_linked,
                ).length
              }
            </strong>{" "}
            akun pribadi lama terbatas
          </div>
          <div>
            <strong>
              {
                directory.filter(
                  (x) => x.status === "Aktif" && x.social_enabled,
                ).length
              }
            </strong>{" "}
            akses sosialisasi lama
          </div>
          <div>
            <strong>
              {
                directory.filter(
                  (x) =>
                    x.status === "Aktif" &&
                    x.social_enabled &&
                    x.social_last_login_at,
                ).length
              }
            </strong>{" "}
            pernah masuk sosialisasi
          </div>
        </div>
        <div className="mp-actions">
          <button
            className="btn secondary"
            onClick={() => go("admin/member/pending")}
          >
            Antrean verifikasi & KTA
          </button>
        </div>
        {demo && (
          <p className="notice">
            Pratinjau — pembuatan dan reset akun nyata hanya tersedia pada
            deployment produksi.
          </p>
        )}
        <BalaAccountDirectory
          directory={directory}
          records={records}
          demo={demo}
          busy={busy}
          manualOpen={!!selectedRow || !!privateMessage}
          onManual={(id) => {
            Sel(id);
            PW(generatePassword());
            Show(false);
            Private("");
          }}
          onBusy={B}
          createAccount={(pw, id) => accountAction("create_private", pw, id)}
          revokeSocial={(id) => accountAction("social_revoke", "", id)}
          reload={async () => {
            const rows = await rpc<BalaAccountRow[]>("bms_bala_directory_v216");
            D(rows);
            return rows;
          }}
        />
        {selectedRow && (
          <form
            id="bala-password-admin"
            className="mp-stack mp-request"
            onSubmit={(e) => {
              e.preventDefault();
              if (!validPassword(password)) {
                ER(
                  "Gunakan minimal 12 karakter dengan huruf besar, kecil, angka dan simbol (maksimal 72 byte).",
                );
                return;
              }
              if (
                !confirm(
                  selectedRow.account_linked
                    ? "Identitas Bala telah diperiksa? Reset ini mengganti kata sandi lama. Kirim password unik secara pribadi."
                    : "Identitas penerima telah diverifikasi secara pribadi? Aktifkan layanan pribadi dan kirim kata sandi unik secara privat.",
                )
              )
                return;
              const pw = password,
                n = selectedRow.number!,
                title = selectedRow.title,
                memberId = selectedRow.member_id,
                action = selectedRow.account_linked
                  ? "reset_private"
                  : "create_private";
              Private("");
              MR(null);
              PW("");
              Show(false);
              void run(
                async () => {
                  await accountAction(action, pw, memberId);
                  Sel("");
                  MR(selectedRow);
                  Private(privateCredentialMessage({ title, number: n }, pw, base() + "#login"));
                },
                action === "create_private"
                  ? "Akun dibuat. Sampaikan kata sandi secara privat."
                  : "Kata sandi direset. Sampaikan kata sandi sementara secara privat.",
              );
            }}
          >
            <h3>
              {selectedRow.account_linked ? "Reset kata sandi" : "Buat akun"} —{" "}
              {selectedRow.title}
            </h3>
            <p>
              Username: <strong>{selectedRow.number}</strong>
            </p>
            <label>
              Kata sandi pribadi awal{" "}
              <input
                type={show ? "text" : "password"}
                value={password}
                readOnly
                autoComplete="new-password"
                required
                minLength={12}
                maxLength={72}
              />
            </label>
            <div className="mp-actions">
              <button
                type="button"
                className="btn secondary"
                onClick={() => Show((x) => !x)}
              >
                {show ? "Sembunyikan" : "Tampilkan"}
              </button>
              <button
                type="button"
                className="btn secondary"
                onClick={() => PW(generatePassword())}
              >
                Buat acak
              </button>
            </div>
            <small>
              Kata sandi pribadi dibuat acak untuk melindungi data Bala. Jangan
              gunakan atau bagikan kata sandi sosialisasi sebagai password
              pribadi.
            </small>
            <div className="mp-actions">
              <button
                className="btn primary"
                disabled={busy || !validPassword(password)}
              >
                {selectedRow.account_linked
                  ? "Reset sekarang"
                  : "Aktifkan akun pribadi"}
              </button>
              <button
                type="button"
                className="btn secondary"
                onClick={() => {
                  Sel("");
                  PW("");
                  Show(false);
                }}
              >
                Batal
              </button>
            </div>
          </form>
        )}
        {privateMessage && (
          <div className="mp-stack notice" id="bala-private-message">
            <strong>
              Password pribadi awal — kirim hanya kepada Bala tersebut!
            </strong>
            <p>
              Teks hanya tersedia di layar ini. Jangan bagikan ke grup, jangan
              screenshot bersama daftar kolektif.
            </p>
            <textarea
              readOnly
              rows={6}
              value={privateMessage}
              aria-label="Kredensial privat sementara"
            />
            <div className="mp-actions">
              <button
                className="btn primary"
                onClick={async () => {
                  try {
                    await navigator.clipboard.writeText(privateMessage);
                    O("Pesan privat disalin. Kirim ke chat pribadi anggota.");
                  } catch {
                    O("Pilih teks di atas dan salin manual.");
                  }
                }}
              >
                Salin pesan privat
              </button>
              <button className="btn secondary" disabled={!privatePhone || busy} onClick={() => {
                if (privatePhone && confirm("Pastikan chat pribadi " + messageRecipient?.title + " (+" + privatePhone + ") benar. Salin pesan terlebih dahulu dan jangan kirim ke grup."))
                  window.open("https://wa.me/" + privatePhone, "_blank", "noopener,noreferrer");
              }}>Buka chat pribadi</button>
              <button className="btn secondary" onClick={() => {
                if (!confirm("Password sudah diberikan kepada anggota yang benar? Password akan dihapus dari layar.")) return;
                Private(""); MR(null);
              }}>
                Tutup & hapus dari layar
              </button>
            </div>
          </div>
        )}
      </section>
      <section className="panel mp-stack" id="bala-share-section">
        <h2>3. Bagikan daftar nomor KTA</h2>
        <p>
          Daftar umum mencakup semua Bala aktif yang memiliki nomor KTA,
          termasuk yang belum punya akun. Hanya nama dan nomor anggota, tanpa
          kata sandi, kontak, alamat, atau QR. Bagikan di grup internal BMS yang
          berwenang setelah memastikan persetujuan organisasi dan anggota.
        </p>
        <div className="mp-metrics">
          <div>
            <strong>{collective.count}</strong> nomor KTA siap dibagikan
          </div>
        </div>
        <label>
          Pratinjau pesan kolektif
          <textarea
            rows={8}
            readOnly
            value={collective.text}
            onFocus={(e) => e.target.select()}
            aria-label="Daftar nama dan nomor KTA"
          />
        </label>
        <div className="mp-actions">
          <button
            className="btn primary"
            disabled={!collective.count || busy}
            onClick={async () => {
              if (
                !confirm(
                  "Bagikan nama dan nomor KTA anggota aktif ke grup internal BMS? Pastikan daftar ini diizinkan untuk dibagikan.",
                )
              )
                return;
              try {
                if (navigator.share) {
                  await navigator.share({
                    title: "Daftar nomor KTA BMS",
                    text: collective.text,
                  });
                  O("Daftar dibagikan melalui aplikasi yang dipilih.");
                } else {
                  await navigator.clipboard.writeText(collective.text);
                  O(
                    "Daftar disalin. Buka WhatsApp dan tempel sekali di grup BMS.",
                  );
                }
              } catch (e) {
                if ((e as Error).name !== "AbortError")
                  ER(
                    "Berbagi gagal; gunakan Salin daftar atau pilih teks manual.",
                  );
              }
            }}
          >
            Bagikan ke WhatsApp
          </button>
          <button
            className="btn secondary"
            disabled={!collective.count || busy}
            onClick={async () => {
              if (
                !confirm(
                  "Salin daftar nama dan nomor KTA untuk grup internal BMS?",
                )
              )
                return;
              try {
                await navigator.clipboard.writeText(collective.text);
                O("Daftar disalin. Tempel sekali di grup WhatsApp BMS.");
              } catch {
                ER("Clipboard tidak tersedia. Pilih teks dan salin manual.");
              }
            }}
          >
            Salin daftar
          </button>
          <button
            className="btn secondary"
            disabled={!collective.count || busy}
            onClick={() => {
              if (
                !confirm(
                  "Unduh daftar nama dan nomor KTA untuk penggunaan internal?",
                )
              )
                return;
              const url = URL.createObjectURL(
                new Blob([collective.text], {
                  type: "text/plain;charset=utf-8",
                }),
              );
              const a = document.createElement("a");
              a.href = url;
              a.download = "Daftar-Nomor-KTA-BMS.txt";
              a.click();
              setTimeout(() => URL.revokeObjectURL(url), 1000);
            }}
          >
            Unduh TXT
          </button>
        </div>
      </section>
      <section className="panel mp-stack" id="bala-correction-section">
        <h2>4. Koreksi profil Bala ({pending} menunggu)</h2>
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
export function RecoveryView({
  reset,
  go,
}: {
  reset: boolean;
  go: (p: string) => void;
}) {
  const [memberRecovery, MemberRecovery] = useState(!reset);
  const [recoveryNumber, RecoveryNumber] = useState("");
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
      {!reset && (
        <div className="panel mp-stack">
          <h2>Pilih pemulihan akun</h2>
          <div className="mp-actions">
            <button className={"btn " + (memberRecovery ? "primary" : "secondary")} onClick={() => { MemberRecovery(true); ER(""); O(""); }}>Bala — nomor KTA</button>
            <button className={"btn " + (!memberRecovery ? "primary" : "secondary")} onClick={() => { MemberRecovery(false); ER(""); O(""); }}>Pengurus — email</button>
          </div>
          {memberRecovery && <>
            <p>Reset password Bala dilakukan Admin Utama setelah memeriksa identitas. Tidak perlu email atau OTP. Jangan berikan password lama kepada siapa pun.</p>
            <label>Nomor KTA (opsional, untuk menyiapkan pesan)
              <input placeholder="BMS-2026-000001" value={recoveryNumber} onChange={e=>RecoveryNumber(e.target.value)} />
            </label>
            <div className="mp-actions">
              <button className="btn primary" onClick={() => go("contact")}>Hubungi sekretariat untuk reset</button>
              <button className="btn secondary" onClick={async () => {
                const n=recoveryNumber.trim().toUpperCase();
                if (n && !/^BMS-\d{4}-\d{6,}$/.test(n)) { ER("Periksa format nomor KTA."); return; }
                const message="Yth. Admin Utama BMS, saya memerlukan reset password akun Bala."+(n?" Nomor KTA saya: "+n+".":"")+" Mohon verifikasi identitas melalui jalur pribadi.";
                ER(""); O("");
                try { await navigator.clipboard.writeText(message); O("Pesan permintaan reset disalin. Kirim hanya kepada Admin Utama melalui kontak resmi."); }
                catch { ER("Papan klip tidak tersedia. Hubungi sekretariat secara pribadi."); }
              }}>Salin permintaan reset</button>
            </div>
          </>}
        </div>
      )}
      <div className="panel mp-stack">
        <Notice error={err} success={ok} />
        {!reset && memberRecovery ? (
          <p>Setelah admin memberikan password baru secara pribadi, masuk kembali menggunakan nomor KTA dan password baru. Tidak wajib mengganti password.</p>
        ) : demo ? (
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
function BalaPasswordForm({ onDone, onRecover }: { onDone: () => Promise<void>; onRecover: () => void }) {
  const [current, C] = useState(""),
    [password, P] = useState(""),
    [repeat, R] = useState(""),
    [busy, B] = useState(false),
    [error, E] = useState("");
  return (
    <section className="panel mp-stack">
      <h2>Ubah kata sandi (opsional)</h2>
      <p>
        Gunakan kata sandi baru yang hanya Anda ketahui. Minimal 12 karakter
        dengan huruf besar, kecil, angka dan simbol. Jangan gunakan password
        sosialisasi yang pernah dibagikan. Setelah berhasil, masuk kembali.
      </p>
      {demo ? (
        <Empty>Perubahan kata sandi nyata hanya tersedia di produksi.</Empty>
      ) : (
        <form
          className="mp-stack"
          onSubmit={async (e) => {
            e.preventDefault();
            E("");
            if (
              !validPassword(password) ||
              password !== repeat ||
              password === current
            ) {
              E(
                "Periksa kekuatan kata sandi baru, pengulangan dan pastikan berbeda dari kata sandi lama.",
              );
              return;
            }
            B(true);
            try {
              await accountAction("change", password, undefined, current);
              C("");
              P("");
              R("");
              await onDone();
            } catch (e) {
              E(msg(e));
            } finally {
              B(false);
            }
          }}
        >
          <label>
            Kata sandi saat ini
            <input
              type="password"
              autoComplete="current-password"
              required
              value={current}
              onChange={(e) => C(e.target.value)}
            />
          </label>
          <label>
            Kata sandi baru
            <input
              type="password"
              autoComplete="new-password"
              required
              minLength={12}
              maxLength={72}
              value={password}
              onChange={(e) => P(e.target.value)}
            />
          </label>
          <label>
            Ulang kata sandi baru
            <input
              type="password"
              autoComplete="new-password"
              required
              value={repeat}
              onChange={(e) => R(e.target.value)}
            />
          </label>
          {error && (
            <div className="error" role="alert">
              {error}
            </div>
          )}
          <button className="btn primary" disabled={busy}>
            {busy ? "Menyimpan…" : "Simpan kata sandi baru"}
          </button>
        </form>
      )}
      <div className="mp-actions">
        <button type="button" className="btn secondary" disabled={busy} onClick={onRecover}>Lupa password? Minta reset Admin Utama</button>
      </div>
    </section>
  );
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
  const [passwordStatus, PS] = useState<PasswordStatus | null>(null),
    [snapshot, S] = useState<PortalSnapshot | null>(null),
    [requests, R] = useState<ProfileRequest[]>([]),
    [complaints, CP] = useState<Entry[]>([]),
    [tab, T] = useState("home"),
    [unread, setUnread] = useState(0),
    [err, ER] = useState(""),
    [ok, O] = useState(""),
    [busy, B] = useState(false),
    [kta, K] = useState(false),
    [idCard, setIdCard] = useState(false),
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
      const ps = demo
        ? { active: true, must_change: false, stale_session: false }
        : await rpc<PasswordStatus>("bms_bala_password_status_v214");
      if (!ps) throw Error("Relasi akun Bala tidak tersedia.");
      const s =
        ps.active && !ps.must_change && !ps.stale_session
          ? await portalSnapshot()
          : { active: false };
      const [r, c] = s.active
        ? await Promise.all([
            profileRequests(),
            getRecords(["internal_complaint"]),
          ])
        : [[], []];
      if (!mounted.current || n !== epoch.current) return;
      PS(ps);
      S(s);
      R(r);
      CP(c);
      ER("");
      if (!s.active) {K(false);setIdCard(false);}
    } catch (e) {
      if (mounted.current && n === epoch.current) {
        PS(null);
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
  useEffect(() => {
    if (demo || !snapshot?.active) { setUnread(0); return; }
    let alive=true;
    const check=async()=>{if(document.visibilityState!=="visible")return;try{const count=await rpc<number>("bms_eng_unread_v220");if(alive)setUnread(count);}catch{/* keep core portal available if migration missing */}};
    void check();
    const timer=setInterval(check,30000);
    window.addEventListener("focus",check);
    window.addEventListener("bms-engagement-change",check);
    return()=>{alive=false;clearInterval(timer);window.removeEventListener("focus",check);window.removeEventListener("bms-engagement-change",check);};
  },[snapshot?.active]);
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
    ["dues", "Iuran & bukti"],
    ["notices", "Notifikasi"],
    ["participation", "Partisipasi"],
    ["proposals", "Usulan program"],
    ["library", "Perpustakaan"],
    ["activities", "Kegiatan"],
    ["reports", "Laporan internal"],
    ["services", "Pengaduan & layanan"],
    ["password", "Kata sandi"],
  ];
  return (
    <div className="mp-shell">
      <header className="mp-header">
        <div>
          <small>SI-BMS {releaseVersion}</small>
          <h2>Ruang Bala</h2>
        </div>
        <div className="mp-actions">
          {!demo && <button className="btn secondary" onClick={requestPwaUpdateCheck}>Periksa pembaruan</button>}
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
        ) : passwordStatus?.active && passwordStatus.must_change ? (
          <>
            <SocialContent published={published} go={go} legacy />
            <details className="panel">
              <summary>
                Ubah kata sandi secara sukarela untuk membuka layanan pribadi
              </summary>
              <BalaPasswordForm
                onRecover={() => go("forgot")}
                onDone={async () => {
                  await supabase?.auth.signOut({ scope: "local" });
                  go("login");
                }}
              />
            </details>
          </>
        ) : passwordStatus?.active && passwordStatus.stale_session ? (
          <div className="panel mp-stack">
            <h2>Sesi harus diperbarui</h2>
            <p>Kata sandi telah berubah. Masuk ulang dengan kata sandi baru.</p>
            <button
              className="btn primary"
              onClick={async () => {
                await supabase?.auth.signOut({ scope: "local" });
                go("login");
              }}
            >
              Masuk ulang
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
                  {label}{id === "notices" && unread > 0 ? " ("+unread+")" : ""}
                </button>
              ))}
            </nav>
            {tab === "home" && (
              <>
                <section className="panel mp-stack bala-service-home">
                  <h2>Layanan anggota</h2>
                  <div className="bala-service-grid">
                    {[
                      ["profile", "Profil & koreksi data", "Lihat profil terverifikasi dan ajukan perubahan."],
                      ["kta", "KTA & ID card", "Lihat dan cetak KTA digital serta ID card sendiri."],
                      ["dues", "Iuran & bukti penerimaan", "Konfirmasi pembayaran, lihat riwayat dan cetak bukti."],
                      ["notices","Notifikasi","Baca informasi organisasi."],
                      ["participation","Partisipasi","Konfirmasi kehadiran dan lihat riwayat aktual."],
                      ["proposals","Usulan program","Kirim ide dan pantau tindak lanjut."],
                      ["library","Perpustakaan digital","Baca dan unduh dokumen resmi."],
                      ["reports", "Laporan internal", "Laporan disetujui untuk Bala."],
                      ["services", "Pengaduan & layanan", snapshot.recipients?.length ? "Ajukan pengaduan kepada pihak berwenang." : "Layanan publik aktif; pengaduan internal menunggu penerima berwenang."],
                      ["password", "Kata sandi", "Ubah secara sukarela atau minta reset admin."],
                    ].map(([id, title, detail]) => (
                      <button type="button" className="bala-service-link" key={id} onClick={() => {
                        T(id); O(""); if(id === "profile") initForm();
                      }}>
                        <strong>{title}</strong><small>{detail}</small><span aria-hidden="true">→</span>
                      </button>
                    ))}
                  </div>
                </section>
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
            {tab === "password" && (
              <BalaPasswordForm
                onRecover={() => go("forgot")}
                onDone={async () => {
                  await supabase?.auth.signOut({ scope: "local" });
                  go("login");
                }}
              />
            )}
            {tab === "profile" && (
              <>
                <section className="panel mp-stack">
                  <h2>Profil terverifikasi</h2>
                  <IdentityPhotoProfile member={m} refreshKey={idCard} onEdit={()=>setIdCard(true)}/>
                  <div className="mp-grid">
                    {Object.entries(labels).map(([k, label]) => (
                      <div key={k}>
                        <small>{label}</small>
                        <p>{(k === "title" ? m.title : m.data[k]) || "—"}</p>
                      </div>
                    ))}
                    <div>
                      <small>Username (nomor anggota)</small>
                      <p>{m.member_number || "—"}</p>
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
                        Koreksi tidak mengubah akun login, status, nomor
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
                <div className="mp-stack">
                  <h3>ID card Bala</h3>
                  <p>Kartu pengenal vertikal 54 × 86 mm dua sisi. Atur foto identitas, simpan privat, unduh PNG atau cetak PDF. KTA asli tetap berlaku.</p>
                  <button className="btn secondary" disabled={!m.verification_token||!m.member_number} onClick={()=>setIdCard(true)}>Atur foto / cetak ID card</button>
                </div>
                <p>
                  KTA cetak/PDF dan PNG memuat semboyan Satu Tanah, Satu Darah,
                  Satu Hati. QR KTA memeriksa status keanggotaan aktif. Jangan
                  bagikan data atau dokumen pribadi tanpa kebutuhan.
                </p>
              </section>
            )}
            {tab === "dues" && demo && (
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
            {(["dues","notices","participation","proposals","library"].includes(tab) && !(demo && tab === "dues")) && <MemberEngagement section={tab} />}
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
      {idCard && snapshot?.active && m && <IdentityCardModal key={m.id} own member={m} profile={profile} unit={snapshot.unit||""} onClose={()=>setIdCard(false)}/>}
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
