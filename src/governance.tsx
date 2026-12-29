import { releaseVersion } from "./release";
import React, { useEffect, useState } from "react";
import { CheckCircle2, FileText, Upload, ShieldCheck } from "lucide-react";
import {
  bidang,
  bidangName,
  roleLabels,
  quorum,
  localDate,
  workdayDeadline,
} from "./adart";
import {
  Entry,
  Profile,
  Role,
  entry,
  rupiah,
  readableDate,
  modules,
} from "./model";
import {
  assignRole,
  approveRecord,
  importBoard,
  listAssignments,
  UserAssignment,
  demo,
  saveRecord,
} from "./api";
export function GovernanceSummary({
  records,
  go,
  role,
}: {
  records: Entry[];
  go: (s: string) => void;
  role: Role;
}) {
  const year = localDate().slice(0, 4),
    month = Number(localDate().slice(5, 7)),
    quarter = Math.ceil(month / 3);
  const meetings = records.filter(
    (e) =>
      e.kind === "meeting" &&
      e.status === "Selesai" &&
      (e.data.date || "").startsWith(year),
  );
  const pending = records.filter(
    (e) =>
      e.status === "Menunggu persetujuan" ||
      (e.kind === "annual_report" && e.status === "Draf"),
  );
  const complaints = records.filter(
    (e) => e.kind === "internal_complaint" && e.status !== "Selesai",
  );
  return (
    <section className="panel gov-panel">
      <div className="heading-row">
        <div>
          <h2>Tata kelola AD/ART</h2>
          <p className="muted">
            SI-BMS {releaseVersion} · ringkasan sesuai hak akses Anda.
          </p>
        </div>
        <span className="pill">2026 / AD/ART</span>
      </div>
      <div className="gov-cards">
        {role !== "bala" && (
          <>
            <div>
              <small>Bidang organisasi</small>
              <strong>12</strong>
            </div>
            <div>
              <small>Musyawarah tahunan {year} (terlihat)</small>
              <strong>
                {
                  meetings.filter(
                    (e) => e.data.meetingType === "Musyawarah Tahunan",
                  ).length
                }
              </strong>
            </div>
            <div>
              <small>Rapat pengurus triwulan {quarter} (terlihat)</small>
              <strong>
                {
                  meetings.filter(
                    (e) =>
                      e.data.meetingType === "Rapat Pengurus" &&
                      Math.ceil(Number(e.data.date.slice(5, 7)) / 3) ===
                        quarter,
                  ).length
                }
              </strong>
            </div>
            <div>
              <small>Antrean persetujuan/pemeriksaan</small>
              <strong>{pending.length}</strong>
            </div>
          </>
        )}
        <div>
          <small>Pengaduan internal yang dapat diakses</small>
          <strong>{complaints.length}</strong>
        </div>
      </div>
      {role === "bala" ? (
        <p>
          Gunakan menu Keanggotaan untuk melihat data pribadi/KTA, Laporan
          berkala untuk ringkasan yang dibagikan, atau Pengaduan internal untuk
          menyampaikan fakta secara rahasia.
        </p>
      ) : (
        <button
          className="btn secondary"
          onClick={() => go("admin/governance")}
        >
          Buka ringkasan AD/ART
        </button>
      )}
    </section>
  );
}
export function GovernanceView({
  records,
  profile,
  role,
  go,
  refresh,
}: {
  records: Entry[];
  profile: Profile;
  role: Role;
  go: (s: string) => void;
  refresh: () => Promise<void>;
}) {
  const [year, Y] = useState(localDate().slice(0, 4));
  const [month, M] = useState("");
  const [err, E] = useState("");
  const [busy, B] = useState(false);
  const [assignments, A] = useState<UserAssignment[]>([]);
  const [uid, U] = useState("");
  const [selectedRole, R] = useState<Role>("koordinator");
  const [code, C] = useState("B01");
  const [member, S] = useState("");
  async function load() {
    try {
      A(await listAssignments());
    } catch (e) {
      E((e as Error).message);
    }
  }
  useEffect(() => {
    if (role === "admin") void load();
  }, [role]);
  const dated = records.filter(
    (e) =>
      e.kind === "finance" &&
      e.status === "Tercatat" &&
      /^\d{4}-\d{2}-\d{2}$/.test(e.data.date || ""),
  );
  const start = year + (month ? "-" + month : "-01") + "-01",
    end = year + (month ? "-" + month + "-31" : "-12-31");
  const signed = (e: Entry) =>
    Number(e.data.amount || 0) * (e.data.direction === "Penerimaan" ? 1 : -1);
  const opening = dated
      .filter((x) => x.data.date < start)
      .reduce((a, x) => a + signed(x), 0),
    period = dated.filter((x) => x.data.date >= start && x.data.date <= end);
  const income = period
      .filter((e) => e.data.direction === "Penerimaan")
      .reduce((a, x) => a + Number(x.data.amount), 0),
    expense = period
      .filter((e) => e.data.direction === "Pengeluaran")
      .reduce((a, x) => a + Number(x.data.amount), 0);
  return (
    <>
      <div className="heading-row">
        <div>
          <h1>Pusat tata kelola AD/ART</h1>
          <p>Master bidang, program, laporan dan organisasi.</p>
        </div>
        <button className="btn secondary" onClick={() => window.print()}>
          Cetak ringkasan
        </button>
      </div>
      <GovernanceSummary records={records} go={go} role={role} />
      <section className="panel">
        <h2>Master 12 bidang</h2>
        <p className="muted">
          Kode tetap; penamaan merujuk Pasal 19 dan susunan pengurus. Unit
          organisasi tetap terpisah sebagai wilayah/cabang. Angka hanya rekaman
          yang dapat diakses.
        </p>
        <div className="table-scroll">
          <table>
            <thead>
              <tr>
                <th>Kode dan bidang</th>
                <th>Pengurus</th>
                <th>Program</th>
                <th>Kegiatan</th>
                <th>Anggaran program</th>
                <th>Belanja tercatat</th>
              </tr>
            </thead>
            <tbody>
              {bidang.map(([c, n]) => {
                const rows = records.filter((e) => e.data.bidang === c),
                  programs = rows.filter(
                    (e) => e.kind === "program" && e.data.year === year,
                  ),
                  activity = rows.filter(
                    (e) =>
                      e.kind === "activity" &&
                      (e.data.date || "").startsWith(year),
                  );
                return (
                  <tr key={c}>
                    <td>
                      <strong>{c}</strong> · {n}
                    </td>
                    <td>
                      {
                        rows.filter(
                          (e) => e.kind === "board" && e.status === "Aktif",
                        ).length
                      }
                    </td>
                    <td>{programs.length}</td>
                    <td>{activity.length}</td>
                    <td>
                      {rupiah(
                        programs.reduce(
                          (a, e) => a + Number(e.data.budget || 0),
                          0,
                        ),
                      )}
                    </td>
                    <td>
                      {rupiah(
                        period
                          .filter(
                            (e) =>
                              e.data.bidang === c &&
                              e.data.direction === "Pengeluaran",
                          )
                          .reduce((a, e) => a + Number(e.data.amount), 0),
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
      {[
        "admin",
        "bendahara",
        "ketua",
        "wakil",
        "pakar",
        "pembina",
        "kehormatan",
      ].includes(role) && (
        <section className="panel">
          <div className="heading-row">
            <h2>Ringkasan transaksi (di luar saldo awal dan transfer)</h2>
            {["admin", "bendahara"].includes(role) && (
              <button
                className="btn secondary"
                disabled={busy || !/^\d{4}$/.test(year)}
                onClick={async () => {
                  if (
                    !confirm(
                      "Buat draf laporan dari transaksi tercatat pada periode terpilih? Draf belum disetujui dan tidak dibagikan.",
                    )
                  )
                    return;
                  B(true);
                  E("");
                  try {
                    const draft = [
                      "Periode: " + year + (month ? "-" + month : ""),
                      "Akumulasi transaksi sebelumnya: " + rupiah(opening),
                      "Penerimaan: " + rupiah(income),
                      "Pengeluaran: " + rupiah(expense),
                      "Akumulasi selisih transaksi: " +
                        rupiah(opening + income - expense),
                      "Jumlah transaksi: " + period.length,
                      "Iuran sukarela: " +
                        rupiah(
                          period
                            .filter(
                              (e) =>
                                e.data.source === "Iuran sukarela" &&
                                e.data.direction === "Penerimaan",
                            )
                            .reduce((a, e) => a + Number(e.data.amount), 0),
                        ),
                      "Rekonsiliasi, bukti dan evaluasi wajib dilengkapi sebelum pemeriksaan/persetujuan.",
                    ].join("\n");
                    await saveRecord(
                      entry(
                        "annual_report",
                        "Draf laporan " + year + (month ? "-" + month : ""),
                        "Draf",
                        {
                          category: month ? "Bulanan" : "Tahunan",
                          year,
                          period: month,
                          description: draft,
                          publicToMembers: "Tidak",
                        },
                      ),
                    );
                    await refresh();
                    go("admin/annual_report");
                  } catch (e) {
                    E((e as Error).message);
                  } finally {
                    B(false);
                  }
                }}
              >
                <FileText size={16} /> Buat draf laporan
              </button>
            )}
          </div>
          {err && <div className="error">{err}</div>}
          <div className="filters">
            <label>
              Tahun
              <input
                type="number"
                min="2000"
                max="2100"
                value={year}
                onChange={(e) => Y(e.target.value)}
              />
            </label>
            <label>
              Bulan
              <select value={month} onChange={(e) => M(e.target.value)}>
                <option value="">Tahunan</option>
                {Array.from({ length: 12 }, (_, i) =>
                  String(i + 1).padStart(2, "0"),
                ).map((n) => (
                  <option key={n}>{n}</option>
                ))}
              </select>
            </label>
          </div>
          <div className="gov-cards">
            {[
              ["Akumulasi transaksi sebelumnya", opening],
              ["Penerimaan", income],
              ["Pengeluaran", expense],
              ["Akumulasi selisih transaksi", opening + income - expense],
            ].map(([l, n]) => (
              <div key={l}>
                <small>{l}</small>
                <strong>{rupiah(Number(n))}</strong>
              </div>
            ))}
          </div>
          <p className="muted">
            Hanya transaksi berstatus Tercatat dan bertanggal. Ringkasan transaksi bukan saldo awal resmi atau saldo rekening. Untuk saldo sebenarnya gunakan menu Buku kas & bank, tetapkan saldo awal dan lakukan rekonsiliasi.{" "}
            {
              records.filter(
                (e) =>
                  e.kind === "finance" &&
                  e.status === "Tercatat" &&
                  !e.data.date,
              ).length
            }{" "}
            transaksi tanpa tanggal tidak dihitung.
          </p>
          <div className="table-scroll">
            <table>
              <thead>
                <tr>
                  <th>Tanggal</th>
                  <th>Transaksi / bukti</th>
                  <th>Kas</th>
                  <th>Bidang</th>
                  <th>Masuk</th>
                  <th>Keluar</th>
                </tr>
              </thead>
              <tbody>
                {period
                  .sort((a, b) => a.data.date.localeCompare(b.data.date))
                  .map((e) => (
                    <tr key={e.id}>
                      <td>{e.data.date}</td>
                      <td>
                        {e.title}
                        <small>{e.data.reference}</small>
                      </td>
                      <td>{e.data.account || "Belum ditentukan"}</td>
                      <td>{bidangName(e.data.bidang)}</td>
                      <td>
                        {e.data.direction === "Penerimaan"
                          ? rupiah(Number(e.data.amount))
                          : "—"}
                      </td>
                      <td>
                        {e.data.direction === "Pengeluaran"
                          ? rupiah(Number(e.data.amount))
                          : "—"}
                      </td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
          <p>
            Iuran sukarela tercatat:{" "}
            {rupiah(
              period
                .filter(
                  (e) =>
                    e.data.source === "Iuran sukarela" &&
                    e.data.direction === "Penerimaan",
                )
                .reduce((a, e) => a + Number(e.data.amount), 0),
            )}
            . Tidak ada tunggakan otomatis.
          </p>
        </section>
      )}
      {role === "admin" && (
        <>
          <section className="panel">
            <h2>Hak akses akun</h2>
            <p>
              Buat akun di Supabase Authentication → Users dahulu. Salin UUID
              akun, pilih peran, dan kaitkan ke bidang atau Bala aktif. Jangan
              masukkan kata sandi ke sistem ini.
            </p>
            <form
              className="gov-form"
              onSubmit={async (e) => {
                e.preventDefault();
                E("");
                B(true);
                try {
                  await assignRole({
                    user_id: uid.trim(),
                    role: selectedRole,
                    bidang_code: selectedRole === "koordinator" ? code : null,
                    member_id: selectedRole === "bala" ? member : null,
                  });
                  await load();
                  U("");
                } catch (e) {
                  E((e as Error).message);
                } finally {
                  B(false);
                }
              }}
            >
              <label>
                UUID akun Auth
                <input
                  required
                  value={uid}
                  onChange={(e) => U(e.target.value)}
                  placeholder="UUID dari Supabase"
                />
              </label>
              <label>
                Peran
                <select
                  value={selectedRole}
                  onChange={(e) => R(e.target.value as Role)}
                >
                  {Object.entries(roleLabels).map(([k, v]) => (
                    <option key={k} value={k}>
                      {v}
                    </option>
                  ))}
                </select>
              </label>
              {selectedRole === "koordinator" && (
                <label>
                  Bidang
                  <select value={code} onChange={(e) => C(e.target.value)}>
                    {bidang.map(([k, n]) => (
                      <option key={k} value={k}>
                        {k} · {n}
                      </option>
                    ))}
                  </select>
                </label>
              )}
              {selectedRole === "bala" && (
                <label>
                  Bala aktif
                  <select
                    required
                    value={member}
                    onChange={(e) => S(e.target.value)}
                  >
                    <option value="">Pilih anggota</option>
                    {records
                      .filter(
                        (e) => e.kind === "member" && e.status === "Aktif",
                      )
                      .map((e) => (
                        <option key={e.id} value={e.id}>
                          {e.title} · {e.member_number}
                        </option>
                      ))}
                  </select>
                </label>
              )}
              <button className="btn primary" disabled={busy}>
                Simpan hak akses
              </button>
            </form>
            {err && <p className="error">{err}</p>}
            <div className="table-scroll">
              <table>
                <thead>
                  <tr>
                    <th>UUID</th>
                    <th>Peran</th>
                    <th>Bidang / Bala</th>
                    <th>Aksi</th>
                  </tr>
                </thead>
                <tbody>
                  {assignments.map((a) => (
                    <tr key={a.user_id}>
                      <td>{a.user_id}</td>
                      <td>{roleLabels[a.role]}</td>
                      <td>
                        {a.bidang_code ||
                          records.find((x) => x.id === a.member_id)?.title ||
                          "—"}
                      </td>
                      <td>
                        <button
                          className="text-btn"
                          onClick={() => {
                            U(a.user_id);
                            R(a.role);
                            C(a.bidang_code || "B01");
                            S(a.member_id || "");
                          }}
                        >
                          Ubah
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
          <BoardImport records={records} refresh={refresh} />
        </>
      )}
      <section className="panel">
        <h2>Pengaturan yang perlu ditetapkan organisasi</h2>
        <ul>
          <li>
            Batas nominal pengeluaran:{" "}
            {role !== "admin"
              ? "Lihat ketetapan organisasi melalui Admin utama."
              : profile.expenseThreshold
                ? rupiah(Number(profile.expenseThreshold))
                : "Belum ditetapkan (persetujuan pengeluaran diblokir)."}
          </li>
          <li>
            Masa bakti empat tahun ditetapkan dari keputusan organisasi; tidak
            menebak periode pertama.
          </li>
          <li>
            Penghitungan kuorum adalah alat bantu, bukan penetapan sahnya
            musyawarah.
          </li>
          <li>
            Batas pengaduan 30 hari kerja dihitung sementara Senin–Jumat;
            penerima harus mengonfirmasi hari libur dan perpanjangan.
          </li>
        </ul>
      </section>
    </>
  );
}
function parseCSV(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [],
    field = "",
    quoted = false;
  text = text.replace(/^\uFEFF/, "");
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (c === '"') {
      if (quoted && text[i + 1] === '"') {
        field += '"';
        i++;
      } else quoted = !quoted;
    } else if (!quoted && c === ",") {
      row.push(field.trim());
      field = "";
    } else if (!quoted && c === "\n") {
      row.push(field.trim());
      if (row.some(Boolean)) rows.push(row);
      row = [];
      field = "";
    } else if (c !== "\r") field += c;
  }
  if (quoted) throw Error("CSV tidak valid: kutip tidak ditutup.");
  row.push(field.trim());
  if (row.some(Boolean)) rows.push(row);
  return rows;
}
function BoardImport({
  records,
  refresh,
}: {
  records: Entry[];
  refresh: () => Promise<void>;
}) {
  const [rows, R] = useState<Entry[]>([]),
    [err, E] = useState(""),
    [busy, B] = useState(false),
    [message, M] = useState("");
  const match = (e: Entry) =>
    records.some(
      (x) =>
        x.kind === "board" &&
        x.title.trim().toLowerCase() === e.title.trim().toLowerCase() &&
        x.data.position === e.data.position &&
        x.data.bidang === e.data.bidang,
    );
  return (
    <section className="panel">
      <h2>Impor susunan pengurus</h2>
      <p>
        Gunakan CSV UTF-8 (dapat disimpan dari Excel) dengan kolom
        nama,jabatan,bidang. Bidang dikosongkan untuk Dewan/pengurus harian.
        Impor membuat data Nonaktif dan tidak dipublikasikan; verifikasi nama,
        masa bakti, penetapan, dan kemungkinan duplikasi.
      </p>
      <label>
        CSV kepengurusan
        <input
          type="file"
          accept=".csv,text/csv"
          onChange={async (e) => {
            R([]);
            E("");
            M("");
            try {
              const file = e.target.files?.[0];
              if (!file) return;
              if (file.size > 200000) throw Error("Maksimal 200 KB.");
              const csv = parseCSV(await file.text());
              if (
                csv.shift()?.join(",").toLowerCase() !== "nama,jabatan,bidang"
              )
                throw Error("Kolom wajib: nama,jabatan,bidang");
              if (csv.length > 500) throw Error("Maksimal 500 baris.");
              const unique = new Set<string>();
              const out = csv.map(([n, p, b = ""]) => {
                if (
                  !n ||
                  !p ||
                  n.length > 160 ||
                  (b && !bidang.some((x) => x[0] === b))
                )
                  throw Error("Nama/jabatan/kode bidang tidak valid.");
                const key = (n + "|" + p + "|" + b).toLowerCase();
                if (unique.has(key)) throw Error("Duplikat di CSV: " + n);
                unique.add(key);
                return entry("board", n, "Nonaktif", {
                  position: p,
                  bidang: b,
                  public: "Tidak",
                  description:
                    "Impor susunan kepengurusan; menunggu verifikasi.",
                });
              });
              R(out);
            } catch (e) {
              E((e as Error).message);
            }
          }}
        />
      </label>
      {err && <div className="error">{err}</div>}
      {message && <div className="success">{message}</div>}
      {rows.length > 0 && (
        <>
          <p>
            {rows.length} baris · {rows.filter(match).length} cocok dengan data
            yang sudah ada (dilewati).
          </p>
          <div className="table-scroll gov-import">
            <table>
              <thead>
                <tr>
                  <th>Nama</th>
                  <th>Jabatan</th>
                  <th>Bidang</th>
                  <th>Status impor</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((e) => (
                  <tr key={e.id}>
                    <td>{e.title}</td>
                    <td>{e.data.position}</td>
                    <td>{e.data.bidang || "—"}</td>
                    <td>{match(e) ? "Lewati" : "Nonaktif"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <button
            className="btn primary"
            disabled={busy || rows.every(match)}
            onClick={async () => {
              B(true);
              E("");
              try {
                const fresh = rows.filter((e) => !match(e));
                await importBoard(fresh);
                await refresh();
                R([]);
                M(
                  fresh.length +
                    " pengurus berhasil diimpor. Verifikasi di menu Kepengurusan.",
                );
              } catch (e) {
                E((e as Error).message);
              } finally {
                B(false);
              }
            }}
          >
            <Upload size={16} /> Impor data terpilih
          </button>
        </>
      )}
    </section>
  );
}
export function MeetingCheck({ e }: { e: Entry }) {
  const q = quorum(
    e.data.meetingType || "",
    Number(e.data.eligibleCount || 0),
    Number(e.data.presentCount || 0),
    Number(e.data.yesVotes || 0),
    Number(e.data.validVotes || 0),
  );
  if (!e.data.meetingType) return null;
  return (
    <div className="notice">
      <strong>Indikator kuorum Pasal 23–27, 40–41</strong>
      <p>
        {!q.valid
          ? "Isi jumlah pemilik hak suara dan kehadiran yang valid."
          : q.required === null
            ? "AD/ART tidak memberikan kuorum numerik khusus untuk forum ini."
            : (q.met
                ? "Ambang jumlah hadir terpenuhi."
                : "Ambang jumlah hadir belum terpenuhi.") +
              " Minimal " +
              q.required +
              " peserta berhak suara."}{" "}
        {q.valid && e.data.method === "Pemungutan suara"
          ? q.vote
            ? "Ambang suara setuju terpenuhi."
            : "Ambang suara setuju belum terpenuhi."
          : ""}
      </p>
      <small>
        Gunakan daftar hadir dan berita acara sah. Perubahan AD/ART memerlukan
        pemberitahuan ≥7 hari; penundaan dan pengecualian harus diperiksa.
        Sistem tidak menetapkan keputusan sah secara otomatis.
      </small>
    </div>
  );
}
export function ApprovalActions({
  e,
  role,
  refresh,
  notify,
}: {
  e: Entry;
  role: Role;
  refresh: () => Promise<void>;
  notify: (s: string) => void;
}) {
  const [busy, B] = useState(false);
  const action =
    role === "ketua" &&
    ((["finance", "cooperation"].includes(e.kind) &&
      e.status === "Menunggu persetujuan") ||
      (e.kind === "annual_report" && ["Draf", "Diperiksa"].includes(e.status)))
      ? "approve"
      : role === "pakar" && e.kind === "annual_report" && e.status === "Draf"
        ? "review"
        : null;
  if (!action) return null;
  return (
    <>
      <button
        disabled={busy}
        title={action === "review" ? "Tandai diperiksa" : "Setujui"}
        className="btn secondary"
        onClick={async () => {
          if (
            !confirm(
              "Konfirmasi " +
                (action === "review" ? "hasil pemeriksaan" : "persetujuan") +
                " berdasarkan dokumen pendukung?",
            )
          )
            return;
          B(true);
          try {
            await approveRecord(e, action);
            await refresh();
            notify("");
          } catch (e) {
            notify((e as Error).message);
          } finally {
            B(false);
          }
        }}
      >
        <CheckCircle2 size={16} /> {action === "review" ? "Periksa" : "Setujui"}
      </button>
      {action === "approve" && e.kind !== "annual_report" && (
        <button
          disabled={busy}
          className="text-btn"
          onClick={async () => {
            if (!confirm("Kembalikan sebagai draf?")) return;
            B(true);
            try {
              await approveRecord(e, "return");
              await refresh();
              notify("");
            } catch (e) {
              notify((e as Error).message);
            } finally {
              B(false);
            }
          }}
        >
          Kembalikan
        </button>
      )}
    </>
  );
}
export function GovernanceGuide() {
  return (
    <section className="panel">
      <h2>Panduan SI-BMS {releaseVersion} berbasis AD/ART</h2><p>Menu Panduan operasional kerja memuat alur menurut peran. Admin Utama dapat membaca semua panduan, mengelola kartu, buku kas & bank, dan mencatat keputusan eksternal dengan referensi sah. Ketua tetap memiliki wewenang formal; LPJ tahunan diperiksa Dewan Pakar terlebih dahulu.</p>
      <ol>
        <li>
          Konfirmasi profil, nomenklatur, keputusan dan batas nominal
          pengeluaran.
        </li>
        <li>
          Masuk Pusat tata kelola: impor susunan pengurus (nonaktif), lalu
          validasi serta aktifkan sesuai keputusan organisasi. Hubungkan data
          jabatan melalui Akun & layanan Bala.
        </li>
        <li>
          Verifikasi calon Bala sesuai Pasal 13, jenis dan dasar persetujuan.
          KTA hanya untuk status aktif. Nomor anggota tetap saat edit atau
          perubahan status; QR tidak aktif dicabut. KTA memuat semboyan Satu
          Tanah, Satu Darah, Satu Hati. Catat peristiwa di Riwayat kebalaan.
        </li>
        <li>
          PWA memeriksa versi terbaru secara otomatis. Saat sedang mengelola organisasi atau membagikan password, simpan pekerjaan dahulu sebelum memilih Perbarui sekarang. Tidak perlu memasang PWA ulang.
        </li>
        <li>
          Saat ini cukup Admin Utama. Tautkan pengurus dan buat akun Bala aktif
          berdasarkan nomor anggota melalui Akun & layanan Bala, satuan atau
          kolektif melalui akun layanan pribadi. Periksa popup hasil dan antrean pengiriman; password awal seragam pilihan admin atau password unik otomatis dikirim secara privat dan ditandai setelah dikirim. Password seragam bergantung pada integritas anggota; jangan membuka akun orang lain. Akses sosialisasi lama hanya untuk transisi. Bagikan daftar KTA
          secara internal tanpa kata sandi. Aktifkan akun Sekretaris, Bendahara dan Ketua Umum melalui Hak akses akun. Koordinator bidang menyusul.
        </li>
        <li>
          Catat forum, daftar hadir, kuorum, berita acara dan keputusan.
          Relasikan program/kegiatan dan transaksi.
        </li>
        <li>
          Verifikasi duplikasi dengan identitas nyata; arsipkan hanya pengajuan belum bernomor, pertahankan anggota utama. Pemulihan kembali ke antrean verifikasi, bukan otomatis aktif. ID card pengurus memerlukan jabatan aktif yang tertaut ke Bala aktif; QR hanya menguji keanggotaan. Foto hasil crop tersimpan privat per Bala, dipakai untuk profil dan kartu. Admin Utama atau Sekretaris mengoreksi foto atas izin Bala; cetak kolektif dari Keanggotaan/Kepengurusan dengan filter, tinjau hasil serta periksa ukuran fisik. Nama lengkap dan gelar pada ID card otomatis satu baris dengan ukuran huruf menyesuaikan. Kartu Bala mengambil jabatan dan bidang dari pengurus aktif tertaut sesuai masa bakti (tanpa jabatan: Anggota). Pilihan jabatan lain tersedia pada kartu satuan; kolektif menggunakan jabatan unit anggota dahulu, tanggal mulai terbaru. Penautan tidak memberikan peran sistem atau jabatan baru. Diagram dan daftar publik mengurutkan Koordinator di atas Anggota dalam setiap bidang sesuai data aktif, unit dan kode bidang; sesama jabatan diurutkan menurut nomor KTA aktif tertaut tanpa menampilkan nomor. Pengurutan tidak menetapkan kewenangan baru.
        </li>
        <li>
          Pada Partisipasi & layanan Bala, verifikasi iuran sukarela hanya setelah
          bukti nyata sesuai; jangan gandakan transaksi. Bendahara dapat memverifikasi
          iuran; Admin mengelola informasi, konfirmasi kegiatan, kehadiran aktual,
          usulan dan perpustakaan. Usulan tidak menggantikan forum penetapan program;
          catatan kehadiran kegiatan bukan daftar hak suara atau kuorum rapat.
        </li>
        <li>
          Bendahara ajukan pengeluaran untuk disetujui Ketua. Jika melebihi
          batas, kaitkan keputusan Rapat Pengurus. Catat transaksi setelah
          persetujuan; simpan bukti.
        </li>
        <li>
          Dewan Pakar periksa laporan tahunan, Ketua menyetujui ringkasan.
          Bagikan kepada Bala bila disetujui. Pengaduan internal hanya tersedia
          bila ada akun penerima berwenang; jangan dialihkan ke Admin Utama.
        </li>
      </ol>
    </section>
  );
}
export function AttendanceRegister({
  e,
  records,
  disabled,
  change,
}: {
  e: Entry;
  records: Entry[];
  disabled: boolean;
  change: (d: Entry["data"]) => void;
}) {
  const read = (key: string): string[] => {
    try {
      return JSON.parse(e.data[key] || "[]");
    } catch {
      return [];
    }
  };
  const eligible = read("eligibleIds"),
    present = read("presentIds");
  const candidates = records.filter((r) =>
    e.data.meetingType === "Rapat Pengurus"
      ? r.kind === "board" && r.status === "Aktif"
      : r.kind === "member" &&
        r.status === "Aktif" &&
        ["Bala Biasa", "Bala Pendiri"].includes(r.data.memberType),
  );
  if (!candidates.length && !eligible.length) return null;
  function update(eligible: string[], present: string[]) {
    present = present.filter((id) => eligible.includes(id));
    change({
      ...e.data,
      eligibleIds: JSON.stringify(eligible),
      presentIds: JSON.stringify(present),
      eligibleCount: String(eligible.length),
      presentCount: String(present.length),
      attendees: present
        .map((id) => records.find((x) => x.id === id)?.title || id)
        .join("\n"),
    });
  }
  return (
    <details className="notice">
      <summary>
        Register kehadiran digital ({present.length}/{eligible.length} berhak
        suara)
      </summary>
      <p>
        Pilih peserta yang benar-benar memiliki hak suara, lalu centang
        kehadiran. Data Bala Kehormatan tidak masuk calon pemilih. Cocokkan
        dengan daftar resmi, termasuk anggota lama yang belum diklasifikasikan.
        Alternatif: masukkan jumlah dari daftar hadir terpisah.
      </p>
      <div className="gov-import">
        <table>
          <thead>
            <tr>
              <th>Nama</th>
              <th>Hak suara</th>
              <th>Hadir</th>
            </tr>
          </thead>
          <tbody>
            {candidates.map((r) => (
              <tr key={r.id}>
                <td>{r.title}</td>
                <td>
                  <input
                    type="checkbox"
                    disabled={disabled}
                    checked={eligible.includes(r.id)}
                    onChange={(x) =>
                      update(
                        x.target.checked
                          ? [...eligible, r.id]
                          : eligible.filter((id) => id !== r.id),
                        present,
                      )
                    }
                  />
                </td>
                <td>
                  <input
                    type="checkbox"
                    disabled={disabled || !eligible.includes(r.id)}
                    checked={present.includes(r.id)}
                    onChange={(x) =>
                      update(
                        eligible,
                        x.target.checked
                          ? [...present, r.id]
                          : present.filter((id) => id !== r.id),
                      )
                    }
                  />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </details>
  );
}
