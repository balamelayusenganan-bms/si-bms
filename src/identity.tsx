import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  CreditCard,
  Printer,
  ShieldCheck,
  Users,
  X,
  GitBranch,
  Search,
} from "lucide-react";
import QRCode from "qrcode";
import { demo } from "./api";
import { rpc } from "./member-api";
import { type Entry, type Profile, safeUrl } from "./model";
import { bidang, bidangName } from "./adart";
import { KTA_MOTTO } from "./kta-brand";
import {
  boardGroup,
  duplicateReasons,
  eligibleDuplicate,
  eligibleMain,
  hierarchyUnits,
  normalizedName,
  type BoardGroup,
} from "./identity-model";
type Archive = {
  duplicate_id: string;
  canonical_id: string;
  duplicate_title: string;
  canonical_title: string;
  canonical_number: string;
  canonical_status: string;
  reason: string;
  archived_at: string;
};
type ArchiveEvent = {
  id: string;
  duplicate_title: string;
  canonical_title: string;
  canonical_number: string;
  action: string;
  reason: string;
  created_at: string;
};
const errorText = (e: unknown) => (e instanceof Error ? e.message : String(e));
export function DuplicatePanel({
  records,
  refresh,
  onArchives,
}: {
  records: Entry[];
  refresh: () => Promise<void>;
  onArchives: (ids: string[]) => void;
}) {
  const [archives, A] = useState<Archive[] | null>(null),
    [history, H] = useState<ArchiveEvent[]>([]),
    [selected, S] = useState(""),
    [main, M] = useState(""),
    [reason, R] = useState(""),
    [search, Q] = useState(""),
    [busy, B] = useState(false),
    [error, E] = useState(""),
    [success, O] = useState(""),
    [manual, Manual] = useState(false),
    [expanded, Expanded] = useState(false);
  const lock = useRef(false);
  const load = async () => {
    if (demo) return;
    try {
      const [rows, events] = await Promise.all([
        rpc<Archive[]>("bms_duplicate_list_v221"),
        rpc<ArchiveEvent[]>("bms_duplicate_history_v221"),
      ]);
      A(rows);
      H(events);
      onArchives(rows.map((r) => r.duplicate_id));
    } catch (e) {
      E("Arsip belum dapat dimuat. " + errorText(e));
    }
  };
  useEffect(() => {
    void load();
  }, []);
  const ids = new Set((archives || []).map((a) => a.duplicate_id));
  const active = useMemo(() => records.filter(eligibleMain), [records]);
  const candidates = records.filter(
    (e) => eligibleDuplicate(e) && !ids.has(e.id),
  );
  const matches = (e: Entry) =>
    active
      .map((a) => ({ a, why: duplicateReasons(e, a) }))
      .filter((x) => x.why.length)
      .sort((a, b) => b.why.length - a.why.length);
  // Suggestions are only evidence for admin review, not an automatic identity decision.
  const suggested = candidates
    .map((e) => ({ e, hits: matches(e) }))
    .filter((x) => x.hits.length);
  const applicant = candidates.find((e) => e.id === selected);
  const options = applicant ? matches(applicant) : [];
  const activeList = active.filter(
    (e) =>
      !search.trim() ||
      normalizedName(e.title + " " + e.member_number).includes(
        normalizedName(search),
      ) ||
      e.data.contact?.includes(search.trim()),
  );
  const select = (id: string, canonical = "") => {
    S(id);
    M(canonical);
    R("");
    Q("");
    Manual(false);
    O("");
    E("");
  };
  const act = async (
    action: "archive" | "restore",
    id: string,
    canonical?: string,
    why?: string,
  ) => {
    if (lock.current) return;
    lock.current = true;
    B(true);
    E("");
    O("");
    try {
      if (action === "archive")
        await rpc("bms_archive_duplicate_v221", {
          p_duplicate: id,
          p_canonical: canonical,
          p_reason: why,
        });
      else
        await rpc("bms_restore_duplicate_v221", {
          p_duplicate: id,
          p_reason: why,
        });
      O(
        action === "archive"
          ? "Pengajuan berhasil diarsipkan. Data Bala utama tetap utuh."
          : "Arsip dipulihkan ke Menunggu verifikasi.",
      );
      S("");
      M("");
      R("");
      await load();
      try {
        await refresh();
      } catch {
        E(
          "Tindakan tersimpan, tetapi daftar belum diperbarui. Klik Muat ulang.",
        );
      }
    } catch (e) {
      E(errorText(e));
    } finally {
      B(false);
      lock.current = false;
    }
  };
  return (
    <section className="panel mp-stack identity-panel">
      <div className="identity-head">
        <div>
          <h2>Manajemen duplikasi anggota</h2>
          <p className="muted">Satu Bala, satu identitas, satu nomor KTA.</p>
        </div>
        <button
          className="btn secondary"
          aria-expanded={expanded}
          onClick={() => Expanded((x) => !x)}
        >
          {expanded ? "Tutup pengelolaan" : "Kelola duplikasi"}
        </button>
      </div>
      {demo ? (
        <p className="notice">
          Mode demo: arsip permanen memerlukan migrasi Supabase 2.2.1.
        </p>
      ) : (
        <>
          <div className="identity-counts">
            <div>
              <strong>{suggested.length}</strong>
              <span>Pengajuan perlu ditinjau</span>
            </div>
            <div>
              <strong>{archives?.length ?? "—"}</strong>
              <span>Arsip duplikat</span>
            </div>
          </div>
          {expanded && (
            <>
              <p>
                Arsip tidak ditampilkan di daftar utama Keanggotaan. Kesamaan
                nama, HP, atau email hanya indikasi; satu nomor dapat digunakan
                keluarga. Konfirmasi identitas sebelum mengarsipkan. Hanya
                pengajuan belum pernah memiliki nomor/KTA yang dapat diarsipkan.
              </p>
              <div aria-live="polite">
                {(error || success || busy) && (
                  <div className="eng-toast">
                    {error && (
                      <p className="error" role="alert">
                        {error}
                      </p>
                    )}
                    {success && (
                      <p className="notice" role="status">
                        {success}
                      </p>
                    )}
                    {busy && <p role="status">Memproses…</p>}
                    {!busy && (
                      <button
                        className="btn secondary"
                        onClick={() => {
                          E("");
                          O("");
                        }}
                      >
                        Tutup pesan
                      </button>
                    )}
                  </div>
                )}
              </div>
              <button
                className="btn secondary"
                disabled={busy}
                onClick={() => {
                  E("");
                  void load();
                  void refresh().catch((e) => E(errorText(e)));
                }}
              >
                Muat ulang daftar
              </button>
              {archives === null ? (
                <p className="muted">
                  Arsip belum tersedia. Periksa migrasi atau koneksi.
                </p>
              ) : (
                <>
                  <h3>Indikasi duplikasi</h3>
                  {!suggested.length ? (
                    <p className="muted">
                      Belum ada kesamaan dengan Bala aktif.
                    </p>
                  ) : (
                    <div className="identity-suggestions">
                      {suggested.map(({ e, hits }) => (
                        <article className="mp-request" key={e.id}>
                          <div className="identity-head">
                            <div>
                              <strong>{e.title}</strong>
                              <p>
                                {e.status} ·{" "}
                                {e.data.contact || "Kontak belum diisi"}
                              </p>
                            </div>
                            <button
                              className="btn secondary"
                              onClick={() =>
                                select(
                                  e.id,
                                  hits.length === 1 ? hits[0].a.id : "",
                                )
                              }
                            >
                              Tinjau
                            </button>
                          </div>
                          {hits.slice(0, 4).map(({ a, why }) => (
                            <div className="identity-match" key={a.id}>
                              <strong>
                                {a.title} · {a.member_number}
                              </strong>
                              <small>{why.join(" · ")}</small>
                            </div>
                          ))}
                          {hits.length > 4 && (
                            <small>+ {hits.length - 4} kecocokan lainnya</small>
                          )}
                        </article>
                      ))}
                    </div>
                  )}
                  <div className="eng-form">
                    <h3>Arsipkan pengajuan yang benar-benar ganda</h3>
                    <label className="eng-field">
                      <strong>Pengajuan duplikat (belum bernomor)</strong>
                      <select
                        value={selected}
                        onChange={(e) => select(e.target.value)}
                        disabled={busy}
                      >
                        <option value="">Pilih pengajuan</option>
                        {candidates.map((e) => (
                          <option key={e.id} value={e.id}>
                            {e.title} · {e.status} · {e.data.contact}
                          </option>
                        ))}
                      </select>
                    </label>
                    {applicant && (
                      <>
                        <div className="identity-compare">
                          <strong>Data yang diarsipkan</strong>
                          <p>{applicant.title}</p>
                          <small>
                            {applicant.data.contact || "—"} ·{" "}
                            {applicant.data.email || "—"} ·{" "}
                            {applicant.data.domicile || "—"}
                          </small>
                        </div>
                        <label className="eng-field">
                          <strong>Bala aktif yang dipertahankan</strong>
                          <select
                            value={main}
                            onChange={(e) => M(e.target.value)}
                            disabled={busy}
                          >
                            <option value="">Pilih data utama</option>
                            {(manual || !options.length
                              ? activeList.map((a) => ({
                                  a,
                                  why: duplicateReasons(applicant, a),
                                }))
                              : options
                            ).map(({ a, why }) => (
                              <option key={a.id} value={a.id}>
                                {a.title} · {a.member_number}
                                {why.length ? " · " + why.join(", ") : ""}
                              </option>
                            ))}
                          </select>
                        </label>
                        <label>
                          <input
                            type="checkbox"
                            checked={manual}
                            onChange={(e) => {
                              Manual(e.target.checked);
                              M("");
                            }}
                          />{" "}
                          Tampilkan semua Bala aktif (jika nama berbeda)
                        </label>
                        {(manual || !options.length) && (
                          <label className="eng-field">
                            <strong>Cari Bala aktif</strong>
                            <input
                              value={search}
                              onChange={(e) => {
                                Q(e.target.value);
                                M("");
                              }}
                              placeholder="Nama atau nomor KTA"
                            />
                          </label>
                        )}
                        {active.find((e) => e.id === main) && (
                          <div className="identity-compare">
                            <strong>Data utama yang dipertahankan</strong>
                            <p>
                              {active.find((e) => e.id === main)!.title} ·{" "}
                              {active.find((e) => e.id === main)!.member_number}
                            </p>
                            <small>
                              {active.find((e) => e.id === main)!.data
                                .contact || "—"}{" "}
                              ·{" "}
                              {active.find((e) => e.id === main)!.data.email ||
                                "—"}{" "}
                              ·{" "}
                              {active.find((e) => e.id === main)!.data
                                .domicile || "—"}
                            </small>
                          </div>
                        )}
                        <label className="eng-field">
                          <strong>Alasan verifikasi identitas</strong>
                          <textarea
                            value={reason}
                            onChange={(e) => R(e.target.value)}
                            maxLength={2000}
                            placeholder="Identitas dikonfirmasi sama; pendaftaran ulang."
                          />
                        </label>
                        <button
                          className="btn primary"
                          disabled={busy || !main || !reason.trim()}
                          onClick={() => {
                            if (
                              window.confirm(
                                "Pastikan kedua rekaman adalah orang yang sama. Pengajuan kedua akan ditolak dan diarsipkan; data utama tidak berubah.",
                              )
                            )
                              void act(
                                "archive",
                                selected,
                                main,
                                reason.trim(),
                              );
                          }}
                        >
                          Arsipkan duplikat
                        </button>
                      </>
                    )}
                  </div>
                  <h3>Arsip duplikat</h3>
                  {!archives.length ? (
                    <p className="muted">Belum ada arsip duplikat.</p>
                  ) : (
                    <div className="mp-table">
                      <table>
                        <thead>
                          <tr>
                            <th>Pengajuan</th>
                            <th>Data utama</th>
                            <th>Alasan</th>
                            <th>Tindakan</th>
                          </tr>
                        </thead>
                        <tbody>
                          {archives.map((a) => (
                            <tr key={a.duplicate_id}>
                              <td>
                                {a.duplicate_title}
                                <small>
                                  Diarsipkan{" "}
                                  {new Date(a.archived_at).toLocaleDateString(
                                    "id-ID",
                                  )}
                                </small>
                              </td>
                              <td>
                                {a.canonical_title}
                                <small>
                                  {a.canonical_number} · {a.canonical_status}
                                </small>
                              </td>
                              <td>{a.reason}</td>
                              <td>
                                <button
                                  className="btn secondary"
                                  disabled={busy}
                                  onClick={() => {
                                    const why = window.prompt(
                                      "Tuliskan alasan pemulihan pengajuan duplikat:",
                                    );
                                    if (why?.trim())
                                      void act(
                                        "restore",
                                        a.duplicate_id,
                                        undefined,
                                        why.trim(),
                                      );
                                  }}
                                >
                                  Pulihkan pengajuan
                                </button>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                  <details className="identity-history">
                    <summary>
                      Riwayat arsip dan pemulihan ({history.length})
                    </summary>
                    {history.length ? (
                      <div className="mp-table">
                        <table>
                          <thead>
                            <tr>
                              <th>Pengajuan</th>
                              <th>Tindakan</th>
                              <th>Data utama</th>
                              <th>Catatan</th>
                            </tr>
                          </thead>
                          <tbody>
                            {history.map((e) => (
                              <tr key={e.id}>
                                <td>{e.duplicate_title}</td>
                                <td>
                                  {e.action}
                                  <small>
                                    {new Date(e.created_at).toLocaleString(
                                      "id-ID",
                                      { timeZone: "Asia/Pontianak" },
                                    )}
                                  </small>
                                </td>
                                <td>
                                  {e.canonical_title}
                                  <small>{e.canonical_number}</small>
                                </td>
                                <td>{e.reason}</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    ) : (
                      <p>Belum ada riwayat.</p>
                    )}
                  </details>
                </>
              )}
            </>
          )}
        </>
      )}
    </section>
  );
}
const groupLabels: Record<BoardGroup, string> = {
  kehormatan: "Dewan Sesepuh Kehormatan",
  pembina: "Dewan Pembina",
  pakar: "Dewan Pakar",
  ketua: "Ketua",
  wakil: "Wakil Ketua",
  sekretaris: "Sekretariat",
  bendahara: "Bendahara",
  bidang: "Bidang organisasi",
  lain: "Jabatan lainnya",
};
function BoardNode({
  title,
  rows,
  primary = false,
}: {
  title: string;
  rows: Entry[];
  primary?: boolean;
}) {
  return (
    <article className={"hier-node " + (primary ? "hier-primary" : "")}>
      <h3>{title}</h3>
      {rows.length ? (
        rows.map((e) => (
          <div className="hier-person" key={e.id}>
            <strong>{e.title}</strong>
            <span>{e.data.position || "Jabatan belum ditentukan"}</span>
            {(e.data.start || e.data.end) && (
              <small>
                {[e.data.start, e.data.end].filter(Boolean).join(" – ")}
              </small>
            )}
          </div>
        ))
      ) : (
        <p className="muted">Belum dipublikasikan</p>
      )}
    </article>
  );
}
export function PublicHierarchy({ rows }: { rows: Entry[] }) {
  const groups = hierarchyUnits(rows);
  const [unit, U] = useState(""),
    [mode, V] = useState("diagram");
  const current = groups.find(([name]) => name === unit) || groups[0];
  if (!current) return <p>Struktur resmi belum diterbitkan.</p>;
  const list = current[1],
    by = (g: BoardGroup) => list.filter((x) => boardGroup(x) === g);
  const fieldRows = by("bidang"),
    other = by("lain");
  return (
    <div className="hierarchy" aria-label="Struktur kepengurusan publik">
      <div className="identity-head hier-toolbar">
        <div>
          <strong>{current[0]}</strong>
          <p className="muted">{list.length} data jabatan dipublikasikan</p>
        </div>
        <div className="mp-actions">
          {groups.length > 1 && (
            <label>
              Unit{" "}
              <select value={current[0]} onChange={(e) => U(e.target.value)}>
                {groups.map(([name]) => (
                  <option key={name}>{name}</option>
                ))}
              </select>
            </label>
          )}
          <button
            className={"btn " + (mode === "diagram" ? "primary" : "secondary")}
            aria-pressed={mode === "diagram"}
            onClick={() => V("diagram")}
          >
            <GitBranch size={16} /> Diagram
          </button>
          <button
            className={"btn " + (mode === "list" ? "primary" : "secondary")}
            aria-pressed={mode === "list"}
            onClick={() => V("list")}
          >
            <Users size={16} /> Daftar
          </button>
        </div>
      </div>
      {mode === "list" ? (
        <div className="board-grid">
          {list.map((e) => (
            <BoardNode
              key={e.id}
              title={e.data.position || "Jabatan"}
              rows={[e]}
            />
          ))}
        </div>
      ) : (
        <>
          <div className="hier-dewan">
            <div className="hier-label">Dewan · Pembinaan dan pertimbangan</div>
            <div className="hier-grid">
              {(["kehormatan", "pembina", "pakar"] as BoardGroup[]).map((g) => (
                <BoardNode title={groupLabels[g]} rows={by(g)} key={g} />
              ))}
            </div>
          </div>
          <div className="hier-advisory">
            <span>Hubungan pembinaan / pertimbangan</span>
          </div>
          <div className="hier-center">
            <BoardNode title="Ketua" rows={by("ketua")} primary />
          </div>
          <div className="hier-connector" aria-hidden="true" />
          <div className="hier-grid hier-executive">
            {(["wakil", "sekretaris", "bendahara"] as BoardGroup[]).map((g) => (
              <BoardNode title={groupLabels[g]} rows={by(g)} key={g} />
            ))}
          </div>
          <div className="hier-connector" aria-hidden="true" />
          <div className="hier-field">
            <div className="hier-label">Bidang organisasi · AD/ART</div>
            <div className="hier-grid fields">
              {bidang.map(([code, name]) => (
                <BoardNode
                  key={code}
                  title={name}
                  rows={fieldRows.filter((e) => e.data.bidang === code)}
                />
              ))}
            </div>
          </div>
          {!!other.length && (
            <div className="hier-other">
              <h3>Jabatan lainnya</h3>
              <p className="muted">
                Jabatan ini belum memiliki klasifikasi diagram yang pasti.
              </p>
              <div className="hier-grid">
                {other.map((e) => (
                  <BoardNode
                    key={e.id}
                    title={e.data.position || "Jabatan"}
                    rows={[e]}
                  />
                ))}
              </div>
            </div>
          )}
          <p className="muted hier-foot">
            Diagram pengelompokan jabatan sesuai nomenklatur SI-BMS. Nama hanya
            muncul jika pengurus aktif dan diizinkan tampil publik. Garis
            menjelaskan kelompok koordinasi; bukan penetapan kewenangan baru.
          </p>
        </>
      )}
    </div>
  );
}
export function IdentityCardModal({
  member,
  profile,
  unit,
  board,
  onClose,
}: {
  member: Entry;
  profile: Profile;
  unit: string;
  board?: Entry;
  onClose: () => void;
}) {
  const [qr, Q] = useState(""),
    [error, E] = useState(""),
    [photo, P] = useState("");
  const link = member.verification_token
    ? location.href.split("#")[0] + "#verify/" + member.verification_token
    : "";
  useEffect(() => {
    let alive = true;
    if (link)
      QRCode.toDataURL(link, {
        width: 450,
        margin: 4,
        errorCorrectionLevel: "M",
      })
        .then((url) => {
          if (alive) Q(url);
        })
        .catch((e) => {
          if (alive) E(errorText(e));
        });
    return () => {
      alive = false;
    };
  }, [link]);
  const logo = safeUrl(profile.logo),
    name = member.title,
    initials = name
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((w) => w[0]?.toUpperCase())
      .join("");
  const fileInput = async (file?: File) => {
    if (!file) {
      P("");
      return;
    }
    if (
      !["image/png", "image/jpeg", "image/webp"].includes(file.type) ||
      file.size > 5 * 1024 * 1024
    ) {
      E("Pilih foto PNG, JPG atau WebP maksimal 5 MB.");
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      P(String(reader.result));
      E("");
    };
    reader.onerror = () => E("Foto tidak dapat dibaca.");
    reader.readAsDataURL(file);
  };
  const type = board ? "PENGURUS" : "BALA";
  const term =
    board && [board.data.start, board.data.end].filter(Boolean).join(" – ");
  return (
    <div className="modal-backdrop print-modal id-print-modal">
      <div
        className="modal print-container"
        role="dialog"
        aria-modal="true"
        aria-label={board ? "ID card pengurus" : "ID card Bala"}
      >
        <header className="no-print">
          <h2>ID card {board ? "pengurus" : "Bala"}</h2>
          <button className="icon-btn" onClick={onClose} aria-label="Tutup">
            <X />
          </button>
        </header>
        <div className="modal-fields">
          <p className="notice no-print">
            Ukuran cetak 54 × 86 mm, dua sisi. ID card tambahan untuk pengenal;
            nomor dan QR KTA tetap sama. QR memeriksa status keanggotaan, bukan
            keabsahan jabatan atau foto.
          </p>
          <label className="no-print eng-field">
            <strong>
              Foto untuk cetak (opsional, hanya pada perangkat ini)
            </strong>
            <input
              type="file"
              accept="image/png,image/jpeg,image/webp"
              onChange={(e) => void fileInput(e.target.files?.[0])}
            />
            <small>
              Gunakan foto yang benar dan telah disetujui. Foto tidak diunggah
              atau disimpan di server.
            </small>
          </label>
          {error && (
            <p className="error no-print" role="alert">
              {error}
            </p>
          )}
          <div className="print-sheet identity-sheet">
            <div className="id-piece">
              <span className="no-print id-side-label">DEPAN</span>
              <div className="id-card id-front">
                <div className="id-accent" />
                <div className="id-brand">
                  {logo ? (
                    <img src={logo} alt="Logo BMS" />
                  ) : (
                    <span className="id-mark">BMS</span>
                  )}
                  <div>
                    BALA MELAYU
                    <br />
                    SENGANAN
                  </div>
                </div>
                <div className="id-type">
                  ID CARD · {type}
                  {demo ? " · DEMO" : ""}
                </div>
                <div className="id-portrait">
                  {photo ? (
                    <img src={photo} alt="Foto untuk cetak" />
                  ) : (
                    <span>{initials}</span>
                  )}
                </div>
                <div
                  className="id-name"
                  style={{
                    fontSize:
                      name.length > 95
                        ? 8
                        : name.length > 62
                          ? 9.5
                          : name.length > 35
                            ? 11
                            : 13,
                  }}
                >
                  {name}
                </div>
                <div
                  className="id-office"
                  style={{
                    fontSize:
                      (board?.data.position?.length || 0) > 65 ? 7.5 : 9.4,
                  }}
                >
                  {board
                    ? board.data.position
                    : member.data.memberType || "Bala aktif"}
                </div>
                {board?.data.bidang && (
                  <div className="id-field">
                    {bidangName(board.data.bidang)}
                  </div>
                )}
                <div className="id-number">
                  <small>NO. ANGGOTA</small>
                  <strong>{member.member_number || "—"}</strong>
                </div>
                <div className="id-unit">{unit || "Unit belum ditentukan"}</div>
                <div className="id-bottom">{KTA_MOTTO}</div>
              </div>
            </div>
            <div className="id-piece">
              <span className="no-print id-side-label">BELAKANG</span>
              <div className="id-card id-back">
                <div className="id-accent" />
                <div className="id-back-title">BALA MELAYU SENGANAN</div>
                <div className="id-back-sub">IDENTITAS ORGANISASI</div>
                <div className="id-qr">
                  {qr ? (
                    <img src={qr} alt="QR verifikasi keanggotaan" />
                  ) : (
                    <span>Menyiapkan QR…</span>
                  )}
                </div>
                <strong className="id-scan">PINDAI UNTUK VERIFIKASI</strong>
                <p>QR memeriksa keabsahan status keanggotaan Bala.</p>
                <div className="id-back-meta">
                  <small>Nomor KTA</small>
                  <strong>{member.member_number || "—"}</strong>
                  {board && (
                    <>
                      <small>Masa bakti tercatat</small>
                      <strong>{term || "Belum diisi"}</strong>
                    </>
                  )}
                </div>
                <p className="id-back-note">
                  Bukan kartu identitas pemerintah. Gunakan sesuai ketentuan
                  organisasi.{board ? " Keabsahan jabatan mengikuti SK." : ""}
                </p>
                <div className="id-bottom">{KTA_MOTTO}</div>
              </div>
            </div>
          </div>
        </div>
        <footer className="no-print">
          <button className="btn secondary" onClick={onClose}>
            Tutup
          </button>
          <button
            className="btn primary"
            onClick={() => window.print()}
            disabled={!qr || !member.member_number || member.status !== "Aktif"}
          >
            <Printer size={16} /> Cetak / Simpan PDF
          </button>
        </footer>
      </div>
    </div>
  );
}
