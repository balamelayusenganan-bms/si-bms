import React, { useEffect, useMemo, useRef, useState } from "react";
import { AlertCircle, CheckCircle2, Info } from "lucide-react";
import {
  generatePassword,
  validPassword,
  passwordRequirements,
  type BalaAccountRow,
} from "./bala-accounts";
import {
  type BulkResult,
  type BulkRow,
  bulkSummary,
  deliverySummary,
  deliveryContact,
  markCredentialSent,
  bulkFeedback,
  type BulkFeedback,
  eligibleForBulk,
  enrichDirectory,
  filterBulkRows,
  privateCredentialMessage,
  processBulkAccounts,
  selectedBulkRows,
  toggleVisibleSelection,
} from "./bala-bulk";
import type { Entry } from "./model";

export function BalaAccountDirectory({
  directory,
  records,
  demo,
  busy,
  manualOpen,
  onManual,
  onBusy,
  reload,
  createAccount,
  revokeSocial,
}: {
  directory: BalaAccountRow[];
  records: Entry[];
  demo: boolean;
  busy: boolean;
  manualOpen: boolean;
  onManual: (id: string) => void;
  onBusy: (v: boolean) => void;
  reload: () => Promise<BalaAccountRow[]>;
  createAccount: (password: string, memberId: string) => Promise<void>;
  revokeSocial: (id: string) => Promise<void>;
}) {
  // Both password choices create real, full-service Bala accounts; never social accounts.
  const mode = "private" as const;
  const [passwordMode, setPasswordMode] = useState<"shared" | "unique">("shared");
  const [sharedPassword, setSharedPassword] = useState("");
  const [showShared, setShowShared] = useState(false);
  const batch = useRef<{ passwordMode: "shared" | "unique"; sharedPassword?: string }>({ passwordMode: "unique" });
  const [search, setSearch] = useState("");
  const [unit, setUnit] = useState("all");
  const [account, setAccount] = useState("all");
  const [selected, setSelected] = useState<string[]>([]);
  const [results, setResults] = useState<BulkResult[]>([]);
  const [running, setRunning] = useState(false);
  const [pausing, setPausing] = useState(false);
  const [error, setError] = useState("");
  const [note, setNote] = useState("");
  const [revealed, setRevealed] = useState("");
  const [deliveryFilter, setDeliveryFilter] = useState<"all" | "ready" | "sent">("ready");
  const [copying, setCopying] = useState(false);
  const [feedback, setFeedback] = useState<BulkFeedback | null>(null);
  const popup = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    if (feedback && popup.current && !popup.current.open) popup.current.showModal();
  }, [feedback]);
  const dismissFeedback = () => {
    popup.current?.close();
    const showResult = feedback?.result;
    setFeedback(null);
    if (showResult) {
      document.getElementById("bala-bulk-results")?.scrollIntoView({ block: "start", behavior: "smooth" });
    }
  };
  const stop = useRef(false);
  const mounted = useRef(true);
  const inFlight = useRef(false);
  const used = useRef(new Set<string>());
  const rows = useMemo(
    () => enrichDirectory(directory, records),
    [directory, records],
  );
  const visible = filterBulkRows(rows, search, unit, account, mode);
  const selectable = visible.filter((row) => eligibleForBulk(row, mode));
  const selectedRows = selectedBulkRows(rows, selected, mode);
  const selectedIds = new Set(selectedRows.map((r) => r.member_id));
  const allVisible =
    selectable.length > 0 &&
    selectable.every((r) => selectedIds.has(r.member_id));
  const visibleIds = new Set(visible.map((r) => r.member_id));
  const selectedHidden = selectedRows.filter(
    (r) => !visibleIds.has(r.member_id),
  ).length;
  const summary = bulkSummary(results);
  const locked = demo || busy || running || manualOpen || results.length > 0;
  const delivery = deliverySummary(results);
  const nextDelivery = results.find((r) => r.status === "created" && !!r.password);
  const displayedResults = deliveryFilter === "ready"
    ? results.filter((r) => r.status !== "created" || !!r.password)
    : deliveryFilter === "sent" ? results.filter((r) => r.delivered) : results;
  const readyMembers = rows.filter((r) => eligibleForBulk(r, mode));

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      stop.current = true;
      used.current.clear();
      batch.current = { passwordMode: "unique" };
    };
  }, []);
  useEffect(() => {
    if (!running && !summary.secrets) return;
    const warn = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [running, summary.secrets]);

  const process = async (queue: BulkRow[], initial: BulkResult[]) => {
    if (inFlight.current || !queue.length || demo || manualOpen) return;
    inFlight.current = true;
    stop.current = false;
    setRunning(true);
    setPausing(false);
    setError("");
    setNote("");
    onBusy(true);
    // Snapshot for the outcome popup; React state may not have committed yet.
    let outcomes = [...initial];
    let processIssue = false;
    let refreshIssue = false;
    try {
      const fresh = await reload();
      await processBulkAccounts(
        queue,
        fresh,
        createAccount,
        generatePassword,
        used.current,
        () => stop.current || !mounted.current,
        (result) => {
          outcomes = outcomes.map((r) =>
            r.row.member_id === result.row.member_id ? result : r,
          );
          if (mounted.current) setResults(outcomes);
        },
        { mode, ...batch.current },
      );
    } catch (e) {
      processIssue = true;
      if (mounted.current)
        setError(e instanceof Error ? e.message : "Daftar akun belum dapat diperbarui.");
    } finally {
      // Keep the operation locked until the authoritative directory refresh settles.
      if (mounted.current) {
        try {
          await reload();
        } catch {
          refreshIssue = true;
          if (mounted.current)
            setError((old) => [old, "Daftar belum dapat dimuat ulang. Periksa koneksi dan status akun sebelum mencoba lagi."].filter(Boolean).join(" "));
        }
      }
      inFlight.current = false;
      if (mounted.current) {
        setRunning(false);
        setPausing(false);
        onBusy(false);
        if (!bulkSummary(outcomes).pending) {
          batch.current = { passwordMode: "unique" };
          setSharedPassword("");
          setShowShared(false);
        }
        setFeedback(bulkFeedback(outcomes, processIssue, refreshIssue));
      }
    }
  };
  const start = () => {
    if (locked || inFlight.current) return;
    if (!selectedRows.length) {
      setFeedback({ kind: "error", title: "Belum ada anggota dipilih", message: "Centang anggota atau klik Pilih semua hasil filter sebelum membuat akses." });
      return;
    }
    if (passwordMode === "shared" && !validPassword(sharedPassword)) {
      setFeedback({ kind: "error", title: "Password belum memenuhi syarat", message: "Isi password awal seragam sesuai syarat di atas, atau klik Buat acak. Belum ada akun yang dibuat." });
      return;
    }
    if (
      !confirm(
        "Aktifkan " + selectedRows.length + " akun anggota dengan " +
        (passwordMode === "shared" ? "password awal yang sama? Password seragam dan nomor KTA yang diketahui memungkinkan login ke akun anggota lain. Kirim hanya melalui chat pribadi." : "password unik masing-masing?") +
        " Pastikan identitas penerima telah diperiksa. Akses sosialisasi lama anggota yang berhasil dibuat akun pribadi dicabut otomatis. Akun pribadi yang sudah terhubung tidak direset.",
      )
    ) return;
    batch.current = { passwordMode, ...(passwordMode === "shared" ? { sharedPassword } : {}) };
    const queue = [...selectedRows];
    const initial: BulkResult[] = queue.map((row) => ({ row, status: "pending" }));
    used.current.clear();
    setResults(initial);
    setShowShared(false);
    setSelected([]);
    setRevealed("");
    setDeliveryFilter("ready");
    void process(queue, initial);
  };
  const markSent = (id: string) => {
    const r = results.find((x) => x.row.member_id === id);
    if (!r?.password || running || copying) return;
    if (!confirm("Sudah benar-benar mengirim password secara privat kepada " + r.row.title + "? Konfirmasi akan menghapus pesan password anggota ini dari layar. Jika belum dikirim, pilih Batal.")) return;
    setResults((prev) => markCredentialSent(prev, id));
    if (revealed === id) setRevealed("");
    setNote("Pengiriman ditandai secara manual. Pesan password anggota ini telah dihapus dari hasil.");
  };
  const close = () => {
    if (running || busy || copying) return;
    if (
      (summary.secrets || summary.pending) &&
      !confirm(
        "Tutup hasil aktivasi? Password yang tersisa hilang dari layar dan antrean yang belum diproses dibatalkan. Akun yang berhasil tetap ada.",
      )
    )
      return;
    setResults([]);
    batch.current = { passwordMode: "unique" };
    setSharedPassword("");
    setShowShared(false);
    setError("");
    setNote("");
    setRevealed("");
    used.current.clear();
  };
  const textFor = (r: BulkResult) =>
    privateCredentialMessage(
      r.row,
      r.password || "",
      location.origin + location.pathname + "#login",
    );
  const copy = async (r: BulkResult, openChat: boolean) => {
    if (!r.password || running || copying) return;
    const target = deliveryContact(r.row, rows);
    if (openChat && (!target.phone || !confirm(
      "Pastikan penerima " + r.row.title + " (+"
        + target.phone + ") benar. Pesan akan disalin, lalu chat pribadi dibuka. Tempel dan kirim sendiri.",
    ))) return;
    setNote("");
    setError("");
    setCopying(true);
    try {
      await navigator.clipboard.writeText(textFor(r));
      if (!mounted.current) return;
      if (openChat && target.phone) {
        // No password in the WhatsApp URL. Open only after clipboard success.
        // Some browsers block an async popup; separate Open chat is provided.
        window.open("https://wa.me/" + target.phone, "_blank", "noopener,noreferrer");
      }
      setNote(openChat
        ? "Pesan sudah disalin. Tempel dan kirim hanya ke chat yang benar. Jika chat tidak terbuka, gunakan Buka chat pribadi. Setelah benar-benar terkirim, tandai sudah dikirim."
        : "Pesan disalin. Kirim hanya kepada anggota yang bersangkutan, lalu tandai sudah dikirim.");
    } catch {
      if (mounted.current) {
        setRevealed(r.row.member_id);
        setError("Belum berhasil menyalin. Chat tidak dibuka otomatis. Salin pesan privat secara manual.");
      }
    } finally {
      if (mounted.current) setCopying(false);
    }
  };
  const openVerifiedChat = (r: BulkResult) => {
    const target = deliveryContact(r.row, rows);
    if (!target.phone || running || copying || !r.password) return;
    if (confirm("Buka chat pribadi " + r.row.title + " (+" + target.phone + ")? Pastikan nomor benar; salin pesan untuk anggota ini sebelum menempel.")) {
      window.open("https://wa.me/" + target.phone, "_blank", "noopener,noreferrer");
    }
  };
  const unitOptions = [
    ...new Map(rows.map((r) => [r.unitId, r.unitName])).entries(),
  ].sort((a, b) => a[1].localeCompare(b[1], "id"));
  return (
    <div className="mp-stack">
      <div className="bala-bulk-toolbar">
        <h3>Aktifkan akun layanan anggota</h3>
        <p>Setiap Bala memakai nomor KTA dan password awal. Pilih password seragam yang ditentukan Admin Utama atau password unik otomatis. Tidak wajib ganti saat pertama masuk. Akun yang sudah terhubung tidak dibuat ulang atau direset.</p>
        <div className="bala-bulk-stats">
          <span><strong>{readyMembers.length}</strong> siap dibuat</span>
          <span><strong>{rows.filter(r => r.status === "Aktif" && r.number && r.account_linked && !r.must_change && !r.account_conflict).length}</strong> akun layanan siap</span>
          <span><strong>{rows.filter(r => r.status === "Aktif" && r.number && r.account_linked && r.must_change).length}</strong> akun lama terbatas</span>
        </div>
        <div className="mp-actions">
          <button type="button" className="btn primary" disabled={locked || !readyMembers.length} onClick={() => {
            setSearch(""); setUnit("all"); setAccount("eligible");
            setSelected(readyMembers.map(r => r.member_id));
          }}>Pilih semua yang belum punya akun ({readyMembers.length})</button>
          <button type="button" className="btn secondary" disabled={locked} onClick={() => {
            setSearch(""); setUnit("all"); setAccount("restricted"); setSelected([]);
          }}>Lihat akun lama terbatas</button>
        </div>
        <label>
          Pengaturan password awal
          <select value={passwordMode} disabled={locked} onChange={(e) => {
            setPasswordMode(e.target.value as "shared" | "unique");
            setSharedPassword(""); setShowShared(false);
          }}>
            <option value="shared">Satu password awal seragam (pilihan admin)</option>
            <option value="unique">Password unik otomatis tiap anggota</option>
          </select>
        </label>
        {passwordMode === "shared" && (
          <div className="mp-stack">
            <label>
              Password awal seragam
              <input type={showShared ? "text" : "password"} autoComplete="new-password"
                value={sharedPassword} disabled={locked} maxLength={72}
                onChange={(e) => setSharedPassword(e.target.value)}
                placeholder="Tentukan satu password untuk anggota terpilih" />
            </label>
            {!locked && <div className="mp-actions">
              <button type="button" className="btn secondary" onClick={() => setShowShared(v => !v)}>{showShared ? "Sembunyikan password" : "Tampilkan password"}</button>
              <button type="button" className="btn secondary" onClick={() => setSharedPassword(generatePassword())}>Buat acak</button>
            </div>}
            {!locked && <small>{passwordRequirements(sharedPassword).map(r => (r.met ? "✓ " : "○ ") + r.label).join(" · ")}</small>}
            <small>Bagikan password melalui WhatsApp pribadi saja. Password yang sama dan nomor KTA yang diketahui secara teknis dapat membuka akun Bala lain. Jangan gunakan password sosialisasi lama.</small>
          </div>
        )}
        <small>Akses sosialisasi lama masih tersedia bagi yang belum beralih. Setelah akun pribadi baru berhasil dibuat, akses bersama anggota tersebut dicabut otomatis. Bagikan password baru secara pribadi, bukan di grup.</small>
      </div>
      <div className="mp-grid bala-bulk-filters">
        <label>
          Cari nama / nomor KTA / status
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari anggota"
          />
        </label>
        <label>
          Unit organisasi
          <select value={unit} onChange={(e) => setUnit(e.target.value)}>
            <option value="all">Semua unit</option>
            {unitOptions.map(([id, name]) => (
              <option key={id} value={id}>
                {name}
              </option>
            ))}
          </select>
        </label>
        <label>
          Status akun
          <select value={account} onChange={(e) => setAccount(e.target.value)}>
            <option value="all">Semua status</option>
            <option value="eligible">
              Belum punya akun pribadi (aktif, bernomor)
            </option>
            <option value="linked">Sudah memiliki akun pribadi</option>
            <option value="restricted">Akun lama terbatas (butuh pemulihan)</option>
            <option value="social">Akses sosialisasi aktif</option>
            <option value="social_pending">
              Sosialisasi belum pernah login
            </option>
            <option value="blocked">
              Belum memenuhi syarat / akun peran lain
            </option>
          </select>
        </label>
      </div>
      <div className="bala-bulk-toolbar">
        <div>
          <h3>Aktivasi akun kolektif</h3>
          <p>
            {selectable.length} siap dibuat pada hasil filter ·{" "}
            <strong>{selectedRows.length} dipilih</strong>
            {selectedHidden > 0 &&
              " (" + selectedHidden + " di luar filter ini)"}
          </p>
          <small>
            Pilih sejumlah anggota atau seluruh hasil filter.{" "}
            {passwordMode === "shared" ? "Satu password awal seragam untuk anggota terpilih." : "Password pribadi dibuat unik otomatis."}
          </small>
        </div>
        <div className="mp-actions">
          <button
            className="btn secondary"
            disabled={locked || !selectable.length}
            onClick={() =>
              setSelected((old) =>
                toggleVisibleSelection(old, visible, true, mode),
              )
            }
          >
            Pilih semua hasil filter
          </button>
          <button
            className="btn secondary"
            disabled={locked || !selectedRows.length}
            onClick={() => setSelected([])}
          >
            Kosongkan pilihan
          </button>
          <button
            className="btn primary"
            disabled={locked}
            onClick={start}
          >
            {running ? "Sedang memproses akses…" : <>
              Buat {selectedRows.length} akun pribadi sekaligus
            </>}
          </button>
        </div>
        {running && (
          <div className="bala-inline-progress" role="status" aria-live="polite">
            <strong>Sedang memproses — {summary.total - summary.pending}/{summary.total} selesai</strong>
            <progress max={summary.total} value={summary.total - summary.pending} aria-label="Kemajuan aktivasi" />
            <small>{summary.created} berhasil · {summary.failed} gagal/belum terkonfirmasi · {summary.skipped} dilewati. Jangan tutup atau refresh halaman.</small>
            <button type="button" className="btn secondary" onClick={() => document.getElementById("bala-bulk-results")?.scrollIntoView({ block: "start", behavior: "smooth" })}>Lihat kemajuan dan rincian</button>
          </div>
        )}
        {!running && results.length > 0 && (
          <div className="bala-inline-progress" role="status">
            <strong>{summary.created} berhasil · {summary.failed} gagal/belum terkonfirmasi · {summary.skipped} dilewati · {summary.pending} belum diproses</strong>
            <button type="button" className="btn secondary" onClick={() => document.getElementById("bala-bulk-results")?.scrollIntoView({ block: "start", behavior: "smooth" })}>Lihat rincian hasil</button>
          </div>
        )}
        {demo && <small>Mode pratinjau: aktivasi nyata hanya pada produksi.</small>}
        {busy && !running && !manualOpen && <small>Operasi lain sedang berlangsung. Tunggu hingga selesai.</small>}
        {manualOpen && (
          <small>
            Tutup formulir atau pesan privat akun satuan sebelum aktivasi
            kolektif.
          </small>
        )}
        {results.length > 0 && (
          <small>
            Selesaikan atau tutup hasil aktivasi sebelum membuat kelompok
            berikutnya atau mengelola akun satuan.
          </small>
        )}
      </div>
      <div className="mp-table" style={{ maxHeight: 440, overflowY: "auto" }}>
        <table>
          <thead>
            <tr>
              <th className="bala-check-cell">
                <input
                  type="checkbox"
                  aria-label="Pilih semua anggota yang memenuhi syarat pada hasil filter"
                  checked={allVisible}
                  disabled={locked || !selectable.length}
                  onChange={(e) =>
                    setSelected((old) =>
                      toggleVisibleSelection(
                        old,
                        visible,
                        e.target.checked,
                        mode,
                      ),
                    )
                  }
                />
              </th>
              <th>Bala / nomor KTA</th>
              <th>Unit</th>
              <th>Keanggotaan</th>
              <th>Akun</th>
              <th>Tindakan satuan</th>
            </tr>
          </thead>
          <tbody>
            {visible.map((row) => (
              <tr key={row.member_id}>
                <td className="bala-check-cell">
                  <input
                    type="checkbox"
                    aria-label={"Pilih " + row.title}
                    disabled={locked || !eligibleForBulk(row, mode)}
                    checked={selectedIds.has(row.member_id)}
                    onChange={(e) =>
                      setSelected((old) =>
                        toggleVisibleSelection(
                          old,
                          [row],
                          e.target.checked,
                          mode,
                        ),
                      )
                    }
                  />
                </td>
                <td>
                  {row.title}
                  <small>{row.number || "Belum bernomor"}</small>
                </td>
                <td>{row.unitName}</td>
                <td>{row.status}</td>
                <td>
                  {row.account_conflict
                    ? "Akun peran lain"
                    : row.account_linked
                      ? row.must_change
                        ? "Pribadi lama · terbatas"
                        : "Pribadi aktif"
                      : "Belum ada akun pribadi"}
                  {row.social_enabled && (
                    <small>
                      Akses sosialisasi aktif ·{" "}
                      {row.social_last_login_at
                        ? "Pernah login " +
                          new Date(row.social_last_login_at).toLocaleString(
                            "id-ID",
                            { timeZone: "Asia/Pontianak" },
                          )
                        : "Belum pernah login"}
                    </small>
                  )}
                </td>
                <td>
                  {!row.account_conflict &&
                    row.status === "Aktif" &&
                    row.number && (
                      <button
                        className="btn secondary"
                        disabled={
                          demo ||
                          busy ||
                          running ||
                          manualOpen ||
                          results.length > 0
                        }
                        onClick={() => onManual(row.member_id)}
                      >
                        {row.account_linked
                          ? "Reset pribadi"
                          : "Aktifkan pribadi"}
                      </button>
                    )}
                  {row.social_enabled && (
                    <button
                      className="btn secondary"
                      disabled={locked}
                      onClick={async () => {
                        if (
                          !confirm(
                            "Cabut akses sosialisasi lama " +
                              row.title +
                              "? Akun pribadi, jika ada, tetap tidak berubah.",
                          )
                        )
                          return;
                        onBusy(true);
                        setError("");
                        try {
                          await revokeSocial(row.member_id);
                          await reload();
                          setNote("Akses sosialisasi dicabut.");
                        } catch (e) {
                          setError(
                            e instanceof Error
                              ? e.message
                              : "Gagal mencabut akses.",
                          );
                        } finally {
                          onBusy(false);
                        }
                      }}
                    >
                      Cabut sosialisasi
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {!visible.length && (
          <p className="mp-empty">Tidak ada anggota sesuai filter.</p>
        )}
      </div>
      {!results.length && error && (
        <div className="error" role="alert">
          {error}
        </div>
      )}
      {!results.length && note && (
        <div className="notice" role="status">
          {note}
        </div>
      )}
      {results.length > 0 && (
        <section
          className="mp-stack mp-request bala-bulk-results"
          id="bala-bulk-results"
          aria-label="Hasil aktivasi kolektif"
        >
          <div className="mp-split">
            <h3>Hasil aktivasi kolektif</h3>
            <strong aria-live="polite">
              {summary.total - summary.pending}/{summary.total} diproses
            </strong>
          </div>
          <progress
            max={summary.total}
            value={summary.total - summary.pending}
            aria-label="Kemajuan pembuatan akun"
          />
          <div className="bala-bulk-stats" aria-live="polite">
            <span>
              <strong>{summary.created}</strong> berhasil
            </span>
            <span>
              <strong>{summary.failed}</strong> gagal / belum terkonfirmasi
            </span>
            <span>
              <strong>{summary.skipped}</strong> dilewati
            </span>
            <span>
              <strong>{summary.pending}</strong> belum selesai
            </span>
          </div>
          <p className="notice">
            Biarkan halaman terbuka hingga selesai. Jika ada kegagalan, antrean
            berhenti dan akun yang berhasil tetap ada. Password hanya ada
            sementara di layar; jangan memuat ulang atau meninggalkan halaman
            sebelum pesan disiapkan.{" "}
            Kirim password pribadi ke masing-masing anggota.{" "}
            Tidak ada pengiriman WhatsApp otomatis.
          </p>
          {error && (
            <div className="error" role="alert">
              {error}
            </div>
          )}
          {note && (
            <div className="notice" role="status">
              {note}
            </div>
          )}
          <div className="mp-actions">
            {running ? (
              <button
                className="btn secondary"
                disabled={pausing}
                onClick={() => {
                  stop.current = true;
                  setPausing(true);
                }}
              >
                {pausing
                  ? "Menunggu proses berjalan…"
                  : "Jeda setelah akun ini"}
              </button>
            ) : (
              summary.pending > 0 && (
                <button
                  className="btn primary"
                  disabled={busy}
                  onClick={() =>
                    void process(
                      results
                        .filter((r) => r.status === "pending")
                        .map((r) => r.row),
                      results,
                    )
                  }
                >
                  Lanjutkan {summary.pending} akun tersisa
                </button>
              )
            )}
            <button
              className="btn secondary"
              disabled={running || busy || copying}
              onClick={close}
            >
              Tutup hasil & hapus password
            </button>
          </div>
          {summary.failed > 0 && (
            <p className="notice">
              Baris gagal tidak dicoba ulang otomatis. Periksa status akun terkini.{" "}
              Jika penautan belum terkonfirmasi, cek Auth Users. Jika sudah terhubung tetapi password tidak diketahui, gunakan reset satuan setelah verifikasi identitas.
            </p>
          )}
          {summary.created > 0 && (
            <div className="mp-request mp-stack">
              <h3>Antrean pengiriman password pribadi</h3>
              <div className="bala-bulk-stats" aria-live="polite">
                <span><strong>{delivery.ready}</strong> belum ditandai dikirim</span>
                <span><strong>{delivery.sent}</strong> ditandai sudah dikirim</span>
              </div>
              <p>Konfirmasi pengiriman dilakukan oleh admin setelah pesan benar-benar dikirim. Status ini hanya untuk sesi ini, bukan bukti pengiriman WhatsApp. Pesan anggota yang ditandai tidak dapat dilihat kembali. Pada mode seragam, password yang sama masih tampil pada anggota lain yang belum dikirim.</p>
              <div className="mp-actions">
                {nextDelivery && <button type="button" className="btn primary" disabled={running || copying} onClick={() => {
                  setDeliveryFilter("ready");
                  // After changing filter, wait until the selected result is rendered.
                  requestAnimationFrame(() => document.getElementById("bala-delivery-" + nextDelivery.row.member_id)?.scrollIntoView({ block: "center", behavior: "smooth" }));
                }}>Kirim anggota berikutnya</button>}
                <label>Filter hasil
                  <select value={deliveryFilter} onChange={(e)=>setDeliveryFilter(e.target.value as typeof deliveryFilter)}>
                    <option value="ready">Perlu dikirim / perlu diperiksa</option>
                    <option value="sent">Sudah ditandai dikirim</option>
                    <option value="all">Semua hasil</option>
                  </select>
                </label>
              </div>
              {nextDelivery && <small>Berikutnya: <strong>{nextDelivery.row.title}</strong> · {nextDelivery.row.number}</small>}
            </div>
          )}
          <div className="bala-bulk-result-list">
            {!displayedResults.length && <p className="mp-empty">Tidak ada hasil pada filter ini.</p>}
            {displayedResults.map((r) => {
              const target = deliveryContact(r.row, rows);
              const phone = target.phone;
              return (
                <article className="mp-request" key={r.row.member_id} id={"bala-delivery-" + r.row.member_id}>
                  <div className="mp-split">
                    <div>
                      <strong>{r.row.title}</strong>
                      <small>
                        {r.row.number} · {r.row.unitName}
                      </small>
                    </div>
                    <span className={"bala-bulk-status " + r.status}>
                      {
                        {
                          pending: "Menunggu",
                          processing: "Sedang dibuat",
                          created: r.delivered ? "Ditandai dikirim" : "Akun berhasil dibuat",
                          failed: "Gagal / cek",
                          skipped: "Dilewati",
                        }[r.status]
                      }
                    </span>
                  </div>
                  {r.detail && <small>{r.detail}</small>}
                  {r.status === "created" &&
                    (r.password ? (
                      <div className="mp-stack">
                        <small>
                          {phone
                            ? "Kontak WhatsApp: +" +
                              phone +
                              " — pastikan pemiliknya benar."
                            : target.reason + " Salin dan kirim sendiri melalui chat pribadi yang terverifikasi."}
                        </small>
                        <div className="mp-actions">
                          <button
                            className="btn primary"
                            disabled={!phone || copying || running}
                            onClick={() => void copy(r, true)}
                          >
                            Salin & buka WhatsApp
                          </button>
                          <button
                            className="btn secondary"
                            disabled={copying || running}
                            onClick={() => void copy(r, false)}
                          >
                            Salin pesan privat
                          </button>
                          <button type="button" className="btn secondary" disabled={!phone || copying || running} onClick={() => openVerifiedChat(r)}>
                            Buka chat pribadi
                          </button>
                          <button
                            className="btn secondary"
                            onClick={() =>
                              setRevealed((old) =>
                                old === r.row.member_id ? "" : r.row.member_id,
                              )
                            }
                          >
                            {revealed === r.row.member_id
                              ? "Sembunyikan pesan"
                              : "Lihat pesan privat"}
                          </button>
                          <button
                            className="btn secondary"
                            disabled={copying || running}
                            onClick={() => markSent(r.row.member_id)}
                          >
                            Tandai sudah dikirim & hapus password
                          </button>
                        </div>
                        {revealed === r.row.member_id && (
                          <textarea
                            rows={7}
                            readOnly
                            value={textFor(r)}
                            aria-label={"Pesan privat untuk " + r.row.title}
                          />
                        )}
                      </div>
                    ) : (
                      <small>
                        {r.delivered ? "Admin menandai pesan sudah dikirim pada sesi ini. " : ""}Password sudah dihapus dari layar. Gunakan reset satuan jika diperlukan.
                      </small>
                    ))}
                </article>
              );
            })}
          </div>
        </section>
      )}
      {feedback && (
        <dialog
          ref={popup}
          className="profile-feedback bala-feedback"
          aria-labelledby="bala-feedback-title"
          aria-describedby="bala-feedback-message"
          onCancel={(e) => { e.preventDefault(); dismissFeedback(); }}
        >
          <div className={"feedback-icon " + (feedback.kind === "success" ? "ok" : feedback.kind === "warning" ? "warning" : "failed")}>
            {feedback.kind === "success" ? <CheckCircle2 size={28} /> : feedback.kind === "warning" ? <Info size={28} /> : <AlertCircle size={28} />}
          </div>
          <h2 id="bala-feedback-title">{feedback.title}</h2>
          <p id="bala-feedback-message">{feedback.message}</p>
          <button type="button" className="btn primary" autoFocus onClick={dismissFeedback}>
            {feedback.result ? "Lihat hasil" : "OK"}
          </button>
        </dialog>
      )}
    </div>
  );
}
