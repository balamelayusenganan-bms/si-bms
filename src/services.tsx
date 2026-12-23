import { useEffect, useRef, useState } from "react";
import {
  ArrowRight,
  ClipboardCheck,
  Copy,
  Download,
  RefreshCw,
  Search,
  ShieldCheck,
  X,
} from "lucide-react";
import {
  getServiceReceipt,
  getServiceEvents,
  updateService,
  trackService,
} from "./api";
import { readableDate, type Entry } from "./model";
import {
  serviceStatuses,
  serviceStatusDescriptions,
  type ServiceCase,
  type ServiceAssignee,
  type ServiceEvent,
  type ServiceReceipt,
  type ServiceTracking,
} from "./service-model";
import { services, serviceFromTitle } from "./public-guide";

export function receiptText(receipt: ServiceReceipt) {
  return (
    "SI-BMS | Bala Melayu Senganan\nNomor pengajuan: " +
    receipt.number +
    "\nKode akses rahasia: " +
    receipt.code +
    "\nLacak melalui menu Panduan & layanan > Lacak pengajuan. Simpan kode ini secara privat."
  );
}
function saveText(
  name: string,
  text: string,
  mime = "text/plain;charset=utf-8",
) {
  const url = URL.createObjectURL(new Blob([text], { type: mime }));
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 500);
}
async function copyText(text: string, notify: (s: string) => void) {
  try {
    await navigator.clipboard.writeText(text);
    notify("Teks disalin.");
  } catch {
    notify(
      "Penyalinan otomatis tidak tersedia. Pilih dan salin teks secara manual.",
    );
  }
}
export function ReceiptCard({
  receipt,
  go,
}: {
  receipt: ServiceReceipt;
  go?: (s: string) => void;
}) {
  const [message, setMessage] = useState("");
  return (
    <section
      className="service-receipt"
      aria-label="Bukti penerimaan pengajuan"
    >
      <h3>
        <ClipboardCheck size={20} /> Bukti penerimaan pengajuan
      </h3>
      <label>
        Nomor pengajuan
        <input
          readOnly
          value={receipt.number}
          onFocus={(e) => e.currentTarget.select()}
        />
      </label>
      <label>
        Kode akses rahasia
        <input
          readOnly
          value={receipt.code}
          onFocus={(e) => e.currentTarget.select()}
        />
      </label>
      <p>
        Simpan nomor dan kode ini. Keduanya diperlukan untuk melacak status.
        Jangan unggah ke media sosial atau bagikan kepada orang lain.
      </p>
      <div className="guide-actions">
        <button
          type="button"
          className="btn secondary"
          onClick={() => copyText(receiptText(receipt), setMessage)}
        >
          <Copy size={16} /> Salin bukti
        </button>
        <button
          type="button"
          className="btn secondary"
          onClick={() =>
            saveText(receipt.number + ".txt", receiptText(receipt))
          }
        >
          <Download size={16} /> Unduh bukti
        </button>
        {go && (
          <button
            type="button"
            className="btn primary"
            onClick={() => go("track")}
          >
            <Search size={16} /> Lacak pengajuan
          </button>
        )}
      </div>
      {message && <p role="status">{message}</p>}
    </section>
  );
}
export function TrackView() {
  const [number, setNumber] = useState(""),
    [code, setCode] = useState(""),
    [result, setResult] = useState<ServiceTracking | null>(null),
    [busy, setBusy] = useState(false),
    [err, setErr] = useState(""),
    [notice, setNotice] = useState(""),
    [checked, setChecked] = useState(""),
    [lookup, setLookup] = useState<{ number: string; code: string } | null>(
      null,
    );
  const lastStatusAt = useRef("");
  async function check(input: { number: string; code: string }, manual = true) {
    if (manual) {
      setBusy(true);
      setErr("");
      setNotice("");
      setResult(null);
      setLookup(null);
    }
    try {
      const found = await trackService(input.number, input.code);
      if (!found) {
        setResult(null);
        setLookup(null);
        setErr(
          "Nomor atau kode akses tidak cocok. Periksa kembali bukti pengajuan.",
        );
        return;
      }
      lastStatusAt.current = found.status_at;
      setResult(found);
      setChecked(new Date().toISOString());
      if (manual) setLookup(input);
      setErr("");
    } catch {
      setErr(
        "Status tidak dapat diperiksa saat ini. Periksa koneksi internet dan coba kembali.",
      );
    } finally {
      if (manual) setBusy(false);
    }
  }
  useEffect(() => {
    if (!lookup) return;
    let stopped = false;
    const timer = setInterval(async () => {
      if (document.hidden || stopped) return;
      try {
        const found = await trackService(lookup.number, lookup.code);
        if (stopped) return;
        if (!found) {
          setResult(null);
          setLookup(null);
          setErr("Akses pengajuan tidak lagi tersedia.");
          return;
        }
        if (lastStatusAt.current && lastStatusAt.current !== found.status_at)
          setNotice("Ada pembaruan status pengajuan.");
        lastStatusAt.current = found.status_at;
        setResult(found);
        setChecked(new Date().toISOString());
        setErr("");
      } catch {
        if (!stopped)
          setErr(
            "Pembaruan status belum berhasil. Status terakhir yang tampil mungkin tidak terbaru.",
          );
      }
    }, 30000);
    return () => {
      stopped = true;
      clearInterval(timer);
    };
  }, [lookup]);
  function clear() {
    setResult(null);
    setLookup(null);
    setErr("");
    setNotice("");
    setChecked("");
    setNumber("");
    setCode("");
  }
  return (
    <div className="service-tracking">
      <form
        className="panel form-panel"
        onSubmit={(e) => {
          e.preventDefault();
          void check({
            number: number.trim().toUpperCase(),
            code: code.trim().toLowerCase(),
          });
        }}
      >
        <h2>Periksa status secara privat</h2>
        <p>
          Masukkan nomor dan kode dari bukti penerimaan. Pengajuan tidak
          tercantum dalam daftar publik.
        </p>
        <label>
          Nomor pengajuan
          <input
            required
            value={number}
            disabled={busy}
            onChange={(e) => {
              setLookup(null);
              setResult(null);
              setNumber(e.target.value);
            }}
            placeholder="BMS-LAY-YYYY-000001"
            maxLength={40}
            autoComplete="off"
          />
        </label>
        <label>
          Kode akses rahasia
          <input
            required
            value={code}
            disabled={busy}
            onChange={(e) => {
              setLookup(null);
              setResult(null);
              setCode(e.target.value);
            }}
            placeholder="Kode UUID pada bukti"
            pattern="[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}"
            maxLength={36}
            autoComplete="off"
            spellCheck={false}
          />
        </label>
        <div className="guide-actions">
          <button className="btn primary" disabled={busy}>
            <Search size={16} />
            {busy ? "Memeriksa…" : "Periksa status"}
          </button>
          <button
            type="button"
            className="btn secondary"
            disabled={busy}
            onClick={clear}
          >
            Hapus isian
          </button>
        </div>
        {err && (
          <div className="error" role="alert">
            {err}
          </div>
        )}
        <small className="muted">
          Kode hanya digunakan untuk permintaan status, tidak disimpan oleh
          halaman pelacakan. Jika hilang, hubungi pengurus untuk verifikasi
          identitas.
        </small>
      </form>
      {result && (
        <section className="panel track-result">
          <div className="heading-row">
            <div>
              <span className="kicker">{result.number}</span>
              <h2>{result.status}</h2>
              <p>{serviceStatusDescriptions[result.status]}</p>
            </div>
            <ShieldCheck size={30} />
          </div>
          {notice && (
            <div className="success" role="status">
              {notice}
            </div>
          )}
          <p className="muted">
            Pembaruan status: {readableDate(result.status_at)} · diperiksa{" "}
            {checked ? new Date(checked).toLocaleTimeString("id-ID") : "—"}.
            Status diperiksa kembali tiap 30 detik selama halaman ini terbuka.
          </p>
          <h3>Riwayat status</h3>
          <ol className="service-timeline">
            {result.events.map((e, i) => (
              <li key={i}>
                <span className="timeline-dot" />
                <div>
                  <strong>{e.status}</strong>
                  <small>
                    {new Date(e.created_at).toLocaleString("id-ID")}
                  </small>
                  <p>{serviceStatusDescriptions[e.status]}</p>
                </div>
              </li>
            ))}
          </ol>
          <p className="notice">
            Detail laporan, penugasan, lampiran dan catatan internal tidak
            ditampilkan. Hubungi pengurus jika memerlukan penjelasan.
          </p>
        </section>
      )}
    </div>
  );
}
export function exportServiceRegister(
  records: Entry[],
  cases: ServiceCase[],
  assignees: ServiceAssignee[],
  summary = false,
) {
  const esc = (v: string) =>
    '"' +
    (/^[\s]*[=+\-@\t\r]/.test(v) ? "'" + v : v).replaceAll('"', '""') +
    '"';
  let rows: string[][];
  if (summary) {
    const categories = [...services.map((s) => s.label), "Tanpa kategori"];
    rows = [
      ["Jenis layanan", ...serviceStatuses, "Total"],
      ...categories.map((cat) => {
        const group = records.filter(
          (e) => (serviceFromTitle(e.title)?.label || "Tanpa kategori") === cat,
        );
        return [
          cat,
          ...serviceStatuses.map((s) =>
            String(group.filter((e) => e.status === s).length),
          ),
          String(group.length),
        ];
      }),
      [
        "TOTAL",
        ...serviceStatuses.map((s) =>
          String(records.filter((e) => e.status === s).length),
        ),
        String(records.length),
      ],
    ];
  } else
    rows = [
      [
        "Nomor pengajuan",
        "Jenis layanan",
        "Status",
        "Penanggung jawab",
        "Tanggal masuk",
        "Pembaruan internal",
      ],
      ...records.map((r) => {
        const c = cases.find((c) => c.record_id === r.id);
        return [
          c?.number || "",
          serviceFromTitle(r.title)?.label || "Tanpa kategori",
          r.status,
          assignees.find((a) => a.id === c?.assignee_id)?.name || "",
          r.created_at,
          c?.updated_at || r.updated_at || "",
        ];
      }),
    ];
  saveText(
    summary ? "Rekap_Layanan_BMS.csv" : "Register_Layanan_BMS.csv",
    "\uFEFF" + rows.map((r) => r.map(esc).join(",")).join("\n"),
    "text/csv;charset=utf-8",
  );
}
export function ServiceSummary({
  records,
  filtered,
  cases,
  assignees,
  filter,
  selectFilter,
  refresh,
  busy,
  error,
}: {
  records: Entry[];
  filtered: Entry[];
  cases: ServiceCase[];
  assignees: ServiceAssignee[];
  filter: string;
  selectFilter: (s: string) => void;
  refresh: () => Promise<void>;
  busy: boolean;
  error: string;
}) {
  return (
    <section className="panel service-summary">
      <div className="heading-row">
        <div>
          <h2>Monitoring layanan masyarakat</h2>
          <p>
            Satu register untuk bantuan, pendampingan, pengaduan dan aspirasi.
          </p>
        </div>
        <button
          className="btn secondary"
          disabled={busy}
          onClick={() => void refresh()}
        >
          <RefreshCw size={16} />
          {busy ? "Memuat…" : "Muat ulang layanan"}
        </button>
      </div>
      {error && <div className="error">{error}</div>}
      <div className="service-metrics">
        {serviceStatuses.map((s) => (
          <button
            key={s}
            aria-pressed={filter === s}
            className={filter === s ? "active" : ""}
            onClick={() => selectFilter(filter === s ? "" : s)}
          >
            <small>{s}</small>
            <strong>{records.filter((e) => e.status === s).length}</strong>
          </button>
        ))}
      </div>
      <div className="guide-actions">
        <button
          className="btn secondary"
          onClick={() =>
            exportServiceRegister(filtered, cases, assignees, true)
          }
        >
          <Download size={16} /> Rekap layanan (CSV)
        </button>
        <button className="btn secondary" onClick={() => window.print()}>
          Cetak rekap
        </button>
        <span className="muted">
          Rekap mengikuti filter tabel ({filtered.length} pengajuan).
        </span>
      </div>
      <div className="table-scroll service-recap">
        <table>
          <thead>
            <tr>
              <th>Jenis layanan</th>
              {serviceStatuses.map((s) => (
                <th key={s}>{s}</th>
              ))}
              <th>Total</th>
            </tr>
          </thead>
          <tbody>
            {[...services.map((s) => s.label), "Tanpa kategori"].map(
              (category) => {
                const group = filtered.filter(
                  (e) =>
                    (serviceFromTitle(e.title)?.label || "Tanpa kategori") ===
                    category,
                );
                return (
                  <tr key={category}>
                    <td>{category}</td>
                    {serviceStatuses.map((s) => (
                      <td key={s}>
                        {group.filter((e) => e.status === s).length}
                      </td>
                    ))}
                    <td>
                      <strong>{group.length}</strong>
                    </td>
                  </tr>
                );
              },
            )}
          </tbody>
        </table>
      </div>
    </section>
  );
}
export function ServiceCaseModal({
  entry: record,
  service,
  assignees,
  close,
  onRefresh,
}: {
  entry: Entry;
  service: ServiceCase;
  assignees: ServiceAssignee[];
  close: () => void;
  onRefresh: () => Promise<void>;
}) {
  const [status, setStatus] = useState(record.status),
    [assignee, setAssignee] = useState(service.assignee_id || ""),
    [note, setNote] = useState(""),
    [events, setEvents] = useState<ServiceEvent[]>([]),
    [receipt, setReceipt] = useState<ServiceReceipt | null>(null),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [message, setMessage] = useState("");
  useEffect(() => {
    let cancelled = false;
    getServiceEvents(record.id)
      .then((e) => {
        if (!cancelled) setEvents(e);
      })
      .catch((e) => {
        if (!cancelled) setError((e as Error).message);
      });
    return () => {
      cancelled = true;
    };
  }, [record.id]);
  async function save() {
    setBusy(true);
    setError("");
    setMessage("");
    try {
      await updateService(record.id, status, assignee, note);
      setNote("");
      setEvents(await getServiceEvents(record.id));
      await onRefresh();
      setMessage("Tindak lanjut berhasil disimpan.");
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  const notification =
    "Bala Melayu Senganan: Status pengajuan " +
    service.number +
    " adalah " +
    status +
    ". " +
    serviceStatusDescriptions[status] +
    " Silakan lacak melalui SI-BMS dengan nomor dan kode akses yang telah diterima.";
  return (
    <div className="modal-backdrop">
      <div className="modal service-case-modal">
        <header>
          <div>
            <small className="kicker">{service.number}</small>
            <h2>Tindak lanjut layanan</h2>
          </div>
          <button className="icon-btn" aria-label="Tutup" onClick={close}>
            <X />
          </button>
        </header>
        <div className="modal-fields">
          {error && (
            <div className="error" role="alert">
              {error}
            </div>
          )}
          {message && (
            <div className="success" role="status">
              {message}
            </div>
          )}
          <section className="service-case-details">
            <strong>{record.title}</strong>
            <p className="preserve">{record.data.description}</p>
            <p>
              Kontak: {record.data.contact || "Tidak disertakan"} · Pengirim:{" "}
              {record.data.sender || "Tidak disertakan"}
            </p>
            {record.data.followup && (
              <p className="preserve">Catatan lama: {record.data.followup}</p>
            )}
          </section>
          <label>
            Status layanan
            <select
              aria-label="Status layanan"
              value={status}
              onChange={(e) => setStatus(e.target.value)}
            >
              {serviceStatuses.map((s) => (
                <option key={s}>{s}</option>
              ))}
            </select>
          </label>
          <label>
            Penanggung jawab
            <select
              aria-label="Penanggung jawab"
              value={assignee}
              onChange={(e) => setAssignee(e.target.value)}
            >
              <option value="">Belum ditugaskan</option>
              {assignees
                .filter((a) => a.active || a.id === service.assignee_id)
                .map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.name}
                    {a.position ? " — " + a.position : ""}
                    {!a.active ? " (nonaktif)" : ""}
                  </option>
                ))}
            </select>
            <small className="muted">
              Daftar diambil dari Kepengurusan (bukan akun login). Penugasan
              opsional dan tidak memberikan hak akses baru.
            </small>
          </label>
          <label>
            Catatan tindak lanjut baru
            <textarea
              aria-label="Catatan tindak lanjut baru"
              rows={4}
              maxLength={4000}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Hasil komunikasi, langkah pendampingan, atau tindak lanjut berikutnya"
            />
          </label>
          <small className="muted">
            Catatan disimpan sebagai riwayat internal, bukan ditimpa dan bukan
            ditampilkan ke publik. Bukti/berkas dapat ditambahkan melalui ikon
            Lampiran pada daftar pengajuan.
          </small>
          <button
            className="btn primary"
            disabled={busy}
            onClick={() => void save()}
          >
            {busy ? "Menyimpan…" : "Simpan tindak lanjut"}
          </button>
          <div className="service-notify">
            <h3>Pemberitahuan pemohon</h3>
            <p>
              Status terbaru dapat diperiksa dari portal. Untuk memberi kabar ke
              pemohon, salin pesan berikut setelah status disimpan, lalu kirim
              melalui kanal komunikasi resmi.
            </p>
            <textarea readOnly rows={3} value={notification} />
            <button
              className="btn secondary"
              disabled={busy || status !== record.status}
              onClick={() => copyText(notification, setMessage)}
            >
              <Copy size={16} /> Salin pemberitahuan
            </button>
          </div>
          <div>
            <h3>Bukti dan kode akses</h3>
            <p>
              Untuk pengajuan tercatat langsung atau lama, sampaikan bukti hanya
              kepada pemohon yang identitasnya sudah diverifikasi.
            </p>
            {receipt ? (
              <ReceiptCard receipt={receipt} />
            ) : (
              <button
                className="btn secondary"
                onClick={async () => {
                  try {
                    setReceipt(await getServiceReceipt(record.id));
                  } catch (e) {
                    setError((e as Error).message);
                  }
                }}
              >
                Tampilkan bukti privat
              </button>
            )}
          </div>
          <h3>Riwayat tindak lanjut internal</h3>
          <ol className="service-timeline">
            {events.map((e) => (
              <li key={e.id}>
                <span className="timeline-dot" />
                <div>
                  <strong>
                    {e.event_type === "status"
                      ? e.status
                      : e.event_type === "assignment"
                        ? "Penugasan: " +
                          (e.assignee_name || "Belum ditugaskan")
                        : "Catatan tindak lanjut"}
                  </strong>
                  <small>
                    {new Date(e.created_at).toLocaleString("id-ID")}
                  </small>
                  {e.note && <p className="preserve">{e.note}</p>}
                </div>
              </li>
            ))}
          </ol>
        </div>
        <footer>
          <button className="btn secondary" onClick={close}>
            Tutup
          </button>
        </footer>
      </div>
    </div>
  );
}
