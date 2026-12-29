import { releaseVersion, guideUpdated } from "./release";
import { requestPwaUpdateCheck } from "./pwa-update";
import { useEffect, useState } from "react";
import {
  ArrowRight,
  BookOpen,
  CheckCircle2,
  Download,
  HandHeart,
  HelpCircle,
  MessageCircle,
  ShieldCheck,
  Search,
  Smartphone,
  UserPlus,
  Users,
} from "lucide-react";
import { captchaSiteKey, demo } from "./api";
import type { Profile } from "./model";
import { useSubmissionReadiness } from "./submission-readiness";

export const services = [
  {
    id: "bantuan",
    label: "Permohonan bantuan",
    icon: HandHeart,
    description:
      "Jelaskan kebutuhan bantuan, domisili, dan informasi singkat agar pengurus dapat meninjau permohonan.",
    action: "Ajukan bantuan",
  },
  {
    id: "pendampingan",
    label: "Permohonan pendampingan",
    icon: Users,
    description:
      "Jelaskan permasalahan, pendampingan yang dibutuhkan, serta cara pengurus dapat menghubungi Anda.",
    action: "Ajukan pendampingan",
  },
  {
    id: "pengaduan",
    label: "Pengaduan",
    icon: MessageCircle,
    description:
      "Sampaikan keluhan atau kejadian yang ingin ditindaklanjuti dengan uraian yang jelas dan faktual.",
    action: "Sampaikan pengaduan",
  },
  {
    id: "aspirasi",
    label: "Aspirasi / saran",
    icon: BookOpen,
    description:
      "Sampaikan masukan, usulan kegiatan, dan saran untuk pengembangan organisasi.",
    action: "Sampaikan aspirasi",
  },
  {
    id: "lainnya",
    label: "Layanan lainnya",
    icon: HelpCircle,
    description: "Gunakan jika kebutuhan Anda tidak termasuk kategori di atas.",
    action: "Ajukan layanan lainnya",
  },
] as const;

export function serviceFromRoute(path: string) {
  return services.find((s) => path === "aspiration/" + s.id);
}
export function serviceFromTitle(title: string) {
  return services.find((s) => title.startsWith("[" + s.label + "] "));
}
export function serviceTitleBody(title: string) {
  const service = serviceFromTitle(title);
  return service ? title.slice(service.label.length + 3) : title;
}
export function withService(id: string, title: string) {
  const service = services.find((s) => s.id === id);
  return service ? "[" + service.label + "] " + title : title;
}
export function Tagline() {
  return (
    <div className="bms-tagline" aria-label="Satu Tanah, Satu Darah, Satu Hati">
      <span>Satu Tanah</span>
      <span>Satu Darah</span>
      <span>Satu Hati</span>
    </div>
  );
}

type InstallEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: string }>;
};
export function InstallPanel() {
  const [installEvent, setInstallEvent] = useState<InstallEvent | null>(() =>
    getInstallEvent(),
  );
  const [installed, setInstalled] = useState(
    () =>
      window.matchMedia("(display-mode: standalone)").matches ||
      Boolean((navigator as Navigator & { standalone?: boolean }).standalone),
  );
  const [message, setMessage] = useState("");
  useEffect(() => {
    const update = () => setInstallEvent(getInstallEvent());
    const complete = () => {
      setInstalled(true);
      setInstallEvent(null);
    };
    window.addEventListener("bms-install-ready", update);
    window.addEventListener("appinstalled", complete);
    return () => {
      window.removeEventListener("bms-install-ready", update);
      window.removeEventListener("appinstalled", complete);
    };
  }, []);
  async function install() {
    if (!installEvent) return;
    try {
      await installEvent.prompt();
      const choice = await installEvent.userChoice;
      if (choice.outcome === "accepted")
        setMessage(
          "Permintaan pemasangan diterima. Periksa ikon SI-BMS pada perangkat.",
        );
      else
        setMessage(
          "Pemasangan dibatalkan. Anda dapat menggunakan menu browser untuk memasang kapan saja.",
        );
    } catch {
      setMessage("Gunakan menu browser untuk memasang SI-BMS.");
    } finally {
      clearInstallEvent();
      setInstallEvent(null);
    }
  }
  return (
    <section className="panel public-install" id="install-app">
      <div className="public-install-heading">
        <span className="quick-icon">
          <Smartphone />
        </span>
        <div>
          <h2>Pasang SI-BMS di perangkat</h2>
          <p>
            Tambahkan ikon aplikasi ke layar utama agar mudah dibuka kembali.
          </p>
        </div>
      </div>
      {demo ? (
        <div className="notice">
          Ini adalah pratinjau. Pemasangan PWA tersedia pada website operasional
          melalui HTTPS.
        </div>
      ) : installed ? (
        <div className="success">SI-BMS sedang dibuka sebagai aplikasi.</div>
      ) : installEvent ? (
        <button className="btn primary" onClick={install}>
          <Download size={17} /> Pasang SI-BMS
        </button>
      ) : null}
      <div className="install-device-grid">
        <div>
          <h3>iPhone / iPad</h3>
          <ol>
            <li>Buka website SI-BMS di Safari.</li>
            <li>Ketuk Bagikan, lalu Tambah ke Layar Utama.</li>
            <li>
              Aktifkan Buka sebagai App Web jika tersedia, lalu ketuk Tambah.
            </li>
          </ol>
        </div>
        <div>
          <h3>Android / komputer</h3>
          <ol>
            <li>Buka website SI-BMS di Chrome atau Edge.</li>
            <li>
              Pilih Pasang aplikasi atau Tambahkan ke layar utama pada menu
              browser (jika tersedia).
            </li>
            <li>Buka ikon SI-BMS dari perangkat.</li>
          </ol>
        </div>
      </div>
      <p className="public-guide-note">
        Pendaftaran, pengaduan, login, dan pengelolaan data memerlukan internet.
        Tidak ada penyimpanan pengajuan atau data pengurus secara offline.
      </p>
      <p className="public-guide-note">
        PWA yang sudah dipasang tidak perlu dipasang ulang untuk versi aplikasi baru.
        Saat online, SI-BMS memeriksa versi saat dibuka, kembali aktif, atau setiap tiga menit selama aktif.
        Pembaruan otomatis berlangsung di halaman baca yang aman; jika sedang mengisi data, selesaikan pekerjaan lalu pilih Perbarui sekarang.
        Pembaruan hanya tersedia saat terhubung ke internet.
      </p>
      {!demo && <div className="mp-actions"><small>Versi aplikasi: {releaseVersion}</small><button type="button" className="btn secondary" onClick={requestPwaUpdateCheck}>Periksa pembaruan</button></div>}
      {message && (
        <p role="status" className="notice">
          {message}
        </p>
      )}
    </section>
  );
}
// Capture the one-time event as early as possible, including before the user opens the guide.
let pendingInstall: InstallEvent | null = null;
function getInstallEvent() {
  return pendingInstall;
}
function clearInstallEvent() {
  pendingInstall = null;
  window.dispatchEvent(new Event("bms-install-ready"));
}
if (typeof window !== "undefined" && !demo) {
  window.addEventListener("beforeinstallprompt", (e) => {
    e.preventDefault();
    pendingInstall = e as InstallEvent;
    window.dispatchEvent(new Event("bms-install-ready"));
  });
  window.addEventListener("appinstalled", clearInstallEvent);
}
function available(profile: Profile, registration: boolean) {
  return (
    (registration ? profile.registrationOpen : profile.aspirationOpen) ===
      "Ya" &&
    (demo || Boolean(profile.privacy.trim() && captchaSiteKey))
  );
}
export function PublicGuide({
  profile,
  go,
}: {
  profile: Profile;
  go: (s: string) => void;
}) {
  const readiness = useSubmissionReadiness(
    false,
    Boolean(available(profile, true) || available(profile, false)),
  );
  const serverReady = demo || readiness.result?.ready === true;
  const registration = available(profile, true) && serverReady,
    submissions = available(profile, false) && serverReady;
  return (
    <div className="public-guide">
      <p className="muted">
        Panduan SI-BMS {releaseVersion} · Diperbarui {guideUpdated}
      </p>
      <section className="panel mp-stack">
        <h2>Identitas Bala dan struktur organisasi</h2>
        <p>Daftar cukup satu kali. Jika sudah menjadi Bala aktif, gunakan nomor KTA yang telah diterbitkan dan hubungi admin untuk koreksi profil; jangan mendaftar ulang. Pengajuan duplikat dapat diarsipkan setelah identitas dikonfirmasi.</p>
        <p>Masuk akun pribadi → Profil → Atur foto / ID card, atau KTA & ID card → Atur foto / cetak ID card. Pilih foto JPG/PNG/WebP maksimal 5 MB, seret atau gunakan slider untuk posisi, perbesar, putar, lalu Simpan foto. Foto hasil crop disimpan privat di Supabase; hanya Bala pemilik akun, Admin Utama dan Sekretaris yang berwenang mengelola identitas berhak mengakses foto Bala aktif. Foto opsional dan dapat diganti/dihapus. Pilih file asli untuk crop ulang dari awal. Nama lengkap beserta gelar otomatis menyesuaikan ukuran huruf agar satu baris. ID card menampilkan jabatan dan bidang aktif yang tertaut di kepengurusan; bila tidak ada tampil Anggota. Jika ada lebih dari satu jabatan, pilih pada kartu. Mintalah admin memperbaiki jabatan atau bidang jika keliru; data tidak diisi sendiri. Jika jabatan gagal dimuat, coba muat ulang sebelum mencetak. Unduh PNG depan/belakang atau Cetak / Simpan PDF (54 × 86 mm, skala 100%). KTA tetap berlaku; QR hanya memeriksa keanggotaan aktif. Jangan bagikan foto atau password pribadi.</p>
        <p>Profil → Struktur kepengurusan: pilih unit dan Diagram/Daftar. Koordinator ditampilkan di atas Anggota masing-masing bidang, termasuk pada Daftar. Jabatan setara diurutkan menurut nomor urut KTA aktif dari kecil ke besar, tanpa menampilkan nomor; pengurus yang belum memiliki tautan KTA aktif berada di akhir kelompok. Sistem hanya menampilkan jabatan aktif dan diizinkan tampil publik.</p>
        <button className="btn secondary" onClick={()=>go("profile")}>Lihat struktur kepengurusan</button>
      </section>
      <section className="panel mp-stack">
        <h2>Layanan akun pribadi Bala 2.2.0</h2>
        <p>Setelah calon Bala diverifikasi dan akun pribadi dibuat Admin Utama, masuk dengan nomor KTA dan password pribadi pada halaman login yang sama. Akun sosialisasi tidak memberikan akses ini.</p>
        <ol>
          <li>Iuran & bukti: lihat penerimaan sukarela dan cetak / simpan PDF; ajukan konfirmasi dengan nominal, tanggal, metode dan referensi bukti. Tunggu verifikasi. Tidak ada pembayaran online atau tagihan otomatis.</li>
          <li>Notifikasi: buka informasi organisasi dan tandai dibaca; muat ulang untuk informasi terbaru saat online.</li>
          <li>Partisipasi: pilih rencana Hadir/Tidak hadir/Belum pasti untuk kegiatan terbuka. Riwayat aktual muncul setelah dicatat admin.</li>
          <li>Usulan program: kirim judul dan uraian, pantau tindak lanjut. Keputusan program melalui forum yang berwenang.</li>
          <li>Perpustakaan: baca isi/ringkasan dan unduh PDF dokumen resmi yang diterbitkan organisasi.</li>
        </ol>
        <p>Menu profil, KTA, koreksi, laporan dan layanan tetap tersedia sesuai hak akses. Kata sandi dapat diubah sukarela. Jangan menggunakan akun Bala lain.</p>
      </section>
      <div className="public-guide-jumps" aria-label="Langsung ke bagian">
        <button className="btn primary" onClick={() => go("track")}>
          <Search size={17} /> Lacak pengajuan
        </button>
        <button
          className="btn secondary"
          onClick={() =>
            document
              .getElementById("join-guide")
              ?.scrollIntoView({ block: "start" })
          }
        >
          <UserPlus size={17} /> Pendaftaran anggota
        </button>
        <button
          className="btn secondary"
          onClick={() =>
            document
              .getElementById("public-services")
              ?.scrollIntoView({ block: "start" })
          }
        >
          <HandHeart size={17} /> Bantuan & pengaduan
        </button>
        <button
          className="btn secondary"
          onClick={() =>
            document
              .getElementById("install-app")
              ?.scrollIntoView({ block: "start" })
          }
        >
          <Smartphone size={17} /> Pasang aplikasi
        </button>
      </div>
      <section className="panel public-join" id="join-guide">
        <div className="public-join-text">
          <span className="kicker">Keanggotaan</span>
          <h2>Menjadi anggota BMS</h2>
          <p>
            Calon anggota dapat mengajukan pendaftaran sendiri melalui website,
            tanpa akun pengurus. Akun pengurus menggunakan email terpisah; penautan identitas tidak mengganti akun pribadi Bala. Jika kesulitan, hubungi sekretariat agar
            pendataan dapat dibantu.
          </p>
          <ol className="public-steps">
            <li>
              <strong>Isi formulir</strong>
              <span>
                Nama lengkap, nomor kontak aktif, domisili, dan email apabila
                ada.
              </span>
            </li>
            <li>
              <strong>Kirim pengajuan</strong>
              <span>
                Baca kebijakan privasi dan setujui penggunaan data, lalu ikuti
                verifikasi keamanan.
              </span>
            </li>
            <li>
              <strong>Tunggu verifikasi</strong>
              <span>
                Pengurus akan meninjau kelengkapan dan syarat keanggotaan sesuai
                ketentuan organisasi. Hubungi kontak resmi untuk menanyakan
                perkembangan.
              </span>
            </li>
            <li>
              <strong>Terima KTA</strong>
              <span>
                Jika aktivasi disetujui dan tersimpan, nomor anggota dibuat.
                Nomor tetap saat data profil diperbarui. Pengurus dapat
                menerbitkan KTA dengan QR untuk verifikasi keanggotaan dan
                semboyan Satu Tanah, Satu Darah, Satu Hati.
              </span>
            </li>
          </ol>
          <div className="guide-actions">
            <button
              className="btn primary"
              onClick={() => go(registration ? "register" : "contact")}
            >
              <UserPlus size={18} />
              {registration ? "Daftar anggota" : "Hubungi sekretariat"}
            </button>
            <button className="btn secondary" onClick={() => go("profile")}>
              Lihat profil dan AD/ART <ArrowRight size={16} />
            </button>
          </div>
          {!registration && (
            <p className="public-guide-note">
              Pendaftaran online belum tersedia. Hubungi pengurus untuk
              informasi.
            </p>
          )}
        </div>
        <div className="public-join-aside">
          <span className="quick-icon">
            <ShieldCheck />
          </span>
          <h3>Data Anda tetap privat</h3>
          <p>
            Data pendaftaran tidak ditampilkan secara umum. QR KTA hanya untuk
            pemeriksaan status anggota.
          </p>
          <button className="text-btn" onClick={() => go("privacy")}>
            Kebijakan privasi <ArrowRight size={16} />
          </button>
        </div>
      </section>
      <section id="public-services">
        <div className="heading-row">
          <div>
            <span className="kicker">Layanan masyarakat</span>
            <h2>Apa yang dapat kami bantu?</h2>
            <p>
              Pilih layanan sesuai kebutuhan. Pengajuan akan masuk ke daftar
              internal pengurus.
            </p>
          </div>
        </div>
        {!submissions && (
          <div className="notice">
            Formulir layanan online belum tersedia. Hubungi kontak resmi
            organisasi.
          </div>
        )}
        <div className="public-service-grid">
          {services.map((s) => {
            const Icon = s.icon;
            return (
              <article className="panel public-service-card" key={s.id}>
                <span className="quick-icon">
                  <Icon />
                </span>
                <h3>{s.label}</h3>
                <p>{s.description}</p>
                <button
                  className="btn secondary"
                  onClick={() =>
                    go(submissions ? "aspiration/" + s.id : "contact")
                  }
                >
                  {submissions ? s.action : "Hubungi pengurus"}{" "}
                  <ArrowRight size={16} />
                </button>
              </article>
            );
          })}
        </div>
        <div className="panel public-followup">
          <h3>Bagaimana pengajuan ditangani?</h3>
          <ol className="public-steps">
            <li>
              <strong>Ajukan</strong>
              <span>
                Pilih jenis layanan. Beri judul dan uraian secukupnya, sertakan
                kontak aktif jika ingin dihubungi.
              </span>
            </li>
            <li>
              <strong>Diterima dan ditinjau</strong>
              <span>
                Pengurus mencatat, menelaah kebutuhan, dan menentukan tindak
                lanjut sesuai kewenangan serta kapasitas organisasi.
              </span>
            </li>
            <li>
              <strong>Tindak lanjut</strong>
              <span>
                Pengurus dapat menghubungi Anda bila kontak tersedia. Simpan
                nomor dan kode akses yang tampil setelah pengiriman. Periksa
                status melalui Lacak pengajuan; hubungi sekretariat bila perlu
                penjelasan.
              </span>
            </li>
          </ol>
          <div className="notice">
            Tidak perlu mengirim NIK, kata sandi, dokumen sensitif, atau data
            pihak lain yang tidak diperlukan. Formulir bukan layanan darurat,
            bukan jaminan bantuan atau pendampingan, dan tidak memiliki jadwal
            respons yang dijamin. Dalam keadaan darurat, hubungi layanan resmi
            yang sesuai.
          </div>
          <button className="text-btn" onClick={() => go("contact")}>
            Kontak resmi BMS <ArrowRight size={16} />
          </button>
        </div>
      </section>
      <section className="panel public-followup" id="bala-guide">
        <h2>Sudah menjadi Bala? Masuk dengan nomor anggota</h2>
        <p>
          Jika telah didata melalui kepengurusan, tidak perlu mendaftar ulang.
          Setelah verifikasi, KTA dapat diterbitkan tanpa akun login. Admin
          membuat akun atas permintaan atau kebutuhan organisasi.
        </p>
        <ol className="public-steps">
          <li>
            <strong>Terima nomor anggota</strong>
            <span>
              Lihat nomor KTA sendiri atau daftar internal admin. Nomor anggota
              menjadi username.
            </span>
          </li>
          <li>
            <strong>Terima password pribadi dari Admin Utama</strong>
            <span>
              Admin dapat mengaktifkan akun secara kolektif dengan password awal
              seragam atau password unik. Password diberikan melalui chat pribadi,
              bukan di grup. Gunakan hanya nomor KTA sendiri; jangan membuka akun Bala lain. Tidak perlu email aktif atau OTP.
            </span>
          </li>
          <li>
            <strong>Masuk dengan nomor KTA dan password pribadi</strong>
            <span>
              Selesaikan Turnstile. Tidak wajib mengganti password pertama.
              Buka pintasan Profil & koreksi, KTA digital, Riwayat iuran,
              Laporan internal, Pengaduan & layanan serta Kata sandi.
            </span>
          </li>
          <li>
            <strong>Jika masih memakai password sosialisasi lama</strong>
            <span>
              Akses bersama lama hanya menampilkan informasi publik. Minta
              akun pribadi kepada admin; akses bersama dicabut saat akun
              pribadi baru berhasil dibuat. Data anggota tidak berubah.
            </span>
          </li>
          <li>
            <strong>Ubah atau lupa password</strong>
            <span>
              Menu Kata sandi dapat dibuka kapan saja untuk perubahan sukarela. Jika lupa, pilih Lupa kata sandi → Bala — nomor KTA → Hubungi sekretariat. Admin memeriksa identitas dan memberi password baru secara privat. Akun lama terbatas memerlukan ubah password atau reset admin agar layanan pribadi kembali terbuka.
            </span>
          </li>
        </ol>
        <p className="notice">
          Pengaduan internal hanya tersedia jika ada akun penerima berwenang.
          Hubungi sekretariat melalui jalur pribadi jika belum tersedia. Jangan
          bagikan kata sandi, OTP, atau kode pelacakan.
        </p>
        <div className="guide-actions">
          <button className="btn primary" onClick={() => go("login")}>
            Masuk SI-BMS
          </button>
          <button className="btn secondary" onClick={() => go("contact")}>
            Hubungi pengurus
          </button>
        </div>
      </section>
      <section className="panel public-followup">
        <h2>Sudah pernah mengajukan?</h2>
        <p>
          Masukkan nomor dan kode akses pada bukti penerimaan untuk melihat
          status dan riwayat perubahan. Jangan membagikan kode kepada orang
          lain.
        </p>
        <button className="btn primary" onClick={() => go("track")}>
          <Search size={17} /> Lacak status pengajuan
        </button>
      </section>
      <InstallPanel />
    </div>
  );
}
