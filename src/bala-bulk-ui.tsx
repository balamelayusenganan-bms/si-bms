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
  type BulkMode,
  socialGroupMessage,
  type BulkRow,
  bulkSummary,
  bulkFeedback,
  type BulkFeedback,
  eligibleForBulk,
  enrichDirectory,
  filterBulkRows,
  privateCredentialMessage,
  processBulkAccounts,
  selectedBulkRows,
  toggleVisibleSelection,
  whatsappNumber,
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
  createAccount: (
    password: string,
    memberId: string,
    mode: BulkMode,
  ) => Promise<void>;
  revokeSocial: (id: string) => Promise<void>;
}) {
  const [mode, setMode] = useState<BulkMode>("social");
  const [socialPassword, setSocialPassword] = useState("");
  const [showSocial, setShowSocial] = useState(false);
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
  const [feedback, setFeedback] = useState<BulkFeedback | null>(null);
  const popup = useRef<HTMLDialogElement>(null);
  const passwordInput = useRef<HTMLInputElement>(null);
  const [focusPassword, setFocusPassword] = useState(false);
  useEffect(() => {
    if (feedback && popup.current && !popup.current.open) popup.current.showModal();
  }, [feedback]);
  const dismissFeedback = () => {
    popup.current?.close();
    const showResult = feedback?.result;
    setFeedback(null);
    if (showResult) {
      document.getElementById("bala-bulk-results")?.scrollIntoView({ block: "start", behavior: "smooth" });
    } else if (focusPassword) passwordInput.current?.focus();
    setFocusPassword(false);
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
  const rules = passwordRequirements(socialPassword);
  const passwordReady = validPassword(socialPassword);

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      stop.current = true;
      used.current.clear();
    };
  }, []);
  useEffect(() => {
    if (
      !running &&
      !summary.secrets &&
      !(mode === "social" && results.length && socialPassword)
    )
      return;
    const warn = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [running, summary.secrets, mode, results.length, socialPassword]);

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
        (pw, id) => createAccount(pw, id, mode),
        generatePassword,
        used.current,
        () => stop.current || !mounted.current,
        (result) => {
          outcomes = outcomes.map((r) =>
            r.row.member_id === result.row.member_id ? result : r,
          );
          if (mounted.current) setResults(outcomes);
        },
        {
          mode,
          sharedPassword: mode === "social" ? socialPassword : undefined,
        },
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
    if (mode === "social" && !passwordReady) {
      const missing = rules.filter((r) => !r.met).map((r) => r.label.toLowerCase());
      setFocusPassword(true);
      setFeedback({ kind: "error", title: "Password belum memenuhi syarat", message: "Lengkapi: " + missing.join(", ") + ". Gunakan Buat acak bila perlu. Belum ada akses yang dibuat." });
      return;
    }
    if (
      !confirm(
        "Buat " +
          selectedRows.length +
          (mode === "social"
            ? " akses sosialisasi dengan kata sandi bersama? Akses sosialisasi lama anggota terpilih diperbarui, tetapi akun pribadi tidak diubah."
            : " akun pribadi dengan kata sandi berbeda? Pastikan identitas penerima, kirim password secara privat. Akun pribadi yang sudah ada tidak direset."),
      )
    )
      return;
    const queue = [...selectedRows];
    const initial: BulkResult[] = queue.map((row) => ({ row, status: "pending" }));
    used.current.clear();
    setResults(initial);
    setSelected([]);
    setRevealed("");
    void process(queue, initial);
  };
  const forget = (id: string) => {
    if (
      !confirm(
        "Hapus password dari layar? Kata sandi tidak dapat dilihat ulang; jika belum disampaikan, admin perlu melakukan reset.",
      )
    )
      return;
    setResults((prev) =>
      prev.map((r) =>
        r.row.member_id === id ? { ...r, password: undefined } : r,
      ),
    );
    if (revealed === id) setRevealed("");
    setNote("Kata sandi sementara dihapus dari layar.");
  };
  const close = () => {
    if (running || busy) return;
    if (
      (summary.secrets ||
        summary.pending ||
        (mode === "social" && socialPassword)) &&
      !confirm(
        "Tutup hasil aktivasi? Password yang tersisa hilang dari layar dan antrean yang belum diproses dibatalkan. Akun yang berhasil tetap ada.",
      )
    )
      return;
    setResults([]);
    setSocialPassword("");
    setShowSocial(false);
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
    if (!r.password) return;
    const phone = whatsappNumber(r.row.contact);
    if (
      openChat &&
      (!phone ||
        !confirm(
          "Pastikan nomor WhatsApp " +
            r.row.title +
            " benar: +" +
            phone +
            ". Pesan akan disalin, lalu chat pribadi dibuka. Bapak tetap harus menempel dan mengirimnya.",
        ))
    )
      return;
    setNote("");
    setError("");
    // Do not put a password in any WhatsApp URL, history or query string.
    // Start clipboard and open the verified contact within the user gesture.
    let promise: Promise<void>;
    try {
      promise = navigator.clipboard.writeText(textFor(r));
    } catch {
      setRevealed(r.row.member_id);
      setError("Papan klip tidak tersedia. Salin pesan privat secara manual.");
      return;
    }
    if (openChat)
      window.open("https://wa.me/" + phone, "_blank", "noopener,noreferrer");
    try {
      await promise;
      if (mounted.current)
        setNote(
          openChat
            ? "Pesan disalin. Tempel dan kirim ke chat pribadi yang benar. Jika chat tidak terbuka, buka WhatsApp manual."
            : "Pesan privat disalin. Kirim hanya kepada anggota yang bersangkutan.",
        );
    } catch {
      if (mounted.current) {
        setRevealed(r.row.member_id);
        setError(
          "Tidak dapat menyalin otomatis. Salin pesan privat secara manual.",
        );
      }
    }
  };
  const group = socialGroupMessage(
    results,
    socialPassword,
    location.origin + location.pathname + "#login",
  );
  const shareGroup = async (share: boolean) => {
    if (!group.count || !socialPassword || running || summary.pending) return;
    if (
      !confirm(
        "Bagikan hanya ke grup internal BMS. Pesan berisi password akses SOSIALISASI, bukan password pribadi. Periksa penerima sebelum mengirim.",
      )
    )
      return;
    try {
      if (share && navigator.share) await navigator.share({ text: group.text });
      else {
        await navigator.clipboard.writeText(group.text);
        setNote(
          "Pesan sosialisasi disalin. Tempel sekali pada grup internal BMS.",
        );
      }
    } catch (e) {
      if ((e as Error)?.name !== "AbortError")
        setError("Belum berhasil berbagi. Salin teks pratinjau secara manual.");
    }
  };
  const unitOptions = [
    ...new Map(rows.map((r) => [r.unitId, r.unitName])).entries(),
  ].sort((a, b) => a[1].localeCompare(b[1], "id"));
  return (
    <div className="mp-stack">
      <div className="bala-bulk-toolbar">
        <label>
          Mode akses kolektif
          <select
            value={mode}
            disabled={locked}
            onChange={(e) => {
              setMode(e.target.value as BulkMode);
              setSelected([]);
              setAccount("all");
              setSocialPassword("");
              setShowSocial(false);
            }}
          >
            <option value="social">
              Sosialisasi — satu password bersama (tanpa data pribadi)
            </option>
            <option value="private">
              Pribadi — password unik untuk tiap anggota
            </option>
          </select>
        </label>
        {mode === "social" ? (
          <p>
            Semua Bala aktif bernomor dapat diberi akses sosialisasi, termasuk
            yang telah memiliki akun pribadi. Akses bersama tidak membuka data
            pribadi maupun mengganti password pribadi.
          </p>
        ) : (
          <p>
            Verifikasi identitas penerima sebelum mengaktifkan layanan pribadi.
            Password unik disampaikan langsung, tanpa wajib ganti saat masuk
            pertama.
          </p>
        )}
        {mode === "social" && (
          <div>
            <label htmlFor="bala-social-password">Password sosialisasi bersama</label>
            <input
              id="bala-social-password"
              ref={passwordInput}
              type={showSocial ? "text" : "password"}
              aria-invalid={!!socialPassword && !passwordReady}
              aria-describedby="bala-password-rules"
              autoComplete="new-password"
              value={socialPassword}
              disabled={locked}
              onChange={(e) => setSocialPassword(e.target.value)}
              placeholder="Minimal 12 karakter"
            />
            <div id="bala-password-rules" className="bala-password-rules" aria-live="polite">
              <strong className={passwordReady ? "bala-rule-ok" : "bala-rule-unmet"}>
                {passwordReady ? "Password memenuhi syarat" : "Password belum memenuhi syarat"}
              </strong>
              <div className="bala-rule-list">
                {rules.map((rule) => (
                  <span key={rule.label} className={rule.met ? "bala-rule-ok" : "bala-rule-unmet"}>
                    {rule.met ? "✓ " : "○ "}{rule.label}
                  </span>
                ))}
              </div>
              <small>Jangan gunakan password akun pribadi.</small>
            </div>
          </div>
        )}
        {mode === "social" && (
          <div className="mp-actions">
            <button
              className="btn secondary"
              type="button"
              disabled={locked}
              onClick={() => setShowSocial((v) => !v)}
            >
              {showSocial ? "Sembunyikan" : "Tampilkan"} password
            </button>
            <button
              className="btn secondary"
              type="button"
              disabled={locked}
              onClick={() => setSocialPassword(generatePassword())}
            >
              Buat acak
            </button>
          </div>
        )}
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
              {mode === "social"
                ? "Siap diberi akses sosialisasi"
                : "Siap dibuat (aktif, bernomor, belum punya akun pribadi)"}
            </option>
            <option value="linked">Sudah memiliki akun pribadi</option>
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
            {mode === "social"
              ? "Gunakan password bersama di atas."
              : "Password pribadi dibuat unik otomatis."}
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
              {mode === "social" ? "Buat/perbarui " : "Buat "}
              {selectedRows.length}{" "}
              {mode === "social" ? "akses sosialisasi" : "akun pribadi"} sekaligus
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
                            "Cabut akses sosialisasi " +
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
            {mode === "social"
              ? "Bagikan pesan SOSIALISASI sekali ke grup internal."
              : "Kirim password pribadi ke masing-masing anggota."}{" "}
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
              disabled={running || busy}
              onClick={close}
            >
              Tutup hasil & hapus password
            </button>
          </div>
          {summary.failed > 0 && (
            <p className="notice">
              Baris gagal tidak dicoba ulang otomatis. Periksa status akun terkini.{" "}
              {mode === "social"
                ? "Cek akses sosialisasi pada daftar terbaru sebelum memilih kembali anggota yang belum terkonfirmasi."
                : "Jika penautan belum terkonfirmasi, cek Auth Users. Jika sudah terhubung tetapi password tidak diketahui, gunakan reset satuan setelah verifikasi identitas."}
            </p>
          )}
          {mode === "social" && group.count > 0 && (
            <div className="mp-request mp-stack">
              <h3>Bagikan akses sosialisasi kolektif ({group.count} Bala)</h3>
              <p>
                Daftar hanya anggota yang berhasil diproses. Setelah antrean
                selesai, bagikan pesan ini sekali ke grup WhatsApp internal.
              </p>
              <label>
                Pratinjau pesan sosialisasi
                <textarea rows={9} readOnly value={group.text} />
              </label>
              <div className="mp-actions">
                <button
                  className="btn primary"
                  disabled={running || summary.pending > 0}
                  onClick={() => void shareGroup(true)}
                >
                  Bagikan ke WhatsApp
                </button>
                <button
                  className="btn secondary"
                  disabled={running || summary.pending > 0}
                  onClick={() => void shareGroup(false)}
                >
                  Salin pesan kolektif
                </button>
              </div>
            </div>
          )}
          <div className="bala-bulk-result-list">
            {results.map((r) => {
              const phone = whatsappNumber(r.row.contact);
              return (
                <article className="mp-request" key={r.row.member_id}>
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
                          created: "Berhasil",
                          failed: "Gagal / cek",
                          skipped: "Dilewati",
                        }[r.status]
                      }
                    </span>
                  </div>
                  {r.detail && <small>{r.detail}</small>}
                  {mode === "private" &&
                    r.status === "created" &&
                    (r.password ? (
                      <div className="mp-stack">
                        <small>
                          {phone
                            ? "Kontak WhatsApp: +" +
                              phone +
                              " — pastikan pemiliknya benar."
                            : "Kontak WhatsApp belum valid. Salin dan kirim sendiri melalui chat pribadi yang terverifikasi."}
                        </small>
                        <div className="mp-actions">
                          <button
                            className="btn primary"
                            disabled={!phone}
                            onClick={() => void copy(r, true)}
                          >
                            Salin & buka WhatsApp
                          </button>
                          <button
                            className="btn secondary"
                            onClick={() => void copy(r, false)}
                          >
                            Salin pesan privat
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
                            onClick={() => forget(r.row.member_id)}
                          >
                            Hapus password setelah dikirim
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
                        Password sudah dihapus dari layar. Gunakan reset satuan
                        jika diperlukan.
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
