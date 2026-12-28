import { useEffect, useRef, useState } from "react";
import { RefreshCw, X } from "lucide-react";
import { releaseVersion } from "./release";
import { isSafeUpdatePage, mayAutoReload, parseVersion, PWA_ATTEMPT_KEY, PWA_CHECK_INTERVAL } from "./pwa-policy";

const checkEvent = "bms-check-update";
export function requestPwaUpdateCheck() {
  window.dispatchEvent(new Event(checkEvent));
}

type Status = { latest: string | null; message?: string; sequence: number; checkedAt?: number };
const isVisibleOnline = () => document.visibilityState === "visible" && navigator.onLine !== false;
function isEditing() {
  const focus = document.activeElement;
  return !!document.querySelector('dialog[open], [role="dialog"][aria-modal="true"]') ||
    !!focus?.closest("input, textarea, select, [contenteditable=true]");
}
// Explicitly choose not to force a reload if private browsing prevents the loop guard.
function rememberAttempt(target: string, automatic: boolean) {
  try {
    const now = Date.now();
    if (automatic && !mayAutoReload(sessionStorage.getItem(PWA_ATTEMPT_KEY), releaseVersion, target, now)) return false;
    sessionStorage.setItem(PWA_ATTEMPT_KEY, JSON.stringify({ from: releaseVersion, to: target, at: now }));
    return true;
  } catch { return !automatic; }
}

export function PwaUpdateMonitor({ enabled, page, role, ready }: {
  enabled: boolean; page: string; role: string | null; ready: boolean;
}) {
  const [status, setStatus] = useState<Status>({ latest: null, sequence: 0 });
  const [dismissed, setDismissed] = useState<string | null>(null);
  const [checking, setChecking] = useState(false);
  const [online, setOnline] = useState(() => navigator.onLine !== false);
  const reloading = useRef(false);

  useEffect(() => {
    if (!enabled) return;
    let alive = true, busy = false, manualWaiting = false, last = -Infinity;
    let registration: ServiceWorkerRegistration | null = null;
    let controller: AbortController | null = null;
    const check = async (manual = false) => {
      if (!alive) return;
      if (manual) {
        manualWaiting = true;
        setDismissed(null);
        setChecking(true);
      }
      if (busy) return;
      if (!isVisibleOnline()) {
        if (manualWaiting) {
          manualWaiting = false;
          setChecking(false);
          setStatus(s => ({ ...s, message: "Belum terhubung ke internet. Coba lagi saat online.", sequence: s.sequence + 1 }));
        }
        return;
      }
      const now = Date.now();
      if (!manual && now - last < 15_000) return;
      last = now;
      busy = true;
      // No cache or personal data: check a small static release file and SW script.
      void registration?.update().catch(() => {});
      const request = new AbortController();
      controller = request;
      const timeout = window.setTimeout(() => request.abort(), 8_000);
      try {
        const response = await fetch("/version.json", { cache: "no-store", credentials: "omit", signal: request.signal });
        if (!response.ok) throw Error("Versi belum dapat diperiksa");
        const latest = parseVersion(await response.json());
        if (!latest) throw Error("Format versi tidak valid");
        // Snapshot the manual request flag before finally resets it; React
        // may run the functional updater after the promise has settled.
        const message = manualWaiting && latest === releaseVersion ? "SI-BMS " + releaseVersion + " sudah menggunakan versi yang tersedia." : undefined;
        if (alive) setStatus(s => ({ latest, sequence: s.sequence + 1, checkedAt: Date.now(), message }));
      } catch {
        if (alive && manualWaiting) setStatus(s => ({ ...s, sequence: s.sequence + 1, checkedAt: undefined,
          message: "Belum berhasil memeriksa pembaruan. Coba lagi setelah koneksi atau deployment siap." }));
      } finally {
        clearTimeout(timeout);
        if (controller === request) controller = null;
        busy = false;
        manualWaiting = false;
        if (alive) setChecking(false);
      }
    };
    const resume = () => { setOnline(navigator.onLine !== false); void check(); };
    const offline = () => setOnline(false);
    const manual = () => void check(true);
    const workerChanged = () => { void check(); };
    if (window.isSecureContext && "serviceWorker" in navigator && /^https?:$/.test(location.protocol)) {
      void navigator.serviceWorker.register("/sw.js", { scope: "/", updateViaCache: "none" })
        .then(r => { if (alive) { registration = r; void r.update().catch(() => {}); } })
        .catch(() => { /* version check still available if SW registration fails */ });
      navigator.serviceWorker.addEventListener("controllerchange", workerChanged);
    }
    window.addEventListener("focus", resume);
    window.addEventListener("pageshow", resume);
    window.addEventListener("online", resume);
    window.addEventListener("offline", offline);
    window.addEventListener(checkEvent, manual);
    document.addEventListener("visibilitychange", resume);
    const timer = window.setInterval(resume, PWA_CHECK_INTERVAL);
    void check();
    return () => {
      alive = false; controller?.abort(); clearInterval(timer);
      window.removeEventListener("focus", resume);
      window.removeEventListener("pageshow", resume);
      window.removeEventListener("online", resume);
      window.removeEventListener("offline", offline);
      window.removeEventListener(checkEvent, manual);
      document.removeEventListener("visibilitychange", resume);
      if ("serviceWorker" in navigator) navigator.serviceWorker.removeEventListener("controllerchange", workerChanged);
    };
  }, [enabled]);

  const target = status.latest && status.latest !== releaseVersion ? status.latest : null;
  const safe = ready && isSafeUpdatePage(page, role);
  const dismissKey = target ? target + "|" + page : null;
  useEffect(() => {
    if (!enabled || !target || !safe || !online || dismissed === dismissKey || !status.checkedAt || Date.now() - status.checkedAt > PWA_CHECK_INTERVAL || !isVisibleOnline() || reloading.current) return;
    // Allow navigation from an informational page to an editing page to cancel.
    const timer = window.setTimeout(() => {
      if (!isVisibleOnline() || isEditing() || reloading.current || !rememberAttempt(target, true)) return;
      reloading.current = true;
      window.setTimeout(() => { reloading.current = false; }, 8000);
      location.reload();
    }, 1800);
    return () => window.clearTimeout(timer);
  }, [enabled, target, safe, page, role, online, status.sequence, status.checkedAt, dismissed, dismissKey]);

  if (!enabled || (!target && !status.message && !checking)) return null;
  if (target && dismissed === dismissKey && !checking) return null;
  return (
    <section className="pwa-update-notice" aria-label="Pembaruan SI-BMS" aria-live="polite">
      <div className="pwa-update-heading">
        <RefreshCw size={19} />
        <strong>{target ? "Versi baru SI-BMS " + target : checking ? "Memeriksa pembaruan…" : "Pembaruan SI-BMS"}</strong>
        <button type="button" className="icon-btn" aria-label="Tutup pemberitahuan pembaruan" onClick={() => {
          setDismissed(dismissKey); setStatus(s => ({ ...s, message: undefined }));
        }}><X size={17} /></button>
      </div>
      {target ? <>
        <p>{!online ? "Pembaruan menunggu koneksi internet." : safe
          ? "Aplikasi akan mencoba memuat versi terbaru di halaman ini. Jika belum berubah, tunggu deployment siap atau pilih Perbarui sekarang."
          : "Selesaikan dahulu pengisian, aktivasi akun, atau pembagian password. Aplikasi tidak akan memaksa muat ulang di halaman kerja."}</p>
        <div className="pwa-update-actions">
          <button type="button" className="btn primary" disabled={!online} onClick={() => {
            if (reloading.current || !isVisibleOnline()) return;
            if ((!safe || isEditing()) && !confirm("Pastikan semua pekerjaan, pengisian formulir dan pembagian password telah selesai. Muat ulang SI-BMS sekarang?")) return;
            if (!rememberAttempt(target, false)) return;
            reloading.current = true;
            window.setTimeout(() => { reloading.current = false; }, 8000);
            location.reload();
          }}>Perbarui sekarang</button>
          <button type="button" className="btn secondary" onClick={() => setDismissed(dismissKey)}>Nanti</button>
        </div>
      </> : <p>{checking ? "Memeriksa versi aplikasi di server." : status.message}</p>}
      {target && status.message && <small>{status.message}</small>}
    </section>
  );
}
