import React, { useEffect, useRef, useState } from "react";
import QRCode from "qrcode";
import { KTA_MOTTO } from "./kta-brand";
import {
  X,
  Printer,
  Download,
  Upload,
  Trash2,
  ShieldCheck,
  FileText,
  CheckCircle2,
} from "lucide-react";
import {
  Entry,
  Profile,
  Output,
  Role,
  Verification,
  templateNames,
  templateFor,
  safeUrl,
  readableDate,
  rupiah,
  maskName,
} from "./model";
import {
  demo,
  captchaSiteKey,
  verifyMember,
  listFiles,
  uploadFile,
  downloadFile,
  removeFile,
  Attachment,
  getOutputs,
  uploadPublicImage,
} from "./api";
export function UploadImage({
  folder,
  onChange,
}: {
  folder: "logo" | "media";
  onChange: (url: string) => void;
}) {
  const [busy, B] = useState(false),
    [err, E] = useState("");
  return (
    <div className="upload-inline">
      <div className="upload-label">
        <Upload size={15} /> {busy ? "Mengunggah…" : "Unggah JPEG/PNG/WebP"}
        <input
          type="file"
          aria-label={
            folder === "logo" ? "Unggah logo resmi" : "Unggah foto publik"
          }
          accept="image/jpeg,image/png,image/webp"
          disabled={busy}
          onChange={async (e) => {
            const f = e.target.files?.[0];
            if (!f) return;
            B(true);
            E("");
            try {
              onChange(await uploadPublicImage(f, folder));
            } catch (err) {
              E((err as Error).message);
            } finally {
              B(false);
            }
          }}
        />
      </div>
      <small>
        Foto dapat diakses publik sejak diunggah. Jangan unggah dokumen pribadi.
      </small>
      {err && <div className="error">{err}</div>}
    </div>
  );
}
export function AttachmentModal({
  entry,
  onClose,
  readOnly = false,
  protectDelete = false,
}: {
  entry: Entry;
  onClose: () => void;
  readOnly?: boolean;
  protectDelete?: boolean;
}) {
  const [files, F] = useState<Attachment[]>([]),
    [busy, B] = useState(false),
    [err, E] = useState(""),
    [pick, P] = useState<File | null>(null);
  const load = async () => {
    try {
      F(await listFiles(entry));
    } catch (err) {
      E((err as Error).message);
    }
  };
  useEffect(() => {
    void load();
  }, [entry.id]);
  return (
    <div className="modal-backdrop">
      <div className="modal">
        <header>
          <h2>Bukti & lampiran</h2>
          <button className="icon-btn" onClick={onClose} aria-label="Tutup">
            <X />
          </button>
        </header>
        <div className="modal-fields">
          <strong>{entry.title}</strong>
          <p className="muted">
            {demo
              ? "Simulasi penyimpanan lokal, maksimal 1 MB."
              : "Penyimpanan privat sesuai hak akses modul. Maksimal 6 MB."}
          </p>
          {err && <div className="error">{err}</div>}
          {!readOnly && (
            <>
              <input
                aria-label="Pilih lampiran"
                type="file"
                accept=".pdf,.png,.jpg,.jpeg,.webp,.docx,.xlsx"
                onChange={(e) => P(e.target.files?.[0] || null)}
              />
              <button
                className="btn primary"
                disabled={busy || !pick}
                onClick={async () => {
                  if (!pick) return;
                  B(true);
                  E("");
                  try {
                    await uploadFile(entry, pick);
                    P(null);
                    await load();
                  } catch (e) {
                    E((e as Error).message);
                  } finally {
                    B(false);
                  }
                }}
              >
                <Upload size={16} /> {busy ? "Memproses…" : "Unggah lampiran"}
              </button>
            </>
          )}
          {files.length ? (
            files.map((f) => (
              <div className="attachment-row" key={f.name}>
                <div>
                  <strong>{f.display}</strong>
                  <small>{Math.ceil(f.size / 1024)} KB</small>
                </div>
                <button
                  className="icon-btn"
                  title="Unduh lampiran"
                  onClick={async () => {
                    try {
                      const href = await downloadFile(entry, f);
                      const a = document.createElement("a");
                      a.href = href;
                      a.download = f.display;
                      a.click();
                    } catch (e) {
                      E((e as Error).message);
                    }
                  }}
                >
                  <Download size={17} />
                </button>
                {!readOnly && !protectDelete && (
                  <button
                    className="icon-btn danger"
                    title="Hapus lampiran"
                    disabled={busy}
                    onClick={async () => {
                      if (!confirm("Hapus lampiran ini?")) return;
                      B(true);
                      try {
                        await removeFile(entry, f);
                        await load();
                      } catch (e) {
                        E((e as Error).message);
                      } finally {
                        B(false);
                      }
                    }}
                  >
                    <Trash2 size={17} />
                  </button>
                )}
              </div>
            ))
          ) : (
            <div className="empty">Belum ada lampiran.</div>
          )}
        </div>
        <footer>
          <button className="btn secondary" onClick={onClose}>
            Tutup
          </button>
        </footer>
      </div>
    </div>
  );
}
export function KtaModal({
  entry,
  profile,
  unit,
  onClose,
}: {
  entry: Entry;
  profile: Profile;
  unit: string;
  onClose: () => void;
}) {
  const [qr, Q] = useState(""),
    [err, E] = useState("");
  const link = entry.verification_token
    ? location.href.split("#")[0] + "#verify/" + entry.verification_token
    : "";
  useEffect(() => {
    if (link)
      QRCode.toDataURL(link, {
        width: 240,
        margin: 1,
        errorCorrectionLevel: "M",
      })
        .then(Q)
        .catch((e) => E(e.message));
  }, [link]);
  return (
    <div className="modal-backdrop print-modal">
      <div className="modal print-container">
        <header className="no-print">
          <h2>Kartu tanda anggota</h2>
          <button className="icon-btn" onClick={onClose} aria-label="Tutup">
            <X />
          </button>
        </header>
        <div className="modal-fields">
          {!link ? (
            <div className="error">Nomor atau token KTA belum tersedia.</div>
          ) : (
            <>
              <div className="notice no-print">
                {demo
                  ? "QR demo hanya dapat diverifikasi pada browser yang sama."
                  : "QR memvalidasi status aktif pada basis data. Tidak menampilkan kontak atau domisili."}
              </div>
              {err && <div className="error">{err}</div>}
              <div className="print-sheet card-sheet">
                <div className="kta">
                  <div className="kta-top">
                    {safeUrl(profile.logo) ? (
                      <img src={safeUrl(profile.logo)} alt="Logo BMS" />
                    ) : (
                      <div className="kta-mark">BMS</div>
                    )}
                    <div>
                      <strong>BALA MELAYU SENGANAN</strong>
                      <span>KARTU TANDA ANGGOTA {demo ? "· DEMO" : ""}</span>
                      <span className="kta-motto">{KTA_MOTTO}</span>
                    </div>
                  </div>
                  <div className="kta-body">
                    <div>
                      <div className="id-label">NAMA ANGGOTA</div>
                      <h2>{entry.title}</h2>
                      <div className="id-label">NOMOR ANGGOTA</div>
                      <strong>{entry.member_number || "—"}</strong>
                      <div className="id-label">UNIT ORGANISASI</div>
                      <div>{unit || "Belum ditentukan"}</div>
                    </div>
                    {qr && (
                      <img className="qr" src={qr} alt="QR verifikasi KTA" />
                    )}
                  </div>
                  <div className="kta-foot">
                    Status aktif · Pindai QR untuk memeriksa keabsahan
                  </div>
                </div>
              </div>
              <button
                className="btn secondary no-print"
                onClick={() =>
                  window.open(link, "_blank", "noopener,noreferrer")
                }
              >
                Uji halaman verifikasi <ShieldCheck size={16} />
              </button>
            </>
          )}
        </div>
        <footer className="no-print">
          <button className="btn secondary" onClick={onClose}>
            Tutup
          </button>
          <button
            className="btn primary"
            disabled={!qr || !link}
            onClick={() => window.print()}
          >
            <Printer size={16} /> Cetak / PDF
          </button>
        </footer>
      </div>
    </div>
  );
}
export function VerifyView({ token }: { token: string }) {
  const [data, D] = useState<Verification | null>(null),
    [loading, L] = useState(true),
    [err, E] = useState("");
  useEffect(() => {
    L(true);
    E("");
    verifyMember(token)
      .then(D)
      .catch((e) => E(e.message))
      .finally(() => L(false));
  }, [token]);
  return (
    <div className="panel verify-panel">
      {loading ? (
        <p>Memeriksa status kartu…</p>
      ) : err ? (
        <div className="error">Verifikasi tidak dapat dijalankan. {err}</div>
      ) : data ? (
        <>
          <CheckCircle2 size={44} color="#198754" />
          <h2>Keanggotaan aktif</h2>
          <p>Nomor anggota cocok dengan daftar keanggotaan.</p>
          <dl>
            <dt>Nomor anggota</dt>
            <dd>{data.number}</dd>
            <dt>Inisial</dt>
            <dd>{data.initials}</dd>
            <dt>Unit</dt>
            <dd>{data.unit || "—"}</dd>
          </dl>
        </>
      ) : (
        <>
          <ShieldCheck size={38} />
          <h2>Kartu tidak valid atau sudah nonaktif</h2>
          <p>Hubungi pengurus untuk konfirmasi.</p>
        </>
      )}
      {demo && (
        <div className="notice">
          Mode simulasi; bukan verifikasi keanggotaan resmi.
        </div>
      )}
    </div>
  );
}
function Row({ label, value }: { label: string; value: unknown }) {
  return (
    <tr>
      <th>{label}</th>
      <td className="preserve">{String(value || "—")}</td>
    </tr>
  );
}
export function OutputModal({
  output,
  onClose,
}: {
  output: Output;
  onClose: () => void;
}) {
  const { source: s, related, profile: p, unit } = output.snapshot,
    d = s.data,
    template = output.template;
  const activities = related.filter((x) => x.kind === "activity"),
    finance = related.filter(
      (x) => x.kind === "finance" && x.status === "Tercatat",
    );
  const total = (direction: string) =>
    finance
      .filter((x) => x.data.direction === direction)
      .reduce((n, x) => n + Number(x.data.amount || 0), 0);
  return (
    <div className="modal-backdrop print-modal">
      <div className="modal print-container wide">
        <header className="no-print">
          <h2>Pratinjau dokumen</h2>
          <button className="icon-btn" onClick={onClose} aria-label="Tutup">
            <X />
          </button>
        </header>
        <div className="modal-fields">
          <div className="notice no-print">
            Draf dari snapshot data. Nomor register internal, bukan nomor surat
            resmi. Periksa dan tandatangani sesuai AD/ART dan kewenangan.
          </div>
          <article className="print-sheet letter-paper">
            <div className="letterhead">
              {safeUrl(p.logo) && <img src={safeUrl(p.logo)} alt="Logo BMS" />}
              <div>
                <h2>BALA MELAYU SENGANAN</h2>
                <p>{p.address || "Alamat sekretariat belum diisi"}</p>
                {p.contact && <p>{p.contact}</p>}
              </div>
            </div>
            <div className="doc-title">
              <div className="draft-label">
                DRAF · BELUM DISAHKAN{demo ? " · DEMO" : ""}
              </div>
              <h2>{templateNames[template].toUpperCase()}</h2>
              <p>Register: {output.number}</p>
            </div>
            <table className="doc-table">
              <tbody>
                <Row
                  label={
                    template === "member" ? "Nama anggota" : "Nama / judul"
                  }
                  value={s.title}
                />
                <Row label="Status data sumber" value={s.status} />
                {unit && <Row label="Unit" value={unit} />}
                {template === "member" ? (
                  <>
                    <Row label="Nomor anggota" value={s.member_number} />
                    <Row
                      label="Keterangan"
                      value="Tercatat sebagai anggota aktif berdasarkan snapshot register."
                    />
                  </>
                ) : template === "letter" ? (
                  <>
                    <Row label="Jenis surat" value={d.direction} />
                    <Row label="Nomor surat" value={d.number} />
                    <Row label="Tanggal" value={readableDate(d.date)} />
                    <Row label="Asal / tujuan" value={d.party} />
                    <Row label="Uraian" value={d.description} />
                  </>
                ) : template === "meeting" ? (
                  <>
                    <Row label="Tanggal" value={readableDate(d.date)} />
                    <Row label="Tempat" value={d.place} />
                    <Row label="Peserta" value={d.attendees} />
                    <Row label="Notulen dan keputusan" value={d.minutes} />
                  </>
                ) : template === "activity" ? (
                  <>
                    <Row label="Tanggal" value={readableDate(d.date)} />
                    <Row label="Lokasi" value={d.place} />
                    <Row label="Penanggung jawab" value={d.owner} />
                    <Row label="Uraian" value={d.description} />
                    <Row label="Hasil / capaian" value={d.result} />
                  </>
                ) : template === "finance" ? (
                  <>
                    <Row label="Tanggal" value={readableDate(d.date)} />
                    <Row label="Jenis transaksi" value={d.direction} />
                    <Row label="Jumlah" value={rupiah(Number(d.amount || 0))} />
                    <Row label="Nomor bukti" value={d.reference} />
                    <Row label="Uraian" value={d.description} />
                  </>
                ) : (
                  <>
                    <Row label="Tahun" value={d.year} />
                    <Row label="Penanggung jawab" value={d.owner} />
                    <Row label="Target" value={d.target} />
                    <Row
                      label="Rencana anggaran"
                      value={rupiah(Number(d.budget || 0))}
                    />
                  </>
                )}
              </tbody>
            </table>
            {template === "program" && (
              <>
                <h3>Realisasi kegiatan</h3>
                <table className="doc-table">
                  <thead>
                    <tr>
                      <th>Kegiatan</th>
                      <th>Status</th>
                      <th>Hasil</th>
                    </tr>
                  </thead>
                  <tbody>
                    {activities.length ? (
                      activities.map((x) => (
                        <tr key={x.id}>
                          <td>{x.title}</td>
                          <td>{x.status}</td>
                          <td>{x.data.result || "—"}</td>
                        </tr>
                      ))
                    ) : (
                      <tr>
                        <td colSpan={3}>Belum ada kegiatan terkait.</td>
                      </tr>
                    )}
                  </tbody>
                </table>
                <h3>Rekap transaksi tercatat</h3>
                <table className="doc-table">
                  <thead>
                    <tr>
                      <th>Transaksi</th>
                      <th>Jenis</th>
                      <th>Nilai</th>
                    </tr>
                  </thead>
                  <tbody>
                    {finance.map((x) => (
                      <tr key={x.id}>
                        <td>{x.title}</td>
                        <td>{x.data.direction}</td>
                        <td>{rupiah(Number(x.data.amount || 0))}</td>
                      </tr>
                    ))}
                    <Row
                      label="Penerimaan"
                      value={rupiah(total("Penerimaan"))}
                    />
                    <Row
                      label="Pengeluaran"
                      value={rupiah(total("Pengeluaran"))}
                    />
                    <Row
                      label="Selisih penerimaan–pengeluaran"
                      value={rupiah(total("Penerimaan") - total("Pengeluaran"))}
                    />
                  </tbody>
                </table>
              </>
            )}
            <div className="signature">
              <p>
                {p.place || "[Tempat]"}, {readableDate(output.created_at)}
              </p>
              <p>{p.position || "[Jabatan pejabat yang berwenang]"}</p>
              <div className="sign-space" />
              <strong>{p.signatory || "[Nama pejabat yang berwenang]"}</strong>
              <p className="draft-label">
                Tanda tangan manual setelah verifikasi
              </p>
            </div>
          </article>
        </div>
        <footer className="no-print">
          <button className="btn secondary" onClick={onClose}>
            Tutup
          </button>
          <button className="btn primary" onClick={() => window.print()}>
            <Printer size={16} /> Cetak / PDF
          </button>
        </footer>
      </div>
    </div>
  );
}
export function OutputsView({ role }: { role: Role }) {
  const [outputs, O] = useState<Output[]>([]),
    [active, A] = useState<Output | null>(null),
    [err, E] = useState("");
  useEffect(() => {
    getOutputs()
      .then(O)
      .catch((e) => E(e.message));
  }, []);
  const visible = outputs.filter(
    (o) => templateFor(o.snapshot.source, role) === o.template,
  );
  return (
    <>
      <div className="heading-row">
        <div>
          <h1>Register dokumen otomatis</h1>
          <p>
            Snapshot draf yang pernah dibuat. Buat draf baru dari aksi pada
            modul sumber.
          </p>
        </div>
      </div>
      <div className="panel">
        {err && <div className="error">{err}</div>}
        {visible.length ? (
          <div className="table-scroll">
            <table>
              <thead>
                <tr>
                  <th>Register internal</th>
                  <th>Jenis dokumen</th>
                  <th>Sumber</th>
                  <th>Dibuat</th>
                  <th>Aksi</th>
                </tr>
              </thead>
              <tbody>
                {visible.map((o) => (
                  <tr key={o.id}>
                    <td>{o.number}</td>
                    <td>{templateNames[o.template]}</td>
                    <td>{o.snapshot.source.title}</td>
                    <td>{readableDate(o.created_at)}</td>
                    <td>
                      <button className="btn secondary" onClick={() => A(o)}>
                        <FileText size={15} /> Buka
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="empty">Belum ada dokumen otomatis.</div>
        )}
      </div>
      {active && <OutputModal output={active} onClose={() => A(null)} />}
    </>
  );
}
type Turnstile = {
  render: (container: HTMLElement, options: Record<string, unknown>) => string;
  remove: (id: string) => void;
};
declare global {
  interface Window {
    turnstile?: Turnstile;
  }
}
let loadCaptcha: Promise<void> | undefined;
export function Captcha({
  onToken,
  action = "bms_submit",
}: {
  onToken: (t: string) => void;
  action?: string;
}) {
  const ref = useRef<HTMLDivElement>(null),
    cb = useRef(onToken),
    [error, E] = useState("");
  cb.current = onToken;
  useEffect(() => {
    if (demo) return;
    if (!captchaSiteKey) {
      E("Verifikasi keamanan belum dikonfigurasi.");
      return;
    }
    let cancelled = false,
      id: string | undefined;
    if (!loadCaptcha)
      loadCaptcha = new Promise((resolve, reject) => {
        if (window.turnstile) {
          resolve();
          return;
        }
        const script = document.createElement("script");
        script.src =
          "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
        script.async = true;
        script.defer = true;
        script.onload = () => resolve();
        script.onerror = () =>
          reject(Error("Gagal memuat verifikasi keamanan."));
        document.head.appendChild(script);
      });
    loadCaptcha
      .then(() => {
        if (cancelled || !ref.current) return;
        if (!window.turnstile)
          throw Error("Verifikasi keamanan tidak tersedia.");
        id = window.turnstile.render(ref.current, {
          sitekey: captchaSiteKey,
          action,
          callback: (t: string) => cb.current(t),
          "expired-callback": () => cb.current(""),
          "error-callback": () => {
            cb.current("");
            E("Verifikasi gagal. Muat ulang halaman.");
          },
        });
      })
      .catch((e) => {
        if (!cancelled) E(e.message);
      });
    return () => {
      cancelled = true;
      if (id) window.turnstile?.remove(id);
      cb.current("");
    };
  }, [action]);
  return demo ? null : (
    <>
      <div ref={ref} />
      {error && <div className="error">{error}</div>}
    </>
  );
}
