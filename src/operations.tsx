import React, { useEffect, useState } from "react";
import QRCode from "qrcode";
import { Entry, Profile, Role, rupiah, safeUrl, entry } from "./model";
import { demo, approveRecord, saveRecord } from "./api";
import { rpc } from "./member-api";
import {
  cardSubjects,
  filterSubjects,
  cardOfficeLabel,
  pagesOfCards,
} from "./card-model";
import { BulkIdentityModal } from "./identity";
import { localDate, roleLabels } from "./adart";
import { releaseVersion } from "./release";

type Go = (s: string) => void;
const err = (e: unknown) => (e instanceof Error ? e.message : String(e));
const link = (go: Go, path: string, label: string) => (
  <button className="btn secondary" onClick={() => go("admin/" + path)}>
    {label}
  </button>
);
const roleSteps: Partial<
  Record<
    Role,
    { title: string; intro: string; steps: [string, string, string][] }
  >
> = {
  sekretaris: {
    title: "Sekretaris",
    intro:
      "Administrasi organisasi, data kepengurusan, keanggotaan dan penerbitan identitas.",
    steps: [
      [
        "Verifikasi keanggotaan",
        "member",
        "Periksa pengajuan, kelengkapan, duplikasi dan dasar persetujuan. Aktifkan hanya setelah memenuhi ketentuan; KTA terbit otomatis.",
      ],
      [
        "Tautkan kepengurusan",
        "board",
        "Pastikan jabatan, bidang, unit, masa bakti, dan relasi Bala benar. Jangan membuat data anggota kedua.",
      ],
      [
        "Siapkan dan cetak identitas",
        "cards",
        "Pilih Bala aktif. Periksa foto melalui menu Keanggotaan atau Kepengurusan, lalu pilih KTA/ID card kolektif. Catat Siap cetak, cetak atau PDF dengan ukuran aktual, periksa QR dan hasil fisik. Setelah benar-benar dicetak, catat Dicetak; setelah dibagikan, catat Diserahkan. Cetak ulang perlu alasan.",
      ],
      [
        "Surat dan arsip",
        "letter",
        "Buat surat, nomor surat sesuai register, kemudian arsipkan dokumen bertanda tangan.",
      ],
      [
        "Rapat dan keputusan",
        "meeting",
        "Catat agenda, hadir, kuorum, notulen dan keputusan sah. Hubungkan keputusan dengan rapat selesai.",
      ],
      [
        "Program dan publikasi",
        "program",
        "Kelola program, kegiatan, berita resmi. Publikasikan hanya setelah naskah disetujui organisasi.",
      ],
      [
        "Laporan kegiatan",
        "annual_report",
        "Siapkan draf dan serahkan untuk pemeriksaan/persetujuan. Berkoordinasi dengan Bendahara untuk LPJ keuangan.",
      ],
    ],
  },
  bendahara: {
    title: "Bendahara",
    intro:
      "Pembukuan organisasi dari satu sumber transaksi, iuran, kas tunai, rekening bank, dan pertanggungjawaban.",
    steps: [
      [
        "Tetapkan saldo awal",
        "cash",
        "Isi nama bank, pemegang rekening organisasi, empat digit terakhir opsional, tanggal awal dan saldo sebelum transaksi tanggal mulai. Dasarkan pada kas fisik dan rekening koran. Saldo awal hanya sekali; jangan masukkan kembali penerimaan yang sudah termasuk.",
      ],
      [
        "Catat penerimaan",
        "finance",
        "Pilih Penerimaan, tanggal, nominal, Tunai/Bank dan nomor bukti; pilih Tercatat setelah dana benar-benar diterima. Lampirkan bukti.",
      ],
      [
        "Konfirmasi iuran",
        "engagement",
        "Periksa pengajuan bukti iuran Bala. Konfirmasi hanya setelah dana masuk; sistem mencatat transaksi dan riwayat Bala. Jangan input transaksi iuran yang sama dua kali.",
      ],
      [
        "Ajukan pengeluaran",
        "finance",
        "Buat draf, sertakan bukti, pilih kas/rekening dan ajukan Menunggu persetujuan. Setelah Ketua menyetujui sesuai batas serta keputusan rapat bila diperlukan, ubah ke Tercatat saat uang dibayar. Jangan ubah rincian transaksi terkunci.",
      ],
      [
        "Pindah buku kas–bank",
        "cash",
        "Gunakan transfer internal khusus setoran/penarikan, bukan penerimaan/pengeluaran baru. Bukti wajib; bila keliru, gunakan pembalikan terpisah.",
      ],
      [
        "Rekonsiliasi rekening",
        "cash",
        "Bandingkan saldo buku Bank dengan rekening koran pada tanggal yang sama. Selisih bukan otomatis transaksi; telusuri bukti dan koreksi sesuai prosedur.",
      ],
      [
        "Laporan dan LPJ",
        "annual_report",
        "Gunakan Buku kas & bank untuk saldo, cetak rekap atau buat draf laporan. Periksa periode serta bukti, lalu ajukan persetujuan Ketua; LPJ tahunan diperiksa Dewan Pakar dahulu.",
      ],
    ],
  },
  ketua: {
    title: "Ketua Umum",
    intro:
      "Pengendalian dan pengambilan keputusan tanpa mencampur pekerjaan input Bendahara/Sekretaris.",
    steps: [
      [
        "Pantau dashboard",
        "dashboard",
        "Periksa realisasi program, kegiatan, kepengurusan dan data organisasi yang diizinkan.",
      ],
      [
        "Persetujuan pengeluaran",
        "approvals",
        "Buka antrean, periksa nominal, sumber dana, bukti serta dasar keputusan jika melebihi batas. Setujui atau kembalikan untuk perbaikan. Persetujuan belum berarti pembayaran.",
      ],
      [
        "Kerja sama",
        "cooperation",
        "Periksa rincian komitmen; keputusan rapat diperlukan untuk komitmen tertentu. Gunakan antrean persetujuan.",
      ],
      [
        "Pantau kas dan rekening",
        "cash",
        "Lihat saldo kas/bank, transfer, dan hasil rekonsiliasi. Bendahara yang mencatat transaksi.",
      ],
      [
        "Pengesahan laporan",
        "approvals",
        "Periksa laporan periodik. LPJ tahunan harus berstatus Diperiksa oleh Dewan Pakar. Setujui hanya jika bukti dan isi lengkap.",
      ],
      [
        "Pengaduan internal",
        "internal_complaint",
        "Tindak lanjuti hanya pengaduan yang ditujukan kepada Ketua Umum. Kerahasiaan wajib dijaga.",
      ],
      [
        "Riwayat keputusan",
        "audit",
        "Periksa audit dan dokumentasi. Jangan berbagi password akun pengurus. Ganti password sendiri melalui Keamanan akun.",
      ],
    ],
  },
};
export function RoleGuide({ role, go }: { role: Role; go: Go }) {
  const roles =
    role === "admin"
      ? (["sekretaris", "bendahara", "ketua"] as Role[])
      : [role];
  return (
    <>
      <div className="desk-welcome">
        <div>
          <span className="kicker">Panduan operasional · {releaseVersion}</span>
          <h1>
            Panduan kerja {role === "admin" ? "pengurus" : roleLabels[role]}
          </h1>
          <p>Alur pekerjaan harian, pemeriksaan, dan pertanggungjawaban.</p>
        </div>
      </div>
      <section className="panel"><h2>Login dan keamanan akun</h2><p>Masuk melalui halaman login yang sama menggunakan email pengurus dan password pribadi. Jika password lupa, hubungi Admin Utama untuk reset. Jika peran/bidang berubah atau akun diaktifkan kembali, login ulang. Ganti password sendiri melalui menu Keamanan akun; Admin Utama dilindungi dan menggunakan jalur Supabase.</p>{link(go,"security","Keamanan akun")}</section>
      {role === "admin" && (
        <section className="panel">
          <h2>Pengelolaan akun pengurus</h2>
          <p>
            Buka Manajemen Akun Pengurus → Buat akun pengurus. Isi email login, password awal, peran dan relasi Bala opsional. Akun Auth lama yang sudah berperan tampil otomatis. Untuk akun lama belum berperan, tautkan nonaktif, reset, lalu aktifkan. Akun pribadi Bala tetap
            terpisah. Login pengurus pada halaman yang sama menggunakan email.
            Jangan gunakan password bersama. Admin dapat melakukan seluruh input
            operasional, pengelolaan kartu dan kas; untuk keputusan yang sudah
            ditandatangani Ketua/Dewan Pakar gunakan Catat keputusan eksternal,
            bukan menyetujui atas nama sendiri. Pengaduan rahasia hanya pelapor
            dan penerima. Perbarui kebijakan privasi organisasi untuk
            mencantumkan akses foto oleh Sekretaris yang berwenang.
          </p>
          {link(go, "staff-accounts", "Manajemen Akun Pengurus")}
        </section>
      )}
      {roles.map((r) => {
        const g = roleSteps[r];
        return (
          g && (
            <section className="panel" key={r}>
              <h2>{g.title}</h2>
              <p>{g.intro}</p>
              <ol className="ops-steps">
                {g.steps.map(([title, path, desc]) => (
                  <li key={title}>
                    <h3>{title}</h3>
                    <p>{desc}</p>
                    {role === "admin" && path === "internal_complaint" ? (
                      <small>
                        Hanya akun penerima yang dapat membuka pengaduan
                        rahasia.
                      </small>
                    ) : (
                      link(go, path, "Buka menu")
                    )}
                  </li>
                ))}
              </ol>
              <p className="notice">
                Sebelum keluar, pastikan status simpan berhasil, periksa data
                terbaru dan simpan bukti yang diperlukan. Hubungi Admin Utama
                jika hak akses atau koneksi tidak sesuai.
              </p>
            </section>
          )
        );
      })}
    </>
  );
}
export function RoleWork({
  role,
  records,
  go,
}: {
  role: Role;
  records: Entry[];
  go: Go;
}) {
  if (!["admin", "sekretaris", "bendahara", "ketua"].includes(role))
    return null;
  const pending = records.filter(
    (e) =>
      ["finance", "cooperation"].includes(e.kind) &&
      e.status === "Menunggu persetujuan",
  ).length;
  return (
    <section className="panel">
      <h2>Ruang kerja {roleLabels[role]}</h2>
      <div className="guide-actions">
        {["admin", "sekretaris"].includes(role) &&
          link(go, "cards", "Register & cetak kartu")}
        {["admin", "bendahara", "ketua"].includes(role) &&
          link(go, "cash", "Buku kas & bank")}
        {["admin", "ketua"].includes(role) &&
          link(go, "approvals", "Antrean persetujuan (" + pending + ")")}
        {link(go, "role-guide", "Panduan operasional kerja")}
      </div>
    </section>
  );
}
type CardEvent = {
  id: string;
  member_id: string;
  card_type: string;
  action: string;
  note: string;
  created_at: string;
};
type CardSnapshot = { events: CardEvent[]; photoIds: string[] };
export function CardRegister({
  records,
  profile,
  go,
}: {
  records: Entry[];
  profile: Profile;
  go: Go;
}) {
  const [snapshot, S] = useState<CardSnapshot | null>(null),
    [busy, B] = useState(false),
    [message, M] = useState(""),
    [error, E] = useState(""),
    [q, Q] = useState(""),
    [unit, U] = useState(""),
    [field, F] = useState(""),
    [selected, C] = useState<string[]>([]),
    [type, T] = useState("KTA"),
    [action, A] = useState("Siap cetak"),
    [note, N] = useState(""),
    [bulk, D] = useState<"member" | "board" | null>(null),
    [kta, K] = useState(false);
  const subjects = cardSubjects(records, "member"),
    filtered = filterSubjects(subjects, q, unit, field);
  const ids = filtered.map((r) => r.id),
    chosen = selected.filter((id) => ids.includes(id)),
    latest = (id: string, t: string) =>
      snapshot?.events.find((e) => e.member_id === id && e.card_type === t);
  async function load() {
    try {
      S(
        demo
          ? { events: [], photoIds: [] }
          : await rpc<CardSnapshot>("bms_card_register_v226"),
      );
    } catch (e) {
      E(err(e));
      S(null);
    }
  }
  useEffect(() => {
    void load();
  }, []);
  async function log() {
    if (demo) {
      E("Mode demo: register tidak tersimpan.");
      return;
    }
    B(true);
    E("");
    M("");
    try {
      const n = await rpc<number>("bms_card_log_v226", {
        p_ids: chosen,
        p_type: type,
        p_action: action,
        p_note: note,
      });
      M(n + " anggota: " + type + " · " + action + " berhasil dicatat.");
      C([]);
      N("");
      await load();
    } catch (e) {
      E(err(e));
    } finally {
      B(false);
    }
  }
  return (
    <>
      <div className="desk-welcome">
        <div>
          <span className="kicker">Sekretariat</span>
          <h1>Register & cetak identitas</h1>
          <p>
            Pemilihan anggota aktif berdasarkan nomor KTA, unit, bidang dan
            status fisik kartu.
          </p>
        </div>
      </div>
      <section className="panel">
        <h2>Cetak kartu kolektif</h2>
        <p>
          Siapkan foto di Keanggotaan/Kepengurusan. Cetak tidak otomatis
          menyatakan kartu diserahkan. Catat tahap nyata di register.
        </p>
        <div className="guide-actions">
          <button className="btn primary" onClick={() => K(true)}>
            Cetak KTA kolektif
          </button>
          <button className="btn primary" onClick={() => D("member")}>
            Cetak ID card Bala
          </button>
          <button className="btn secondary" onClick={() => D("board")}>
            Cetak ID card pengurus
          </button>
          {link(go, "member", "Kelola data/foto anggota")}
          {link(go, "board", "Kelola pengurus")}
        </div>
      </section>
      <section className="panel">
        <h2>Register penerbitan fisik</h2>
        <p>
          Perubahan dicatat dengan waktu dan akun petugas. Untuk cetak ulang
          masukkan alasan, lalu catat Dicetak setelah hasil fisik tersedia.
        </p>
        <div className="filters">
          <label>
            Cari nama / nomor / jabatan
            <input value={q} onChange={(e) => Q(e.target.value)} />
          </label>
          <label>
            Unit
            <select value={unit} onChange={(e) => U(e.target.value)}>
              <option value="">Semua</option>
              {[...new Set(subjects.map((s) => s.unit))].map((u) => (
                <option key={u}>{u}</option>
              ))}
            </select>
          </label>
          <label>
            Bidang
            <select value={field} onChange={(e) => F(e.target.value)}>
              <option value="">Semua</option>
              {[
                ...new Set(
                  subjects.map((s) => s.office?.bidang).filter(Boolean),
                ),
              ].map((v) => (
                <option key={v} value={v}>
                  {
                    cardOfficeLabel(
                      subjects.find((s) => s.office?.bidang === v)!,
                    ).bidang
                  }
                </option>
              ))}
            </select>
          </label>
        </div>
        <div className="guide-actions">
          <button className="btn secondary" onClick={() => C(ids)}>
            Pilih semua hasil filter
          </button>
          <button className="btn secondary" onClick={() => C([])}>
            Kosongkan
          </button>
          <button className="btn secondary" onClick={load}>
            Muat ulang register
          </button>
          <strong>{chosen.length} dipilih</strong>
        </div>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Pilih</th>
                <th>Bala / nomor</th>
                <th>Foto</th>
                <th>KTA</th>
                <th>ID card</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((s) => (
                <tr key={s.id}>
                  <td>
                    <input
                      type="checkbox"
                      aria-label={"Pilih " + s.member.title}
                      checked={chosen.includes(s.id)}
                      onChange={(e) =>
                        C((prev) =>
                          e.target.checked
                            ? [...prev, s.id]
                            : prev.filter((id) => id !== s.id),
                        )
                      }
                    />
                  </td>
                  <td>
                    {s.member.title}
                    <br />
                    <small>
                      {s.member.member_number} · {s.unit}
                    </small>
                  </td>
                  <td>
                    {snapshot
                      ? snapshot.photoIds.includes(s.id)
                        ? "Tersedia"
                        : "Belum ada"
                      : "—"}
                  </td>
                  <td>{latest(s.id, "KTA")?.action || "Belum dicatat"}</td>
                  <td>{latest(s.id, "ID")?.action || "Belum dicatat"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void log();
          }}
        >
          <div className="filters">
            <label>
              Jenis kartu
              <select value={type} onChange={(e) => T(e.target.value)}>
                <option>KTA</option>
                <option>ID</option>
              </select>
            </label>
            <label>
              Tahap
              <select value={action} onChange={(e) => A(e.target.value)}>
                {["Siap cetak", "Dicetak", "Diserahkan", "Cetak ulang"].map(
                  (s) => (
                    <option key={s}>{s}</option>
                  ),
                )}
              </select>
            </label>
            <label>
              Catatan / alasan
              <input
                value={note}
                required={action === "Cetak ulang"}
                maxLength={1000}
                onChange={(e) => N(e.target.value)}
              />
            </label>
          </div>
          <button
            className="btn primary"
            disabled={busy || !chosen.length || !snapshot}
          >
            {busy ? "Menyimpan…" : "Catat tahap " + chosen.length + " anggota"}
          </button>
        </form>
        {message && (
          <p className="notice" role="status">
            {message}
          </p>
        )}
        {error && (
          <p className="error" role="alert">
            {error}
          </p>
        )}
        <details>
          <summary>Riwayat register ({snapshot?.events.length || 0})</summary>
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Waktu</th>
                  <th>Anggota</th>
                  <th>Jenis / tahap</th>
                  <th>Catatan</th>
                </tr>
              </thead>
              <tbody>
                {snapshot?.events.map((e) => (
                  <tr key={e.id}>
                    <td>
                      {new Date(e.created_at).toLocaleString("id-ID", {
                        timeZone: "Asia/Pontianak",
                      })}
                    </td>
                    <td>
                      {records.find((r) => r.id === e.member_id)?.title ||
                        "Anggota tidak tersedia"}
                    </td>
                    <td>
                      {e.card_type} · {e.action}
                    </td>
                    <td>{e.note || "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </details>
      </section>
      {bulk && (
        <BulkIdentityModal
          records={records}
          profile={profile}
          kind={bulk}
          onClose={() => D(null)}
        />
      )}
      {kta && (
        <BulkKtaModal
          records={records}
          profile={profile}
          onClose={() => K(false)}
        />
      )}
    </>
  );
}
export function BulkKtaModal({
  records,
  profile,
  onClose,
}: {
  records: Entry[];
  profile: Profile;
  onClose: () => void;
}) {
  const [q, Q] = useState(""),
    [unit, U] = useState(""),
    [selected, S] = useState<string[]>([]),
    [cards, C] = useState<{ id: string; qr: string; signature: string }[]>([]),
    [busy, B] = useState(false),
    [error, E] = useState("");
  const subjects = cardSubjects(records, "member"),
    rows = filterSubjects(subjects, q, unit, ""),
    chosen = subjects.filter((s) => selected.includes(s.id));
  const signature = (s: (typeof subjects)[number]) =>
    JSON.stringify([
      s.member.title,
      s.member.member_number,
      s.member.verification_token,
      s.member.data.unitId,
      s.unit,
    ]);
  const valid =
    cards.length > 0 &&
    cards.length === chosen.length &&
    cards.every((c) =>
      chosen.some((s) => s.id === c.id && signature(s) === c.signature),
    );
  async function prepare() {
    B(true);
    E("");
    C([]);
    try {
      if (chosen.length > 500) throw Error("Maksimal 500 kartu per batch.");
      C(
        await Promise.all(
          chosen.map(async (s) => ({
            id: s.id,
            signature: signature(s),
            qr: await QRCode.toDataURL(
              location.href.split("#")[0] +
                "#verify/" +
                s.member.verification_token,
              { width: 240, margin: 2, errorCorrectionLevel: "M" },
            ),
          })),
        ),
      );
    } catch (e) {
      E(err(e));
    } finally {
      B(false);
    }
  }
  return (
    <div className="modal-backdrop print-modal bulk-kta-modal">
      <div className="modal print-container">
        <header className="no-print">
          <h2>Cetak KTA kolektif</h2>
          <button className="btn secondary" onClick={onClose}>
            Tutup
          </button>
        </header>
        <div className="modal-fields">
          <div className="no-print">
            <p>
              Pilih anggota, klik Siapkan, lalu Cetak/PDF. Lakukan uji QR dan
              catat hasil fisik di register.
            </p>
            <div className="filters">
              <label>
                Cari
                <input value={q} onChange={(e) => Q(e.target.value)} />
              </label>
              <label>
                Unit
                <select value={unit} onChange={(e) => U(e.target.value)}>
                  <option value="">Semua</option>
                  {[...new Set(subjects.map((s) => s.unit))].map((u) => (
                    <option key={u}>{u}</option>
                  ))}
                </select>
              </label>
            </div>
            <div className="guide-actions">
              <button
                className="btn secondary"
                onClick={() => S(rows.map((s) => s.id))}
              >
                Pilih hasil filter
              </button>
              <button className="btn secondary" onClick={() => S([])}>
                Kosongkan
              </button>
            </div>
            <div className="bulk-id-list">
              {rows.map((s) => (
                <label key={s.id}>
                  <input
                    type="checkbox"
                    checked={selected.includes(s.id)}
                    onChange={(e) =>
                      S((old) =>
                        e.target.checked
                          ? [...old, s.id]
                          : old.filter((id) => id !== s.id),
                      )
                    }
                  />
                  {s.member.member_number} · {s.member.title}
                </label>
              ))}
            </div>
            <p>{chosen.length} dipilih</p>
            <button
              className="btn primary"
              disabled={busy || !chosen.length}
              onClick={prepare}
            >
              {busy ? "Menyiapkan QR…" : "Siapkan kartu"}
            </button>
            {error && <div className="error">{error}</div>}
            {cards.length > 0 && !valid && (
              <p className="error">
                Pilihan/data berubah. Siapkan kembali sebelum mencetak.
              </p>
            )}
          </div>
          {valid && (
            <div className="print-sheet bulk-kta-sheet">
              {pagesOfCards(cards, 8).map((page, i) => (
                <div className="bulk-kta-page" key={i}>
                  {page.map((c) => {
                    const s = chosen.find((s) => s.id === c.id)!;
                    return (
                      <div className="kta" key={c.id}>
                        <div className="kta-top">
                          {safeUrl(profile.logo) ? (
                            <img src={safeUrl(profile.logo)} alt="Logo BMS" />
                          ) : (
                            <div className="kta-mark">BMS</div>
                          )}
                          <div>
                            <strong>BALA MELAYU SENGANAN</strong>
                            <span>
                              KARTU TANDA ANGGOTA {demo ? "· DEMO" : ""}
                            </span>
                            <span className="kta-motto">
                              Satu Tanah • Satu Darah • Satu Hati
                            </span>
                          </div>
                        </div>
                        <div className="kta-body">
                          <div>
                            <div className="id-label">NAMA ANGGOTA</div>
                            <h2>{s.member.title}</h2>
                            <div className="id-label">NOMOR ANGGOTA</div>
                            <strong>{s.member.member_number}</strong>
                            <div className="id-label">UNIT ORGANISASI</div>
                            <div>
                              {records.find(
                                (r) => r.id === s.member.data.unitId,
                              )?.title || "Belum ditentukan"}
                            </div>
                          </div>
                          <img
                            className="qr"
                            src={c.qr}
                            alt="QR verifikasi KTA"
                          />
                        </div>
                        <div className="kta-foot">
                          Status aktif · Pindai QR untuk memeriksa keabsahan
                        </div>
                      </div>
                    );
                  })}
                </div>
              ))}
            </div>
          )}
        </div>
        <footer className="no-print">
          <button className="btn secondary" onClick={onClose}>
            Tutup
          </button>
          <button
            className="btn primary"
            disabled={!valid || busy}
            onClick={() => window.print()}
          >
            Cetak / PDF
          </button>
        </footer>
      </div>
    </div>
  );
}

type ApprovalEvidence = {
  id: string;
  source_title: string;
  step: string;
  authority_name: string;
  reference: string;
  decision_date: string;
};
export function ExecutiveDesk({
  role,
  records,
  refresh,
  go,
}: {
  role: Role;
  records: Entry[];
  refresh: () => Promise<unknown>;
  go: Go;
}) {
  const [selected, S] = useState<Entry | null>(null),
    [step, T] = useState<"approve" | "review">("approve"),
    [busy, B] = useState(false),
    [message, M] = useState(""),
    [error, E] = useState(""),
    [history, H] = useState<ApprovalEvidence[]>([]);
  const pending = records.filter(
    (e) =>
      (["finance", "cooperation"].includes(e.kind) &&
        e.status === "Menunggu persetujuan") ||
      (e.kind === "annual_report" && ["Draf", "Diperiksa"].includes(e.status)),
  );
  const load = async () => {
    if (!demo)
      try {
        H(await rpc("bms_approval_history_v226"));
      } catch (e) {
        E(err(e));
      }
  };
  useEffect(() => {
    void load();
  }, []);
  async function act(e: Entry, a: "approve" | "return") {
    if (
      !confirm(
        a === "approve"
          ? "Setujui keputusan ini setelah memeriksa bukti?"
          : "Kembalikan data ke Draf?",
      )
    )
      return;
    B(true);
    E("");
    M("");
    try {
      await approveRecord(e, a);
      await refresh();
      M("Keputusan berhasil dicatat.");
    } catch (e) {
      E(err(e));
    } finally {
      B(false);
    }
  }
  return (
    <>
      <div className="desk-welcome">
        <div>
          <span className="kicker">Pimpinan</span>
          <h1>Antrean keputusan & persetujuan</h1>
          <p>
            Ketua memutuskan; Admin dapat mencatat keputusan sah berdasarkan
            bukti tertulis. Status Disetujui belum berarti transaksi dibayar.
          </p>
        </div>
      </div>
      <section className="panel">
        <div className="guide-actions">
          {link(go, "finance", "Buka transaksi / bukti")}
          {link(go, "cooperation", "Buka kerja sama")}
          {link(go, "annual_report", "Buka laporan")}
          {link(go, "cash", "Pantau kas & bank")}
        </div>
        {message && (
          <p className="notice" role="status">
            {message}
          </p>
        )}
        {error && (
          <p className="error" role="alert">
            {error}
          </p>
        )}
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Data</th>
                <th>Status</th>
                <th>Ringkasan/bukti</th>
                <th>Tindakan</th>
              </tr>
            </thead>
            <tbody>
              {pending.map((e) => {
                const reviewFirst =
                  e.kind === "annual_report" &&
                  e.data.category === "Tahunan" &&
                  e.status === "Draf";
                return (
                  <tr key={e.id}>
                    <td>
                      {e.title}
                      <br />
                      <small>
                        {e.kind === "finance"
                          ? "Keuangan"
                          : e.kind === "cooperation"
                            ? "Kerja sama"
                            : "Laporan / LPJ"}
                      </small>
                    </td>
                    <td>{e.status}</td>
                    <td>
                      {e.kind === "finance" ? (
                        rupiah(Number(e.data.amount)) +
                        " · " +
                        (e.data.account || "—")
                      ) : (
                        <span>
                          {e.data.category ||
                            e.data.commitment ||
                            "Periksa dokumen utama"}
                        </span>
                      )}
                      <br />
                      {e.data.reference ||
                        e.data.description?.slice(0, 120) ||
                        "—"}
                    </td>
                    <td>
                      <div className="guide-actions">
                        {role === "ketua" ? (
                          <>
                            <button
                              className="btn primary"
                              disabled={busy || reviewFirst}
                              onClick={() => act(e, "approve")}
                            >
                              Setujui
                            </button>
                            {e.kind !== "annual_report" && (
                              <button
                                className="btn secondary"
                                disabled={busy}
                                onClick={() => act(e, "return")}
                              >
                                Kembalikan
                              </button>
                            )}
                          </>
                        ) : (
                          <>
                            <button
                              className="btn secondary"
                              disabled={busy || reviewFirst}
                              onClick={() => {
                                S(e);
                                T("approve");
                              }}
                            >
                              Catat persetujuan Ketua
                            </button>
                            {e.kind === "annual_report" &&
                              e.status === "Draf" && (
                                <button
                                  className="btn secondary"
                                  disabled={busy}
                                  onClick={() => {
                                    S(e);
                                    T("review");
                                  }}
                                >
                                  Catat pemeriksaan Dewan Pakar
                                </button>
                              )}
                          </>
                        )}
                        {reviewFirst && (
                          <small>Wajib diperiksa Dewan Pakar</small>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        {!pending.length && <p>Belum ada antrean.</p>}
      </section>
      {selected && (
        <div className="modal-backdrop">
          <form
            className="modal"
            onSubmit={async (e) => {
              e.preventDefault();
              const f = new FormData(e.currentTarget);
              B(true);
              E("");
              M("");
              try {
                if (demo)
                  throw Error("Mode demo tidak menyimpan keputusan eksternal.");
                await rpc("bms_record_approval_v226", {
                  p_id: selected.id,
                  p_step: step,
                  p_name: f.get("name"),
                  p_ref: f.get("reference"),
                  p_date: f.get("date"),
                });
                S(null);
                await refresh();
                await load();
                M("Keputusan eksternal berhasil dicatat sebagai Admin Utama.");
              } catch (e) {
                E(err(e));
              } finally {
                B(false);
              }
            }}
          >
            <header>
              <h2>Catat keputusan eksternal</h2>
              <button
                type="button"
                className="btn secondary"
                onClick={() => S(null)}
              >
                Tutup
              </button>
            </header>
            <div className="modal-fields">
              <p>
                {selected.title} ·{" "}
                {step === "review" ? "Dewan Pakar" : "Ketua Umum"}
              </p>
              <label>
                Nama pejabat berwenang
                <input name="name" maxLength={150} required />
              </label>
              <label>
                Nomor / referensi bukti persetujuan
                <input name="reference" maxLength={300} required />
              </label>
              <label>
                Tanggal keputusan
                <input
                  type="date"
                  name="date"
                  defaultValue={localDate()}
                  max={localDate()}
                  required
                />
              </label>
              <label className="check">
                <input type="checkbox" required />
                Saya telah memeriksa bukti keputusan/pemeriksaan yang sah, bukan
                memberikan keputusan atas nama pejabat.
              </label>
              {error && <p className="error">{error}</p>}
            </div>
            <footer>
              <button className="btn primary" disabled={busy}>
                {busy ? "Menyimpan…" : "Simpan keputusan tercatat"}
              </button>
            </footer>
          </form>
        </div>
      )}
      <section className="panel">
        <h2>Riwayat keputusan eksternal</h2>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Data</th>
                <th>Pejabat</th>
                <th>Referensi</th>
                <th>Tanggal</th>
              </tr>
            </thead>
            <tbody>
              {history.map((r) => (
                <tr key={r.id}>
                  <td>{r.source_title}</td>
                  <td>
                    {r.authority_name} ·{" "}
                    {r.step === "review" ? "Pemeriksaan" : "Persetujuan"}
                  </td>
                  <td>{r.reference}</td>
                  <td>{r.decision_date}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {!history.length && (
          <p>
            Belum ada keputusan eksternal. Keputusan langsung melalui Ketua
            tercatat di Riwayat aktivitas.
          </p>
        )}
      </section>
    </>
  );
}
