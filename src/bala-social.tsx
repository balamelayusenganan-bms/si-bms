import React from "react";
import { Entry } from "./model";
import { releaseVersion } from "./release";
import { Tagline } from "./public-guide";

// Only public feed and navigation are accepted here. No private record fetching.
export function SocialContent({
  published,
  go,
  legacy = false,
}: {
  published: Entry[];
  go: (s: string) => void;
  legacy?: boolean;
}) {
  return (
    <>
      <section className="mp-hero">
        <span>Akses sosialisasi lama • terbatas</span>
        <h1>Selamat datang di SI-BMS</h1>
        <p>
          Anda menggunakan akses pengenalan lama. Untuk memakai seluruh layanan
          keanggotaan, masuk dengan nomor KTA dan password pribadi dari Admin Utama.
        </p>
      </section>
      <section className="panel mp-stack">
        <h2>Panduan & informasi</h2>
        <div className="mp-actions">
          <button className="btn primary" onClick={() => go("guide")}>
            Panduan SI-BMS
          </button>
          <button className="btn secondary" onClick={() => go("profile")}>
            Profil organisasi
          </button>
          <button className="btn secondary" onClick={() => go("news")}>
            Berita
          </button>
          <button className="btn secondary" onClick={() => go("agenda")}>
            Kegiatan
          </button>
        </div>
        {published
          .filter((x) => ["article", "activity"].includes(x.kind))
          .slice(0, 5)
          .map((x) => (
            <article className="mp-request" key={x.id}>
              <strong>{x.title}</strong>
              <small>{x.kind === "activity" ? "Kegiatan" : "Berita"}</small>
            </article>
          ))}
      </section>
      <section className="panel mp-stack">
        <h2>Layanan pribadi Bala</h2>
        <p>
          Profil pribadi, KTA digital, koreksi data, riwayat iuran, laporan
          internal dan pengaduan internal tidak tersedia dengan kata sandi
          sosialisasi.
        </p>
        <p>
          {legacy
            ? "Untuk membuka layanan pribadi dari akun lama, Anda dapat memilih ubah kata sandi secara sukarela atau meminta reset pribadi kepada Admin Utama."
            : "SI-BMS 2.1.8 mengutamakan akun layanan anggota. Admin dapat mengaktifkannya secara kolektif; password pribadi harus diberikan langsung kepada tiap anggota. Tidak perlu email, OTP, atau wajib ganti password. Akses sosialisasi lama tidak dapat digunakan untuk mengakses data anggota."}
        </p>
        <div className="mp-actions">
          {!legacy && <button className="btn primary" onClick={() => go("login")}>Masuk dengan akun pribadi</button>}
          <button className="btn secondary" onClick={() => go("contact")}>
            Minta akun pribadi ke sekretariat
          </button>
        </div>
      </section>
    </>
  );
}
export function SocialPortal({
  published,
  go,
  logout,
}: {
  published: Entry[];
  go: (s: string) => void;
  logout: () => void;
}) {
  return (
    <div className="mp-shell">
      <header className="mp-header">
        <div>
          <small>SI-BMS {releaseVersion}</small>
          <h2>Ruang Sosialisasi Bala</h2>
        </div>
        <div className="mp-actions">
          <button className="btn secondary" onClick={() => go("home")}>
            Website publik
          </button>
          <button className="btn secondary" onClick={logout}>
            Keluar
          </button>
        </div>
      </header>
      <main className="mp-body mp-stack">
        <SocialContent published={published} go={go} />
      </main>
      <footer className="admin-footer">
        <Tagline />
      </footer>
    </div>
  );
}
