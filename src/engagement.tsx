import React, { useEffect, useState, useRef } from "react";
import { demo, supabase } from "./api";
import { rpc } from "./member-api";
import { rupiah, type Role } from "./model";

type Receipt = {
  id: string;
  member_id: string;
  title: string;
  number: string;
  date: string;
  amount: string;
  reference: string;
  method: string;
};
type Due = {
  id: string;
  member_id: string;
  title?: string;
  number?: string;
  amount: number;
  paid_on: string;
  method: string;
  reference: string;
  note: string;
  status: string;
  response: string;
  finance_id?: string;
};
type Notice = {
  id: string;
  title: string;
  body: string;
  status: string;
  read?: boolean;
  read_count?: number;
  created_at: string;
};
type EventRow = {
  id: string;
  title: string;
  date: string;
  location: string;
  open: boolean;
  enabled?: boolean;
  status: string;
  rsvp?: string;
  attendance?: string;
};
type Attendance = {
  activity_id: string;
  member_id: string;
  title: string;
  number: string;
  rsvp?: string;
  attendance?: string;
};
type Proposal = {
  id: string;
  title: string;
  body: string;
  status: string;
  response: string;
  member_title?: string;
  number?: string;
};
type Doc = {
  id: string;
  title: string;
  category: string;
  body: string;
  status: string;
  has_pdf: boolean;
};
type Member = { id: string; title: string; number: string };
type Data = {
  receipts: Receipt[];
  dues: Due[];
  notices: Notice[];
  events: EventRow[];
  attendance: Attendance[];
  proposals: Proposal[];
  library: Doc[];
  members: Member[];
};
const empty: Data = {
  receipts: [],
  dues: [],
  notices: [],
  events: [],
  attendance: [],
  proposals: [],
  library: [],
  members: [],
};
const msg = (e: unknown) => (e instanceof Error ? e.message : String(e));
const categories = [
  "AD/ART",
  "Peraturan organisasi",
  "Pedoman",
  "Dokumen lainnya",
];
const day = () => {
  const p = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Pontianak",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date());
  return ["year", "month", "day"]
    .map((k) => p.find((x) => x.type === k)?.value)
    .join("-");
};
function useEng(admin: boolean, refresh?: () => Promise<unknown>) {
  const [data, D] = useState<Data | null>(null),
    [error, E] = useState(""),
    [success, S] = useState(""),
    [busy, B] = useState(false);
  const live = useRef(true),
    lock = useRef(false),
    seq = useRef(0);
  async function load() {
    const n = ++seq.current;
    E("");
    try {
      const result = await rpc<Partial<Data>>(
        admin ? "bms_eng_admin_v220" : "bms_eng_member_v220",
      );
      if (live.current && n === seq.current) D({ ...empty, ...result });
    } catch (e) {
      if (live.current && n === seq.current)
        E("Tidak dapat memuat layanan 2.2.0. " + msg(e));
    }
  }
  useEffect(() => {
    live.current = true;
    if (!demo) void load();
    return () => {
      live.current = false;
      seq.current++;
    };
  }, [admin]);
  async function run(
    fn: () => Promise<unknown>,
    message: string,
    ledger = false,
  ) {
    if (lock.current) return false;
    lock.current = true;
    B(true);
    E("");
    S("");
    try {
      await fn();
      if (live.current) {
        S(message);
        await load();
        window.dispatchEvent(new Event("bms-engagement-change"));
        if (ledger && refresh)
          try {
            await refresh();
          } catch {
            E(
              "Tindakan tersimpan. Muat ulang dashboard untuk memperbarui pembukuan.",
            );
          }
      }
      return true;
    } catch (e) {
      if (live.current) E(msg(e));
      return false;
    } finally {
      lock.current = false;
      if (live.current) B(false);
    }
  }
  const act = (
    action: string,
    payload: Record<string, unknown>,
    message = "Data berhasil disimpan.",
    ledger = false,
  ) =>
    run(
      () =>
        rpc("bms_eng_action_v220", { p_action: action, p_payload: payload }),
      message,
      ledger,
    );
  return {
    data,
    error,
    success,
    busy,
    load,
    act,
    run,
    dismiss: () => {
      E("");
      S("");
    },
  };
}
type Eng = ReturnType<typeof useEng>;
function Feedback({ h }: { h: Eng }) {
  return (
    <div aria-live="polite" className="eng-feedback">
      {(h.error || h.success || h.busy) && (
        <div className="eng-toast">
          {h.error && (
            <p className="alert error" role="alert">
              {h.error}
            </p>
          )}
          {h.success && (
            <p className="alert success" role="status">
              {h.success}
            </p>
          )}
          {h.busy && <p role="status">Sedang memproses…</p>}
          {!h.busy && (
            <button className="btn secondary" onClick={h.dismiss}>
              Tutup pesan
            </button>
          )}
        </div>
      )}
    </div>
  );
}
function Empty({ children }: { children: React.ReactNode }) {
  return <p className="muted eng-empty">{children}</p>;
}
function Field({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <label className="eng-field">
      <strong>{label}</strong>
      {children}
    </label>
  );
}
function Submit({ busy, label }: { busy: boolean; label: string }) {
  return (
    <button className="btn primary" disabled={busy} type="submit">
      {busy ? "Memproses…" : label}
    </button>
  );
}
function values(e: React.FormEvent<HTMLFormElement>) {
  e.preventDefault();
  return Object.fromEntries(new FormData(e.currentTarget).entries());
}
function printReceipt(r: Receipt) {
  const win = window.open("", "_blank", "width=730,height=690");
  if (!win)
    throw Error(
      "Jendela cetak diblokir. Izinkan popup untuk mencetak bukti penerimaan.",
    );
  const d = win.document;
  d.title = "Bukti penerimaan iuran BMS";
  const style = d.createElement("style");
  style.textContent =
    "body{font:16px system-ui,sans-serif;color:#161616;padding:28px;max-width:650px;margin:auto}header{background:#111;color:#dcb847;padding:22px;border-bottom:5px solid #dcb847}h1{font-size:24px}dl{border:1px solid #aaa;padding:18px}dt{font-size:12px;color:#666;margin-top:12px}dd{margin:3px 0;font-weight:bold;overflow-wrap:anywhere}button{background:#111;color:white;padding:12px;border:0;border-radius:6px;margin-bottom:15px}@media print{button{display:none}body{padding:0}header{color:#111;background:white;border:2px solid #111}}";
  d.head.append(style);
  const button = d.createElement("button");
  button.textContent = "Cetak / Simpan PDF";
  button.onclick = () => win.print();
  d.body.append(button);
  const head = d.createElement("header");
  const h = d.createElement("h1");
  h.textContent = "BALA MELAYU SENGANAN";
  head.append(h);
  const tag = d.createElement("div");
  tag.textContent = "Satu Tanah • Satu Darah • Satu Hati";
  head.append(tag);
  d.body.append(head);
  const title = d.createElement("h2");
  title.textContent = "Bukti penerimaan iuran sukarela";
  d.body.append(title);
  const dl = d.createElement("dl");
  for (const [k, v] of [
    ["Nomor bukti", "BMS-IUR-" + r.id.toUpperCase()],
    ["Nama Bala", r.title],
    ["Nomor KTA", r.number],
    ["Tanggal", r.date || "Tidak dicatat pada transaksi lama"],
    ["Nominal", rupiah(Number(r.amount))],
    ["Metode", r.method || "Tidak dicatat"],
    ["Referensi bukti", r.reference || "Tidak dicatat"],
    ["Status", "Tercatat di SI-BMS"],
  ]) {
    const dt = d.createElement("dt"),
      dd = d.createElement("dd");
    dt.textContent = k;
    dd.textContent = v || "—";
    dl.append(dt, dd);
  }
  d.body.append(dl);
  const p = d.createElement("p");
  p.textContent =
    "Bukti digital berdasarkan penerimaan tercatat. Bukan tagihan, bukan bukti transfer bank, dan bukan tanda tangan elektronik.";
  d.body.append(p);
}
function Receipts({ rows }: { rows: Receipt[] }) {
  const [error, E] = useState("");
  return (
    <div className="eng-list">
      <h3>Penerimaan tercatat</h3>
      {error && (
        <p role="alert" className="alert error">
          {error}
        </p>
      )}
      {!rows.length ? (
        <Empty>Belum ada penerimaan tercatat.</Empty>
      ) : (
        <div className="mp-table">
          <table>
            <thead>
              <tr>
                <th>Bala / tanggal</th>
                <th>Nominal</th>
                <th>Referensi</th>
                <th>Bukti</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id}>
                  <td>
                    {r.title}
                    <small>
                      {r.number} · {r.date || "—"}
                    </small>
                  </td>
                  <td>{rupiah(Number(r.amount))}</td>
                  <td>{r.reference || "—"}</td>
                  <td>
                    <button
                      className="btn secondary"
                      onClick={() => {
                        try {
                          printReceipt(r);
                          E("");
                        } catch (e) {
                          E(msg(e));
                        }
                      }}
                    >
                      Cetak / PDF
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
function DueList({ h, admin = false }: { h: Eng; admin?: boolean }) {
  return (
    <div className="eng-list">
      <h3>
        {admin
          ? "Antrean konfirmasi pembayaran"
          : "Riwayat pengajuan konfirmasi"}
      </h3>
      {!h.data!.dues.length ? (
        <Empty>Belum ada konfirmasi pembayaran.</Empty>
      ) : (
        h.data!.dues.map((d) => (
          <article className="mp-request eng-item" key={d.id}>
            <div className="eng-head">
              <strong>
                {admin ? d.title + " · " + d.number : rupiah(d.amount)}
              </strong>
              <span className="eng-status">{d.status}</span>
            </div>
            <p>
              {rupiah(d.amount)} · {d.paid_on} · {d.method}
            </p>
            <p>Referensi: {d.reference}</p>
            {d.note && <p>{d.note}</p>}
            {d.response && (
              <p>
                <strong>Catatan pengelola:</strong> {d.response}
              </p>
            )}
            {d.finance_id && (
              <small>Bukti penerimaan tersedia pada transaksi tercatat.</small>
            )}
            {admin && d.status === "Menunggu verifikasi" && (
              <DueReview h={h} due={d} />
            )}
          </article>
        ))
      )}
    </div>
  );
}
function DueReview({ h, due: d }: { h: Eng; due: Due }) {
  const [decision, D] = useState("Disetujui");
  const matches = h.data!.receipts.filter(
    (r) =>
      r.member_id === d.member_id &&
      Number(r.amount) === d.amount &&
      r.date === d.paid_on &&
      r.method === d.method &&
      r.reference?.trim().toLowerCase() === d.reference.trim().toLowerCase(),
  );
  return (
    <form
      className="eng-form"
      onSubmit={async (e) => {
        const v = values(e);
        if (
          decision === "Disetujui" &&
          !window.confirm(
            "Pastikan bukti pembayaran telah diverifikasi. Lanjutkan pencatatan/hubungkan iuran?",
          )
        )
          return;
        await h.act(
          "dues_review",
          { ...v, id: d.id, status: decision },
          decision === "Disetujui"
            ? "Konfirmasi disetujui dan penerimaan tercatat."
            : "Konfirmasi ditolak.",
          true,
        );
      }}
    >
      <Field label="Keputusan">
        <select value={decision} onChange={(e) => D(e.target.value)}>
          <option>Disetujui</option>
          <option>Ditolak</option>
        </select>
      </Field>
      {decision === "Disetujui" && (
        <Field label="Transaksi keuangan">
          <select name="finance_id" defaultValue={matches[0]?.id || ""}>
            {matches.map((x) => (
              <option key={x.id} value={x.id}>
                Hubungkan transaksi {x.date} · {x.reference}
              </option>
            ))}
            <option value="">
              Catat penerimaan baru (bila belum tercatat)
            </option>
          </select>
        </Field>
      )}
      <Field
        label={
          decision === "Ditolak"
            ? "Alasan penolakan (wajib)"
            : "Catatan verifikasi (opsional)"
        }
      >
        <textarea
          name="response"
          maxLength={2000}
          required={decision === "Ditolak"}
        />
      </Field>
      <Submit busy={h.busy} label="Simpan hasil verifikasi" />
    </form>
  );
}
async function downloadDoc(d: Doc) {
  if (!supabase) throw Error("Supabase belum tersedia.");
  const res = await supabase.storage
    .from("bms-member-library")
    .download(d.id + "/document.pdf");
  if (res.error) throw Error(res.error.message);
  const url = URL.createObjectURL(res.data);
  const a = document.createElement("a");
  a.href = url;
  a.download = d.title.replace(/[\\/:*?"<>|]/g, "-") + ".pdf";
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
}
function LibraryList({ h, admin = false }: { h: Eng; admin?: boolean }) {
  return (
    <div className="eng-list">
      <h3>Dokumen organisasi</h3>
      {!h.data!.library.length ? (
        <Empty>Belum ada dokumen.</Empty>
      ) : (
        h.data!.library.map((d) => (
          <article className="mp-request eng-item" key={d.id}>
            <div className="eng-head">
              <strong>{d.title}</strong>
              <span className="eng-status">
                {d.category}
                {admin ? " · " + d.status : ""}
              </span>
            </div>
            {d.body && (
              <details>
                <summary>Baca isi / ringkasan</summary>
                <p className="eng-body">{d.body}</p>
              </details>
            )}
            {d.has_pdf && (
              <button
                className="btn secondary"
                disabled={h.busy}
                onClick={() => h.run(() => downloadDoc(d), "PDF siap diunduh.")}
              >
                Unduh PDF
              </button>
            )}
            {admin && d.status === "Draf" && <DraftEditor h={h} doc={d} />}
            {admin && d.status === "Terbit" && (
              <button
                className="btn secondary"
                disabled={h.busy}
                onClick={() => {
                  if (
                    window.confirm(
                      "Arsipkan dokumen? Bala tidak lagi dapat mengaksesnya.",
                    )
                  )
                    void h.act(
                      "library_archive",
                      { id: d.id },
                      "Dokumen diarsipkan.",
                    );
                }}
              >
                Arsipkan
              </button>
            )}
          </article>
        ))
      )}
    </div>
  );
}
function DraftEditor({ h, doc }: { h: Eng; doc: Doc }) {
  const [file, F] = useState<File | null>(null);
  return (
    <form
      className="eng-form"
      onSubmit={async (e) => {
        const v = values(e);
        const ok = await h.run(async () => {
          await rpc("bms_eng_action_v220", {
            p_action: "library_draft",
            p_payload: {
              id: doc.id,
              title: v.title,
              category: v.category,
              body: v.body,
            },
          });
          if (file) {
            if (!supabase) throw Error("Supabase belum tersedia");
            if (file.type !== "application/pdf" || file.size > 10485760)
              throw Error("Pilih PDF maksimal 10 MB.");
            const res = await supabase.storage
              .from("bms-member-library")
              .upload(doc.id + "/document.pdf", file, {
                contentType: "application/pdf",
                upsert: true,
              });
            if (res.error)
              throw Error(
                "Draf tersimpan; unggahan PDF gagal: " + res.error.message,
              );
          }
        }, "Draf dan lampiran tersimpan. Terbitkan jika siap.");
        if (ok) F(null);
      }}
    >
      <Field label="Judul">
        <input name="title" defaultValue={doc.title} required maxLength={200} />
      </Field>
      <Field label="Kategori">
        <select name="category" defaultValue={doc.category}>
          {categories.map((c) => (
            <option key={c}>{c}</option>
          ))}
        </select>
      </Field>
      <Field label="Isi / ringkasan">
        <textarea name="body" maxLength={50000} defaultValue={doc.body} />
      </Field>
      <Field label="Lampiran PDF (maks. 10 MB)">
        <input
          type="file"
          accept="application/pdf,.pdf"
          onChange={(e) => F(e.target.files?.[0] || null)}
        />
      </Field>
      <div className="mp-actions">
        <Submit busy={h.busy} label="Simpan draf / unggah PDF" />
        <button
          type="button"
          className="btn secondary"
          disabled={h.busy}
          onClick={() => {
            if (
              window.confirm(
                "Terbitkan versi draf yang sudah tersimpan? Pastikan isi dan PDF telah disimpan.",
              )
            )
              void h.act(
                "library_publish",
                { id: doc.id },
                "Dokumen diterbitkan untuk Bala aktif.",
              );
          }}
        >
          Terbitkan draf tersimpan
        </button>
      </div>
    </form>
  );
}
export function MemberEngagement({ section }: { section: string }) {
  const h = useEng(false);
  const [reset, R] = useState(0);
  if (demo)
    return (
      <section className="panel mp-stack">
        <h2>Layanan Bala 2.2.0</h2>
        <Empty>
          Mode demo: fitur baru memerlukan database Supabase yang telah
          dimigrasi. Data lama tetap tersedia.
        </Empty>
      </section>
    );
  const data = h.data;
  return (
    <section className="panel mp-stack eng-panel">
      <div className="eng-head">
        <h2>
          {
            {
              dues: "Iuran sukarela & bukti penerimaan",
              notices: "Informasi organisasi",
              participation: "Kehadiran & riwayat partisipasi",
              proposals: "Usulan program kerja",
              library: "Perpustakaan digital",
            }[section]
          }
        </h2>
        <button
          className="btn secondary"
          disabled={h.busy}
          onClick={() => h.load()}
        >
          Muat ulang
        </button>
      </div>
      <Feedback h={h} />
      {!data ? (
        <Empty>
          {h.error
            ? "Layanan belum dapat dimuat. Periksa koneksi/migrasi, lalu klik Muat ulang."
            : "Memuat layanan…"}
        </Empty>
      ) : (
        <>
          {section === "dues" && (
            <>
              <div className="eng-total">
                <small>Total penerimaan tercatat</small>
                <h2>
                  {rupiah(
                    data.receipts.reduce((a, b) => a + Number(b.amount), 0),
                  )}
                </h2>
              </div>
              <p>
                Iuran bersifat sukarela. Konfirmasi bukan pembayaran online;
                admin memeriksa bukti yang sebenarnya. Tidak ada tagihan atau
                tunggakan otomatis.
              </p>
              <Receipts rows={data.receipts} />
              <form
                key={reset}
                className="eng-form"
                onSubmit={async (e) => {
                  const v = values(e);
                  if (
                    await h.act(
                      "dues_submit",
                      v,
                      "Konfirmasi dikirim. Menunggu verifikasi pengelola.",
                    )
                  )
                    R((x) => x + 1);
                }}
              >
                <h3>Ajukan konfirmasi pembayaran</h3>
                <div className="eng-grid">
                  <Field label="Nominal (Rp)">
                    <input
                      name="amount"
                      type="number"
                      min="1"
                      max="1000000000000"
                      step="1"
                      required
                    />
                  </Field>
                  <Field label="Tanggal pembayaran">
                    <input name="date" type="date" max={day()} required />
                  </Field>
                  <Field label="Metode">
                    <select name="method">
                      <option>Tunai</option>
                      <option>Bank</option>
                    </select>
                  </Field>
                  <Field label="Nomor bukti / referensi">
                    <input name="reference" required maxLength={200} />
                  </Field>
                </div>
                <Field label="Keterangan (opsional)">
                  <textarea name="body" maxLength={2000} />
                </Field>
                <Submit busy={h.busy} label="Kirim konfirmasi" />
              </form>
              <DueList h={h} />
            </>
          )}
          {section === "notices" && (
            <>
              <p>
                {data.notices.filter((n) => !n.read).length} informasi belum
                dibaca. Informasi terbaru tersedia di dalam SI-BMS saat online.
              </p>
              {!data.notices.length ? (
                <Empty>Belum ada informasi organisasi.</Empty>
              ) : (
                data.notices.map((n) => (
                  <article className="mp-request eng-item" key={n.id}>
                    <div className="eng-head">
                      <strong>{n.title}</strong>
                      <span className="eng-status">
                        {n.read ? "Dibaca" : "Baru"}
                      </span>
                    </div>
                    <small>
                      {new Date(n.created_at).toLocaleDateString("id-ID")}
                    </small>
                    <p className="eng-body">{n.body}</p>
                    {!n.read && (
                      <button
                        className="btn secondary"
                        disabled={h.busy}
                        onClick={() =>
                          h.act(
                            "notice_read",
                            { id: n.id },
                            "Informasi ditandai dibaca.",
                          )
                        }
                      >
                        Tandai sudah dibaca
                      </button>
                    )}
                  </article>
                ))
              )}
            </>
          )}
          {section === "participation" && (
            <>
              <p>
                Konfirmasi rencana kehadiran berbeda dari kehadiran aktual.
                Admin mencatat kehadiran yang sebenarnya.
              </p>
              <h3>Konfirmasi kegiatan</h3>
              {!data.events.length ? (
                <Empty>Belum ada kegiatan dengan daftar hadir.</Empty>
              ) : (
                data.events.map((a) => (
                  <article className="mp-request eng-item" key={a.id}>
                    <strong>{a.title}</strong>
                    <p>
                      {a.date || "Tanggal belum diisi"} ·{" "}
                      {a.location || "Lokasi belum diisi"}
                    </p>
                    <p>
                      Rencana: {a.rsvp || "Belum mengisi"} · Aktual:{" "}
                      {a.attendance || "Belum dicatat"}
                    </p>
                    {a.open ? (
                      <div className="mp-actions">
                        {["Hadir", "Tidak hadir", "Belum pasti"].map((s) => (
                          <button
                            key={s}
                            className={
                              "btn " + (s === a.rsvp ? "primary" : "secondary")
                            }
                            disabled={h.busy}
                            onClick={() =>
                              h.act(
                                "rsvp",
                                { id: a.id, status: s },
                                "Konfirmasi kehadiran disimpan.",
                              )
                            }
                          >
                            {s}
                          </button>
                        ))}
                      </div>
                    ) : (
                      <small>Konfirmasi ditutup.</small>
                    )}
                  </article>
                ))
              )}
              <h3>Riwayat partisipasi aktual</h3>
              {data.events.some((a) => a.attendance) ? (
                data.events
                  .filter((a) => a.attendance)
                  .map((a) => (
                    <div key={a.id} className="eng-head">
                      <span>
                        {a.title} · {a.date}
                      </span>
                      <strong>{a.attendance}</strong>
                    </div>
                  ))
              ) : (
                <Empty>Belum ada kehadiran aktual yang dicatat.</Empty>
              )}
            </>
          )}
          {section === "proposals" && (
            <>
              <p>
                Usulan diteruskan untuk pembahasan sesuai AD/ART, bukan program
                yang otomatis disetujui.
              </p>
              <form
                key={reset}
                className="eng-form"
                onSubmit={async (e) => {
                  if (
                    await h.act(
                      "proposal_submit",
                      values(e),
                      "Usulan berhasil dikirim.",
                    )
                  )
                    R((x) => x + 1);
                }}
              >
                <Field label="Judul usulan">
                  <input required name="title" maxLength={200} />
                </Field>
                <Field label="Uraian, tujuan dan manfaat">
                  <textarea required name="body" maxLength={5000} />
                </Field>
                <Submit busy={h.busy} label="Kirim usulan" />
              </form>
              {!data.proposals.length ? (
                <Empty>Belum ada usulan.</Empty>
              ) : (
                data.proposals.map((p) => (
                  <article className="mp-request eng-item" key={p.id}>
                    <div className="eng-head">
                      <strong>{p.title}</strong>
                      <span className="eng-status">{p.status}</span>
                    </div>
                    <p className="eng-body">{p.body}</p>
                    {p.response && <p>Catatan pengelola: {p.response}</p>}
                  </article>
                ))
              )}
            </>
          )}
          {section === "library" && <LibraryList h={h} />}
        </>
      )}
    </section>
  );
}
function AttendanceAdmin({ h }: { h: Eng }) {
  const [event, Ev] = useState(""),
    [mid, M] = useState(""),
    [state, S] = useState("Hadir");
  const events = h.data!.events;
  const active = events.find((a) => a.id === event);
  const list = h.data!.attendance.filter((a) => a.activity_id === event);
  return (
    <>
      <p>
        Gunakan data Kegiatan yang sudah terjadwal atau dipublikasikan.
        Konfirmasi dibuka oleh admin; kehadiran aktual dicatat setelah
        pemeriksaan kehadiran.
      </p>
      {!events.length ? (
        <Empty>
          Belum ada kegiatan terjadwal. Buat kegiatan pada menu Kegiatan.
        </Empty>
      ) : (
        <div className="eng-list">
          {events.map((a) => (
            <article key={a.id} className="mp-request eng-item">
              <div className="eng-head">
                <strong>
                  {a.title} · {a.date}
                </strong>
                <span className="eng-status">
                  {a.status} ·{" "}
                  {a.enabled
                    ? a.open
                      ? "Konfirmasi dibuka"
                      : "Konfirmasi ditutup"
                    : "Belum diaktifkan"}
                </span>
              </div>
              <div className="mp-actions">
                {["Terjadwal", "Dipublikasikan", "Selesai"].includes(
                  a.status,
                ) && (
                  <button
                    className="btn secondary"
                    disabled={
                      h.busy || (a.status === "Selesai" && a.enabled && !a.open)
                    }
                    onClick={() =>
                      h.act(
                        "event_config",
                        { id: a.id, open: a.status !== "Selesai" && !a.open },
                        "Pengaturan konfirmasi disimpan.",
                      )
                    }
                  >
                    {a.open
                      ? "Tutup konfirmasi"
                      : a.status === "Selesai"
                        ? "Aktifkan daftar hadir aktual"
                        : "Buka konfirmasi"}
                  </button>
                )}
                {a.enabled && (
                  <button
                    className="btn secondary"
                    onClick={() => {
                      Ev(a.id);
                      M("");
                    }}
                  >
                    Kelola daftar hadir
                  </button>
                )}
              </div>
            </article>
          ))}
        </div>
      )}
      {active && (
        <div className="eng-form">
          <h3>Daftar hadir: {active.title}</h3>
          <div className="eng-grid">
            <Field label="Pilih Bala aktif">
              <select value={mid} onChange={(e) => M(e.target.value)}>
                <option value="">Pilih anggota</option>
                {h.data!.members.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.number} · {m.title}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Kehadiran aktual">
              <select value={state} onChange={(e) => S(e.target.value)}>
                <option>Hadir</option>
                <option>Tidak hadir</option>
              </select>
            </Field>
          </div>
          <button
            className="btn primary"
            disabled={h.busy || !mid}
            onClick={() =>
              h.act(
                "attendance",
                { id: event, member_id: mid, status: state },
                "Kehadiran aktual tersimpan.",
              )
            }
          >
            Simpan kehadiran
          </button>
          {list.length ? (
            <div className="mp-table">
              <table>
                <thead>
                  <tr>
                    <th>Bala</th>
                    <th>Rencana</th>
                    <th>Aktual</th>
                    <th>Tindakan</th>
                  </tr>
                </thead>
                <tbody>
                  {list.map((a) => (
                    <tr key={a.member_id}>
                      <td>
                        {a.title}
                        <small>{a.number}</small>
                      </td>
                      <td>{a.rsvp || "—"}</td>
                      <td>{a.attendance || "Belum dicatat"}</td>
                      <td>
                        <button
                          className="btn secondary"
                          disabled={h.busy}
                          onClick={() => M(a.member_id)}
                        >
                          Pilih
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <Empty>Belum ada konfirmasi atau kehadiran aktual.</Empty>
          )}
        </div>
      )}
    </>
  );
}
export function AdminEngagement({
  role,
  refresh,
}: {
  role: Role;
  refresh: () => Promise<unknown>;
}) {
  const h = useEng(true, refresh),
    [section, T] = useState("dues"),
    [reset, R] = useState(0);
  const tabs = [
    ["dues", "Konfirmasi iuran"],
    ["notices", "Informasi Bala"],
    ["participation", "Kehadiran"],
    ["proposals", "Usulan program"],
    ["library", "Perpustakaan"],
  ];
  if (demo)
    return (
      <section className="panel">
        <h2>Partisipasi & layanan Bala</h2>
        <p>
          Fitur 2.2.0 membutuhkan Supabase dan migration_2_2_0.sql. Mode demo
          tidak mencatat transaksi.
        </p>
      </section>
    );
  return (
    <section className="panel mp-stack eng-panel">
      <div className="eng-head">
        <h2>Partisipasi & layanan Bala</h2>
        <button
          className="btn secondary"
          disabled={h.busy}
          onClick={() => h.load()}
        >
          Muat ulang
        </button>
      </div>
      <nav className="mp-tabs" aria-label="Layanan pengelola">
        {tabs
          .filter(([key]) => role === "admin" || key === "dues")
          .map(([key, label]) => (
            <button
              className={section === key ? "active" : ""}
              key={key}
              onClick={() => T(key)}
            >
              {label}
              {key === "dues" && h.data
                ? " (" +
                  h.data.dues.filter((d) => d.status === "Menunggu verifikasi")
                    .length +
                  ")"
                : ""}
            </button>
          ))}
      </nav>
      <Feedback h={h} />
      {!h.data ? (
        <Empty>
          {h.error
            ? "Data belum dapat dimuat. Klik Muat ulang setelah memeriksa koneksi/migrasi."
            : "Memuat data…"}
        </Empty>
      ) : (
        <>
          {section === "dues" && (
            <>
              <p>
                Periksa bukti pembayaran yang sebenarnya. Hubungkan transaksi
                lama yang sesuai atau catat sekali sebagai penerimaan iuran
                sukarela di Keuangan. Bukti digital tersedia hanya untuk
                transaksi berstatus Tercatat.
              </p>
              <DueList h={h} admin />
              <Receipts rows={h.data.receipts} />
            </>
          )}
          {section === "notices" && (
            <>
              <form
                key={reset}
                className="eng-form"
                onSubmit={async (e) => {
                  const v = values(e);
                  if (
                    window.confirm(
                      "Terbitkan informasi kepada seluruh Bala aktif?",
                    ) &&
                    (await h.act("notice_publish", v, "Informasi diterbitkan."))
                  )
                    R((x) => x + 1);
                }}
              >
                <h3>Terbitkan informasi organisasi</h3>
                <Field label="Judul">
                  <input name="title" required maxLength={200} />
                </Field>
                <Field label="Isi informasi">
                  <textarea name="body" required maxLength={10000} />
                </Field>
                <Submit busy={h.busy} label="Terbitkan informasi" />
              </form>
              {h.data.notices.map((n) => (
                <article key={n.id} className="mp-request eng-item">
                  <div className="eng-head">
                    <strong>{n.title}</strong>
                    <span className="eng-status">
                      {n.status} · {n.read_count} dibaca
                    </span>
                  </div>
                  <p className="eng-body">{n.body}</p>
                  {n.status === "Terbit" && (
                    <button
                      className="btn secondary"
                      disabled={h.busy}
                      onClick={() =>
                        h.act(
                          "notice_archive",
                          { id: n.id },
                          "Informasi diarsipkan.",
                        )
                      }
                    >
                      Arsipkan
                    </button>
                  )}
                </article>
              ))}
            </>
          )}
          {section === "participation" && <AttendanceAdmin h={h} />}
          {section === "proposals" && (
            <>
              <p>
                Tinjau dan teruskan usulan melalui forum / bidang yang
                berwenang. Usulan tidak otomatis menjadi program kerja resmi.
              </p>
              {!h.data.proposals.length ? (
                <Empty>Belum ada usulan program.</Empty>
              ) : (
                h.data.proposals.map((p) => (
                  <article className="mp-request eng-item" key={p.id}>
                    <div className="eng-head">
                      <strong>{p.title}</strong>
                      <span className="eng-status">{p.status}</span>
                    </div>
                    <small>
                      {p.member_title} · {p.number}
                    </small>
                    <p className="eng-body">{p.body}</p>
                    {p.response && <p>Catatan: {p.response}</p>}
                    {["Menunggu", "Ditinjau"].includes(p.status) && (
                      <form
                        className="eng-form"
                        onSubmit={async (e) => {
                          await h.act(
                            "proposal_review",
                            { ...values(e), id: p.id },
                            "Tindak lanjut usulan tersimpan.",
                          );
                        }}
                      >
                        <Field label="Status tindak lanjut">
                          <select name="status">
                            <option>Ditinjau</option>
                            <option>Diteruskan</option>
                            <option>Ditolak</option>
                          </select>
                        </Field>
                        <Field label="Catatan untuk Bala">
                          <textarea name="response" required maxLength={2000} />
                        </Field>
                        <Submit busy={h.busy} label="Simpan tindak lanjut" />
                      </form>
                    )}
                  </article>
                ))
              )}
            </>
          )}
          {section === "library" && (
            <>
              <p>
                Kelola dokumen resmi. Buat draf, isi teks/ringkasan atau unggah
                PDF privat, kemudian terbitkan. Jangan masukkan dokumen yang
                hanya boleh dilihat pengurus.
              </p>
              <form
                key={reset}
                className="eng-form"
                onSubmit={async (e) => {
                  if (
                    await h.act(
                      "library_draft",
                      values(e),
                      "Draf dibuat. Tambahkan PDF jika diperlukan, lalu terbitkan.",
                    )
                  )
                    R((x) => x + 1);
                }}
              >
                <Field label="Judul dokumen">
                  <input name="title" required maxLength={200} />
                </Field>
                <Field label="Kategori">
                  <select name="category">
                    {categories.map((c) => (
                      <option key={c}>{c}</option>
                    ))}
                  </select>
                </Field>
                <Field label="Isi / ringkasan">
                  <textarea name="body" maxLength={50000} />
                </Field>
                <Submit busy={h.busy} label="Buat draf" />
              </form>
              <LibraryList h={h} admin />
            </>
          )}
        </>
      )}
    </section>
  );
}
