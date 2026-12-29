import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  CreditCard,
  Download,
  Printer,
  RotateCw,
  Save,
  Trash2,
  X,
} from "lucide-react";
import { demo } from "./api";
import { type Entry, type Profile } from "./model";
import { bidang } from "./adart";
import { ownCardOffices } from "./member-api";
import { KTA_MOTTO } from "./kta-brand";
import { eligibleMain } from "./identity-model";
import {
  cardSubjects,
  cardOfficeLabel,
  selectedOffice,
  type CardOffice,
  filterSubjects,
  pagesOfCards,
  dragCrop,
  initialCrop,
  type Crop,
  type CardSubject,
} from "./card-model";
import {
  cropBlob,
  decodePhotoFile,
  drawCrop,
  loadPhotoImage,
  photoDataUrl,
  readIdentityPhoto,
  removeIdentityPhoto,
  saveIdentityPhoto,
} from "./identity-photo";
import {
  downloadCardImage,
  makeCardLogo,
  renderCardArtwork,
  type CardArtwork,
} from "./card-art";
const err = (e: unknown) => (e instanceof Error ? e.message : String(e));
const base = () => location.origin + location.pathname;
const isDemo = demo;
function Artwork({
  subject,
  art,
}: {
  subject: CardSubject;
  art?: CardArtwork;
}) {
  return (
    <div className="identity-pair">
      {(["front", "back"] as const).map((side, i) => (
        <div className="id-piece" key={side}>
          <span className="no-print id-side-label">
            {i === 0 ? "DEPAN" : "BELAKANG"}
          </span>
          {art ? (
            <img
              className="identity-art"
              src={art[side]}
              alt={`ID card ${subject.member.title} – ${i === 0 ? "depan" : "belakang"}`}
            />
          ) : (
            <div className="id-card id-placeholder">
              <strong>BALA MELAYU SENGANAN</strong>
              <p>{subject.member.title}</p>
              <p>{subject.member.member_number}</p>
              <span>Menyiapkan kartu…</span>
              <div className="id-bottom">{KTA_MOTTO}</div>
            </div>
          )}
        </div>
      ))}
    </div>
  );
}
export function IdentityCardModal({
  member,
  profile,
  unit,
  board,
  offices,
  own = false,
  onClose,
}: {
  member: Entry;
  profile: Profile;
  unit: string;
  board?: Entry;
  offices?: CardOffice[];
  own?: boolean;
  onClose: () => void;
}) {
  const [saved, setSaved] = useState(""),
    [loaded, setLoaded] = useState(false),
    [source, setSource] = useState<HTMLImageElement | null>(null),
    [crop, setCrop] = useState<Crop>(initialCrop),
    [busy, B] = useState(false),
    [message, M] = useState(""),
    [error, E] = useState(""),
    [art, A] = useState<CardArtwork>(),
    [artError, AE] = useState(""),
    [reload, R] = useState(0),
    [ownOffices, setOwnOffices] = useState<CardOffice[]>([]),
    [officeReady, setOfficeReady] = useState(!own),
    [officeError, setOfficeError] = useState(""),
    [officeChoice, setOfficeChoice] = useState(""),
    [officeReload, setOfficeReload] = useState(0),
    [renderedKey, setRenderedKey] = useState("");
  const canvas = useRef<HTMLCanvasElement>(null),
    drag = useRef<{ x: number; y: number } | null>(null),
    locked = useRef(false);
  const available = own ? ownOffices : offices || [];
  const office = board ? undefined : selectedOffice(available, officeChoice);
  const subject: CardSubject = {
    id: board?.id || member.id,
    member,
    board,
    office,
    unit: office?.unitName || unit,
  };
  const valid = eligibleMain(member);
  const artKey = JSON.stringify([member.id, member.title, member.member_number,
    member.verification_token, subject.unit, board?.id, board?.data.position,
    board?.data.bidang, board?.data.start, board?.data.end, office, profile.logo, saved]);
  const currentArt = officeReady && renderedKey === artKey ? art : undefined;
  useEffect(() => {
    if (!own) return;
    let active = true, inFlight = false;
    setOfficeReady(false);
    setOfficeError("");
    const refresh = async () => {
      if (inFlight) return;
      inFlight = true;
      try {
        const rows = await ownCardOffices(member);
        if (!Array.isArray(rows)) throw Error("Data jabatan tidak valid.");
        if (active) {
          setOwnOffices(rows);
          setOfficeReady(true);
          setOfficeError("");
        }
      } catch (e) {
        if (active) {
          setOfficeReady(false);
          setOfficeError("Jabatan belum dapat dimuat. Hubungi admin atau coba lagi. " + err(e));
        }
      } finally { inFlight = false; }
    };
    void refresh();
    const timer = window.setInterval(refresh, 15000);
    window.addEventListener("focus", refresh);
    return () => { active = false; clearInterval(timer); window.removeEventListener("focus", refresh); };
  }, [own, member.id, officeReload]);
  useEffect(() => {
    let active = true;
    setLoaded(false);
    setSaved("");
    setSource(null);
    A(undefined);
    E("");
    M("");
    readIdentityPhoto(member.id)
      .then((v) => {
        if (active) {
          setSaved(v);
          setLoaded(true);
        }
      })
      .catch((e) => {
        if (active) E("Foto belum dapat dimuat. " + err(e));
      });
    return () => {
      active = false;
    };
  }, [member.id, reload]);
  useEffect(() => {
    let active = true;
    A(undefined);
    AE("");
    if (loaded && valid && officeReady)
      makeCardLogo(profile)
        .then((logo) => renderCardArtwork(subject, saved, logo, base(), isDemo))
        .then((v) => {
          if (active) { A(v); setRenderedKey(artKey); }
        })
        .catch((e) => {
          if (active) AE(err(e));
        });
    return () => {
      active = false;
    };
  }, [loaded, valid, officeReady, artKey]);
  useEffect(() => {
    const c = canvas.current?.getContext("2d");
    if (c && source) drawCrop(c, source, crop);
  }, [source, crop]);
  const choose = async (file?: File) => {
    if (!file || locked.current) return;
    locked.current = true;
    B(true);
    E("");
    M("");
    try {
      setSource(await decodePhotoFile(file));
      setCrop(initialCrop);
    } catch (e) {
      E(err(e));
    } finally {
      B(false);
      locked.current = false;
    }
  };
  const save = async () => {
    if (!source || locked.current || !loaded || !valid) return;
    locked.current = true;
    B(true);
    E("");
    M("");
    try {
      const blob = await cropBlob(source, crop);
      await saveIdentityPhoto(member.id, blob);
      setSaved(await photoDataUrl(blob));
      setSource(null);
      M(
        isDemo
          ? "Foto disimpan pada memori mode demo."
          : "Foto berhasil disimpan. ID card Bala dan pengurus menggunakan foto yang sama.",
      );
    } catch (e) {
      E("Foto belum berhasil disimpan. " + err(e));
    } finally {
      B(false);
      locked.current = false;
    }
  };
  const edit = async () => {
    if (!saved || locked.current) return;
    locked.current = true;
    B(true);
    E("");
    M("");
    try {
      setSource(await loadPhotoImage(saved));
      setCrop(initialCrop);
    } catch (e) {
      E(err(e));
    } finally {
      B(false);
      locked.current = false;
    }
  };
  const remove = async () => {
    if (
      !saved ||
      locked.current ||
      !loaded ||
      !confirm(
        "Hapus foto tersimpan dari identitas Bala? Nomor KTA tidak berubah.",
      )
    )
      return;
    locked.current = true;
    B(true);
    E("");
    M("");
    try {
      await removeIdentityPhoto(member.id);
      setSaved("");
      setSource(null);
      M("Foto berhasil dihapus.");
    } catch (e) {
      E(err(e));
    } finally {
      B(false);
      locked.current = false;
    }
  };
  const close = () => {
    if (busy) return;
    if (!source || confirm("Tutup tanpa menyimpan penyesuaian foto?"))
      onClose();
  };
  const printable = !!currentArt && valid && loaded && !source && !busy;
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
          <button
            className="icon-btn"
            onClick={close}
            disabled={busy}
            aria-label="Tutup"
          >
            <X />
          </button>
        </header>
        <div className="modal-fields mp-stack">
          <p className="notice no-print">
            Foto bersifat privat. Gunakan foto yang benar dan milik Bala
            terkait. QR memeriksa keanggotaan, bukan foto atau jabatan. Cetak 54
            × 86 mm, skala 100%. Nama lengkap dan gelar otomatis satu baris.
          </p>
          {isDemo && (
            <p className="notice no-print">
              Mode demo: foto hanya tersimpan dalam memori halaman, tidak masuk
              Supabase.
            </p>
          )}
          <section className="photo-editor no-print">
            <h3>Jabatan & bidang pada ID card</h3>
            {!officeReady ? (
              <p role={officeError ? "alert" : "status"} className={officeError ? "error" : "muted"}>{officeError || "Memeriksa kepengurusan…"}</p>
            ) : (
              <>
                <p><strong>{cardOfficeLabel(subject).position}</strong>{cardOfficeLabel(subject).bidang ? " · " + cardOfficeLabel(subject).bidang : ""} · {subject.unit || "Unit belum ditentukan"}</p>
                {!board && available.length > 1 && <label className="eng-field">
                  <strong>Pilih jabatan yang tercatat</strong>
                  <select value={office?.id || ""} disabled={busy} onChange={e => setOfficeChoice(e.target.value)}>
                    {available.map(o => <option key={o.id} value={o.id}>{o.position}{o.bidang ? " · " + cardOfficeLabel({...subject,office:o}).bidang : ""}{o.unitName ? " · " + o.unitName : ""}</option>)}
                  </select>
                </label>}
                <p className="muted">Diambil dari kepengurusan aktif yang tertaut. Jika tidak ada jabatan aktif, kartu menampilkan Anggota. Perubahan data melalui admin.</p>
              </>
            )}
            {officeError && <button type="button" className="btn secondary" onClick={() => setOfficeReload(n => n+1)}>Muat ulang jabatan</button>}
          </section>
          <section className="photo-editor no-print">
            <div className="identity-head">
              <div>
                <h3>Foto identitas</h3>
                <p className="muted">
                  {loaded
                    ? saved
                      ? "Foto tersimpan"
                      : "Belum ada foto tersimpan"
                    : "Memeriksa foto…"}
                </p>
              </div>
              {saved && !source && (
                <img
                  className="photo-thumb"
                  src={saved}
                  alt="Foto identitas tersimpan"
                />
              )}
            </div>
            {error && (
              <p className="error" role="alert">
                {error}
              </p>
            )}
            {message && (
              <p className="notice" role="status">
                {message}
              </p>
            )}
            {!loaded && error && (
              <button
                className="btn secondary"
                disabled={busy}
                onClick={() => R((n) => n + 1)}
              >
                Coba muat ulang foto
              </button>
            )}
            <label className="eng-field">
              <strong>Pilih foto baru (JPG, PNG, WebP; maks. 5 MB)</strong>
              <input
                type="file"
                disabled={!loaded || busy || !valid}
                accept="image/jpeg,image/png,image/webp"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  e.target.value = "";
                  void choose(f);
                }}
              />
            </label>
            {loaded && saved && !source && (
              <div className="mp-actions">
                <button
                  className="btn secondary"
                  onClick={() => void edit()}
                  disabled={busy}
                >
                  Atur ulang foto tersimpan
                </button>
                <button
                  className="btn secondary"
                  disabled={busy}
                  onClick={() => void remove()}
                >
                  <Trash2 size={15} /> Hapus foto
                </button>
              </div>
            )}
            {source && (
              <div className="photo-edit-grid">
                <div>
                  <canvas
                    ref={canvas}
                    width={285}
                    height={330}
                    aria-label="Pratinjau crop foto, seret untuk menggeser"
                    className="photo-canvas"
                    onPointerDown={(e) => {
                      if (busy) return;
                      e.currentTarget.setPointerCapture(e.pointerId);
                      drag.current = { x: e.clientX, y: e.clientY };
                    }}
                    onPointerMove={(e) => {
                      if (!drag.current || busy) return;
                      const previous = drag.current;
                      const bounds = e.currentTarget.getBoundingClientRect();
                      drag.current = { x: e.clientX, y: e.clientY };
                      setCrop((c) =>
                        dragCrop(
                          source.naturalWidth,
                          source.naturalHeight,
                          c,
                          e.clientX - previous.x,
                          e.clientY - previous.y,
                          bounds.width,
                          bounds.height,
                        ),
                      );
                    }}
                    onPointerUp={() => (drag.current = null)}
                    onPointerCancel={() => (drag.current = null)}
                    onLostPointerCapture={() => (drag.current = null)}
                  />
                  <p className="muted">
                    Seret foto langsung atau gunakan slider.
                  </p>
                </div>
                <div className="photo-controls">
                  <label>
                    Perbesaran · {crop.zoom.toFixed(2)}×
                    <input
                      aria-label="Perbesaran foto"
                      type="range"
                      min="1"
                      max="3"
                      step=".05"
                      value={crop.zoom}
                      disabled={busy}
                      onChange={(e) =>
                        setCrop((c) => ({ ...c, zoom: +e.target.value }))
                      }
                    />
                  </label>
                  <label>
                    Posisi kiri / kanan
                    <input
                      aria-label="Posisi kiri kanan"
                      type="range"
                      min="-1"
                      max="1"
                      step=".02"
                      value={crop.x}
                      disabled={busy}
                      onChange={(e) =>
                        setCrop((c) => ({ ...c, x: +e.target.value }))
                      }
                    />
                  </label>
                  <label>
                    Posisi atas / bawah
                    <input
                      aria-label="Posisi atas bawah"
                      type="range"
                      min="-1"
                      max="1"
                      step=".02"
                      value={crop.y}
                      disabled={busy}
                      onChange={(e) =>
                        setCrop((c) => ({ ...c, y: +e.target.value }))
                      }
                    />
                  </label>
                  <div className="mp-actions">
                    <button
                      className="btn secondary"
                      disabled={busy}
                      onClick={() =>
                        setCrop((c) => ({
                          ...c,
                          rotation: (c.rotation + 90) % 360,
                          x: 0,
                          y: 0,
                        }))
                      }
                    >
                      <RotateCw size={15} /> Putar 90°
                    </button>
                    <button
                      className="btn secondary"
                      disabled={busy}
                      onClick={() => setCrop(initialCrop)}
                    >
                      Reset posisi
                    </button>
                  </div>
                  <p className="muted">
                    Hanya hasil crop disimpan (JPEG); bagian foto di luar crop
                    tidak tersimpan. Pilih file asli untuk mengatur ulang dari
                    awal.
                  </p>
                  <div className="mp-actions">
                    <button
                      className="btn primary"
                      disabled={busy}
                      onClick={() => void save()}
                    >
                      <Save size={16} /> {busy ? "Memproses…" : "Simpan foto"}
                    </button>
                    <button
                      className="btn secondary"
                      disabled={busy}
                      onClick={() => {
                        setSource(null);
                        E("");
                      }}
                    >
                      Batal edit
                    </button>
                  </div>
                </div>
              </div>
            )}
          </section>
          {artError && (
            <p className="error no-print" role="alert">
              {artError}
            </p>
          )}
          {currentArt?.warning && <p className="notice no-print">{currentArt.warning}</p>}
          <div
            className={
              "print-sheet identity-sheet " + (!printable ? "id-not-ready" : "")
            }
          >
            <Artwork subject={subject} art={currentArt} />
          </div>
        </div>
        <footer className="no-print identity-footer">
          <button className="btn secondary" onClick={close} disabled={busy}>
            Tutup
          </button>
          <button
            className="btn secondary"
            onClick={() =>
              art &&
              downloadCardImage(art.front, member.member_number || "", "depan")
            }
            disabled={!printable}
          >
            <Download size={16} /> PNG depan
          </button>
          <button
            className="btn secondary"
            onClick={() =>
              art &&
              downloadCardImage(
                art.back,
                member.member_number || "",
                "belakang",
              )
            }
            disabled={!printable}
          >
            <Download size={16} /> PNG belakang
          </button>
          <button
            className="btn primary"
            disabled={!printable}
            onClick={() => window.print()}
          >
            <Printer size={16} /> Cetak / Simpan PDF
          </button>
        </footer>
      </div>
    </div>
  );
}
export function BulkIdentityModal({
  records,
  kind,
  profile,
  onClose,
}: {
  records: Entry[];
  kind: "member" | "board";
  profile: Profile;
  onClose: () => void;
}) {
  const rows = useMemo(() => cardSubjects(records, kind), [records, kind]);
  const [query, Q] = useState(""),
    [unit, U] = useState(""),
    [field, F] = useState(""),
    [selected, S] = useState<string[]>([]),
    [busy, B] = useState(false),
    [progress, P] = useState(""),
    [result, R] = useState<{ subject: CardSubject; art: CardArtwork }[]>([]),
    [failures, E] = useState<string[]>([]),
    [allowPartial, AP] = useState(false);
  const lock = useRef(false),
    cancel = useRef(false),
    live = useRef(rows);
  live.current = rows;
  const filtered = filterSubjects(rows, query, unit, field);
  const chosen = rows.filter((r) => selected.includes(r.id));
  const toggle = (id: string) => {
    R([]);
    E([]);
    AP(false);
    S((old) => (old.includes(id) ? old.filter((x) => x !== id) : [...old, id]));
  };
  const selectAll = () => {
    R([]);
    E([]);
    AP(false);
    S((old) => [...new Set([...old, ...filtered.map((r) => r.id)])]);
  };
  const clear = () => {
    S([]);
    R([]);
    E([]);
    AP(false);
  };
  const run = async () => {
    if (lock.current || !chosen.length) return;
    lock.current = true;
    cancel.current = false;
    B(true);
    R([]);
    E([]);
    AP(false);
    P("Menyiapkan…");
    const out: typeof result = [],
      errors: string[] = [],
      photos = new Map<string, string>();
    try {
      const logo = await makeCardLogo(profile);
      for (let i = 0; i < chosen.length; i++) {
        if (cancel.current) {
          errors.push(
            "Dihentikan. " + (chosen.length - i) + " kartu belum diproses.",
          );
          break;
        }
        const subject = live.current.find((x) => x.id === chosen[i].id);
        if (!subject) {
          errors.push(
            chosen[i].member.title + ": sudah tidak memenuhi syarat.",
          );
          continue;
        }
        P(`${i + 1}/${chosen.length} · ${subject.member.title}`);
        try {
          let photo = photos.get(subject.member.id);
          if (photo === undefined) {
            photo = await readIdentityPhoto(subject.member.id);
            photos.set(subject.member.id, photo);
          }
          const art = await renderCardArtwork(
            subject,
            photo,
            logo,
            base(),
            isDemo,
          );
          out.push({ subject, art });
        } catch (e) {
          errors.push(subject.member.title + ": " + err(e));
        }
        R([...out]);
      }
    } catch (e) {
      errors.push(err(e));
    } finally {
      E(errors);
      B(false);
      P("");
      lock.current = false;
    }
  };
  const stale = result.some(({ subject: s }) => {
    const now = rows.find((x) => x.id === s.id);
    return (
      !now ||
      now.member.title !== s.member.title ||
      now.member.member_number !== s.member.member_number ||
      now.member.verification_token !== s.member.verification_token ||
      JSON.stringify(now.office) !== JSON.stringify(s.office) ||
      now.unit !== s.unit ||
      JSON.stringify(now.board?.data) !== JSON.stringify(s.board?.data)
    );
  });
  const pages = pagesOfCards(result);
  return (
    <div className="modal-backdrop print-modal id-print-modal bulk-id-modal">
      <div
        className="modal print-container"
        role="dialog"
        aria-modal="true"
        aria-label="Cetak ID card kolektif"
      >
        <header className="no-print">
          <h2>
            Cetak ID card kolektif · {kind === "board" ? "Pengurus" : "Bala"}
          </h2>
          <button
            className="icon-btn"
            onClick={onClose}
            disabled={busy}
            aria-label="Tutup"
          >
            <X />
          </button>
        </header>
        <div className="modal-fields mp-stack">
          <div className="no-print mp-stack">
            <p>
              Hanya Bala aktif bernomor atau pengurus aktif tertaut yang
              memenuhi syarat. Foto privat tersimpan digunakan otomatis; tanpa
              foto tampil inisial. Nama lengkap dan gelar otomatis satu baris. ID Bala menggunakan satu jabatan aktif (unit anggota dahulu, masa bakti terbaru); pilih jabatan lain melalui cetak satuan.
            </p>
            <div className="card-filters">
              <label>
                Cari nama, KTA, jabatan
                <input
                  value={query}
                  onChange={(e) => Q(e.target.value)}
                  disabled={busy}
                />
              </label>
              <label>
                Unit
                <select
                  value={unit}
                  onChange={(e) => U(e.target.value)}
                  disabled={busy}
                >
                  <option value="">Semua unit</option>
                  {[...new Set(rows.map((r) => r.unit))].sort().map((v) => (
                    <option key={v}>{v}</option>
                  ))}
                </select>
              </label>
              {(<label>
                  Bidang
                  <select
                    value={field}
                    onChange={(e) => F(e.target.value)}
                    disabled={busy}
                  >
                    <option value="">Semua bidang/jabatan</option>
                    {bidang.map(([code, label]) => (
                      <option key={code} value={code}>
                        {label}
                      </option>
                    ))}
                  </select>
                </label>
              )}
            </div>
            <div className="mp-actions">
              <button
                className="btn secondary"
                onClick={selectAll}
                disabled={busy}
              >
                Pilih semua hasil filter ({filtered.length})
              </button>
              <button className="btn secondary" onClick={clear} disabled={busy}>
                Kosongkan pilihan
              </button>
              <strong>
                {chosen.length} dipilih (
                {
                  chosen.filter((r) => !filtered.some((f) => f.id === r.id))
                    .length
                }{" "}
                di luar filter)
              </strong>
            </div>
            <div className="bulk-id-list">
              {filtered.length === 0 ? (
                <p>Tidak ada data sesuai filter.</p>
              ) : (
                filtered.map((r) => (
                  <label key={r.id}>
                    <input
                      type="checkbox"
                      checked={selected.includes(r.id)}
                      disabled={busy}
                      onChange={() => toggle(r.id)}
                    />
                    <span>
                      <strong>{r.member.title}</strong>
                      <small>
                        {r.member.member_number} · {r.unit}
                        {" · " + cardOfficeLabel(r).position}
                        {cardOfficeLabel(r).bidang ? " · " + cardOfficeLabel(r).bidang : ""}
                      </small>
                    </span>
                  </label>
                ))
              )}
            </div>
            <div className="mp-actions">
              <button
                className="btn primary"
                disabled={busy || !chosen.length}
                onClick={() => void run()}
              >
                <CreditCard size={16} /> Siapkan {chosen.length} kartu
              </button>
              {busy && (
                <button
                  className="btn secondary"
                  onClick={() => {
                    cancel.current = true;
                  }}
                >
                  Hentikan setelah kartu ini
                </button>
              )}
            </div>
            {busy && (
              <p className="notice" role="status">
                {progress}
              </p>
            )}
            {!busy && result.length > 0 && (
              <p className="notice" role="status">
                {result.length} kartu siap cetak · {pages.length} lembar A4 (3
                pasang per lembar). Foto/identitas merupakan snapshot saat
                disiapkan; siapkan ulang setelah perubahan.
              </p>
            )}
            {result.some((x) => x.art.warning) && (
              <p className="notice">
                {result.find((x) => x.art.warning)?.art.warning}
              </p>
            )}
            {!!failures.length && (
              <div className="error" role="alert">
                <strong>Beberapa kartu tidak siap.</strong>
                <ul>
                  {failures.map((e, i) => (
                    <li key={i}>{e}</li>
                  ))}
                </ul>
                {result.length > 0 && (
                  <label>
                    <input
                      type="checkbox"
                      checked={allowPartial}
                      onChange={(e) => AP(e.target.checked)}
                    />{" "}
                    Saya hanya akan mencetak kartu yang berhasil.
                  </label>
                )}
              </div>
            )}
            {stale && (
              <p className="error">
                Data keanggotaan/jabatan berubah. Siapkan ulang sebelum
                mencetak.
              </p>
            )}
            <p className="muted">
              Satu pasang depan–belakang per baris. Pilih kertas A4, skala 100%,
              tanpa header/footer; potong dan pasangkan sisi secara manual.
              Bukan pengaturan cetak duplex otomatis.
            </p>
          </div>
          {result.length > 0 && (
            <div
              className={
                "print-sheet bulk-id-sheets " +
                (busy || stale || (!!failures.length && !allowPartial)
                  ? "id-not-ready"
                  : "")
              }
            >
              {pages.map((page, i) => (
                <section key={i} className="bulk-id-page">
                  <h3 className="no-print">Lembar {i + 1}</h3>
                  {page.map((x) => (
                    <Artwork
                      key={x.subject.id}
                      subject={x.subject}
                      art={x.art}
                    />
                  ))}
                </section>
              ))}
            </div>
          )}
        </div>
        <footer className="no-print identity-footer">
          <button className="btn secondary" disabled={busy} onClick={onClose}>
            Tutup
          </button>
          <button
            className="btn primary"
            disabled={
              busy ||
              !result.length ||
              stale ||
              (!!failures.length && !allowPartial)
            }
            onClick={() => window.print()}
          >
            <Printer size={16} /> Cetak kolektif / Simpan PDF
          </button>
        </footer>
      </div>
    </div>
  );
}

export function IdentityPhotoProfile({
  member,
  refreshKey,
  onEdit,
}: {
  member: Entry;
  refreshKey: boolean;
  onEdit: () => void;
}) {
  const [photo, P] = useState(""),
    [loading, L] = useState(true),
    [error, E] = useState("");
  useEffect(() => {
    let alive = true;
    P("");
    L(true);
    E("");
    if (eligibleMain(member))
      readIdentityPhoto(member.id)
        .then((v) => {
          if (alive) {
            P(v);
            L(false);
          }
        })
        .catch((e) => {
          if (alive) {
            E(err(e));
            L(false);
          }
        });
    else L(false);
    return () => {
      alive = false;
    };
  }, [member.id, member.status, member.member_number, refreshKey]);
  return (
    <div className="identity-profile-photo">
      {photo ? (
        <img className="photo-thumb" src={photo} alt="Foto profil privat" />
      ) : (
        <span className="photo-thumb photo-initials">
          {member.title
            .trim()
            .split(/\s+/)
            .slice(0, 2)
            .map((w) => w[0]?.toUpperCase())
            .join("")}
        </span>
      )}
      <div>
        <strong>Foto identitas privat</strong>
        <p className="muted">
          {loading
            ? "Memuat foto…"
            : error
              ? "Foto tidak dapat dimuat: " + error
              : photo
                ? "Digunakan juga pada ID card."
                : "Belum ada foto."}
        </p>
        <button
          className="btn secondary"
          disabled={!eligibleMain(member)}
          onClick={onEdit}
        >
          Atur foto / ID card
        </button>
      </div>
    </div>
  );
}
