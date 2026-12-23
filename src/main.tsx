import React, { useEffect, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import {
  ArrowUpRight,
  ArrowRight,
  BookOpen,
  CalendarDays,
  CheckCircle2,
  ChevronDown,
  ClipboardList,
  FileText,
  FolderArchive,
  Globe,
  HandHeart,
  Home,
  Landmark,
  LayoutDashboard,
  LogIn,
  LogOut,
  Menu,
  MessageCircle,
  Package,
  Plus,
  Search,
  Settings,
  ShieldCheck,
  Users,
  Wallet,
  X,
  Download,
  Pencil,
  Trash2,
  ExternalLink,
  Mountain,
  History,
  Network,
  CreditCard,
  Paperclip,
  Printer,
  ImageIcon,
  BookOpenCheck,
  RefreshCw,
  AlertCircle,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import {
  demo,
  captchaSiteKey,
  getPublic,
  getRecords,
  getProfile,
  saveProfile,
  saveRecord,
  deleteRecord,
  submitPublic,
  currentRole,
  signIn,
  signOut,
  getAudit,
  getPrivateProfile,
  createOutput,
  supabase,
  getServiceCases,
  getServiceAssignees,
} from "./api";
import {
  Entry,
  Kind,
  Profile,
  Role,
  modules,
  kinds,
  initialProfile,
  rupiah,
  readableDate,
  entry,
  safeUrl,
  Output,
  templateFor,
} from "./model";
import "./styles.css";
import { useSubmissionReadiness } from "./submission-readiness";
import {
  AttachmentModal,
  KtaModal,
  OutputModal,
  OutputsView,
  VerifyView,
  UploadImage,
  Captcha,
} from "./extras";
import { AdminGuide, RegistrationShare } from "./guide";
import {
  ReceiptCard,
  TrackView,
  ServiceSummary,
  ServiceCaseModal,
  exportServiceRegister,
} from "./services";
import type {
  ServiceReceipt,
  ServiceCase,
  ServiceAssignee,
} from "./service-model";
import {
  PublicGuide,
  Tagline,
  services,
  serviceFromRoute,
  serviceFromTitle,
  serviceTitleBody,
  withService,
} from "./public-guide";
const iconMap: Record<Kind, LucideIcon> = {
  member: Users,
  board: Landmark,
  program: ClipboardList,
  activity: CalendarDays,
  article: BookOpen,
  aspiration: MessageCircle,
  letter: FileText,
  meeting: Users,
  finance: Wallet,
  asset: Package,
  document: FolderArchive,
  unit: Network,
};
const roles: Record<Role, string> = {
  admin: "Admin utama",
  editor: "Pengelola konten",
  bendahara: "Bendahara",
  reviewer: "Verifikator",
};
const route = () => location.hash.slice(1) || "home";
function App() {
  const [page, S] = useState(route),
    [mobile, SM] = useState(false),
    [role, SR] = useState<Role | null>(null),
    [profile, SP] = useState(initialProfile),
    [published, SPub] = useState<Entry[]>([]),
    [records, SD] = useState<Entry[]>([]),
    [error, SE] = useState(""),
    [toast, ST] = useState(""),
    [ready, SRd] = useState(false);
  const go = (p: string) => {
    location.hash = p;
    SM(false);
  };
  useEffect(() => {
    const on = () => {
      S(route());
      SM(false);
      window.scrollTo(0, 0);
    };
    window.addEventListener("hashchange", on);
    return () => window.removeEventListener("hashchange", on);
  }, []);
  const reload = async (r: Role | null = role) => {
    try {
      const [p, pub] = await Promise.all([getProfile(), getPublic()]);
      SP(r === "admin" ? await getPrivateProfile() : p);
      SPub(pub);
      if (r) SD(await getRecords());
      else SD([]);
      SE("");
    } catch (e) {
      SE((e as Error).message);
    }
  };
  useEffect(() => {
    currentRole()
      .then(async (r) => {
        SR(r);
        await reload(r);
      })
      .catch((e) => SE(e.message))
      .finally(() => SRd(true));
  }, []);
  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => ST(""), 4200);
    return () => clearTimeout(t);
  }, [toast]);
  useEffect(() => {
    document.documentElement.style.setProperty(
      "--green",
      /^#[a-f0-9]{6}$/i.test(profile.primary) ? profile.primary : "#111111",
    );
    document.documentElement.style.setProperty(
      "--gold",
      /^#[a-f0-9]{6}$/i.test(profile.gold) ? profile.gold : "#d4af37",
    );
  }, [profile.primary, profile.gold]);
  useEffect(() => {
    if (!supabase) return;
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event) => {
      if (event === "SIGNED_OUT") {
        SR(null);
        SD([]);
      }
    });
    return () => subscription.unsubscribe();
  }, []);
  const admin = page.startsWith("admin"),
    current = page.split("/")[1] || "dashboard";
  const allowed = (k: Kind) => !!role && modules[k].roles.includes(role);
  const logged = async (r: Role) => {
    SR(r);
    await reload(r);
    go("admin/dashboard");
    ST("Berhasil masuk");
  };
  const logout = async () => {
    try {
      await signOut();
      SR(null);
      SD([]);
      go("home");
      ST("Anda telah keluar");
    } catch (e) {
      SE((e as Error).message);
    }
  };
  const notify = (s: string) => ST(s);
  const brand = (
    <>
      <span className="logo">
        {safeUrl(profile.logo) ? (
          <img src={safeUrl(profile.logo)} alt="Logo BMS" />
        ) : (
          <span>
            BM<span>S</span>
          </span>
        )}
      </span>
      <span className="brand-text">
        Bala Melayu <strong>Senganan</strong>
      </span>
    </>
  );
  const nav = [
    ["home", "Beranda"],
    ["profile", "Profil"],
    ["culture", "Adat & budaya"],
    ["news", "Berita"],
    ["agenda", "Kegiatan"],
    ["gallery", "Galeri"],
    ["contact", "Kontak"],
    ["guide", "Panduan & layanan"],
  ];
  return (
    <>
      {demo && (
        <div className="demo-strip">
          <span>
            <ShieldCheck size={14} /> Mode pratinjau · data hanya tersimpan di
            browser ini. Jangan masukkan data pribadi nyata.
          </span>
        </div>
      )}
      {error && (
        <div className="error global-error">
          {error}
          <button onClick={() => SE("")} aria-label="Tutup pesan">
            <X size={16} />
          </button>
        </div>
      )}
      {!ready ? (
        <div className="loading">Memuat portal…</div>
      ) : admin && role ? (
        <div className="workspace">
          <aside className={"side " + (mobile ? "open" : "")}>
            <button className="brand side-brand" onClick={() => go("home")}>
              {brand}
            </button>
            <button
              className="side-item mobile-toggle"
              onClick={() => SM(false)}
            >
              <X /> Tutup menu
            </button>
            <div className="section-label">RUANG PENGELOLA</div>
            <button
              className={
                "side-item " + (current === "dashboard" ? "active" : "")
              }
              onClick={() => go("admin/dashboard")}
            >
              <LayoutDashboard /> Dashboard
            </button>
            {kinds.filter(allowed).map((k) => {
              const I = iconMap[k];
              return (
                <button
                  key={k}
                  className={"side-item " + (current === k ? "active" : "")}
                  onClick={() => go("admin/" + k)}
                >
                  <I /> {modules[k].label}
                </button>
              );
            })}
            <div className="section-label">SISTEM</div>
            <button
              className={"side-item " + (current === "outputs" ? "active" : "")}
              onClick={() => go("admin/outputs")}
            >
              <Printer /> Dokumen otomatis
            </button>
            {role === "admin" && (
              <>
                <button
                  className={
                    "side-item " + (current === "guide" ? "active" : "")
                  }
                  onClick={() => go("admin/guide")}
                >
                  <BookOpenCheck /> Panduan Admin
                </button>
                <button
                  className={
                    "side-item " + (current === "settings" ? "active" : "")
                  }
                  onClick={() => go("admin/settings")}
                >
                  <Settings /> Profil website
                </button>
                <button
                  className={
                    "side-item " + (current === "audit" ? "active" : "")
                  }
                  onClick={() => go("admin/audit")}
                >
                  <History /> Riwayat aktivitas
                </button>
              </>
            )}
            <button
              className={"side-item " + (current === "report" ? "active" : "")}
              onClick={() => go("admin/report")}
            >
              <FileText /> Laporan
            </button>
            <button className="side-item" onClick={() => go("home")}>
              <Globe /> Lihat website
            </button>
            <button className="side-item" onClick={logout}>
              <LogOut /> Keluar
            </button>
          </aside>
          <main className="desk">
            <header className="desk-header">
              <button
                className="icon-btn mobile-toggle"
                aria-label="Menu pengelola"
                onClick={() => SM(!mobile)}
              >
                <Menu />
              </button>
              <div>
                <small>SI BMS / Ruang pengelola</small>
                <strong>
                  {current === "dashboard"
                    ? "Dashboard"
                    : current === "report"
                      ? "Laporan"
                      : current === "outputs"
                        ? "Dokumen otomatis"
                        : current === "guide"
                          ? "Panduan Admin"
                          : current === "settings"
                            ? "Profil website"
                            : current === "audit"
                              ? "Riwayat aktivitas"
                              : modules[current as Kind]?.label || "Dashboard"}
                </strong>
              </div>
              <span className="role">
                <span className="avatar">{roles[role][0]}</span>
                {roles[role]}
              </span>
            </header>
            <div className="desk-content">
              {current === "dashboard" ? (
                <Dashboard
                  records={records.filter((e) => allowed(e.kind))}
                  role={role}
                  go={go}
                />
              ) : current === "outputs" ? (
                <OutputsView role={role} />
              ) : current === "report" ? (
                <Report
                  records={records.filter((e) => allowed(e.kind))}
                  role={role}
                />
              ) : current === "guide" && role === "admin" ? (
                <AdminGuide profile={profile} records={records} go={go} />
              ) : current === "settings" && role === "admin" ? (
                <SettingsView
                  profile={profile}
                  onGuide={() => go("admin/guide")}
                  onSave={async (p) => {
                    const saved = await saveProfile(p);
                    SP(saved);
                    return saved;
                  }}
                />
              ) : current === "audit" && role === "admin" ? (
                <AuditView />
              ) : kinds.includes(current as Kind) &&
                allowed(current as Kind) ? (
                <ModuleView
                  key={page}
                  kind={current as Kind}
                  initialFilter={
                    current === "member" && page.split("/")[2] === "pending"
                      ? "Menunggu verifikasi"
                      : ""
                  }
                  go={go}
                  onRefresh={async () => reload()}
                  role={role}
                  profile={profile}
                  records={records}
                  onSave={async (e) => {
                    await saveRecord(e);
                    await reload();
                    notify("Data berhasil disimpan");
                  }}
                  onDelete={async (e) => {
                    await deleteRecord(e);
                    await reload();
                    notify("Data dihapus");
                  }}
                />
              ) : (
                <div className="panel">
                  <h2>Menu tidak tersedia</h2>
                  <p>Peran Anda tidak memiliki akses ke menu ini.</p>
                </div>
              )}
            </div>
            <footer className="admin-footer">
              <span>© {new Date().getFullYear()} Bala Melayu Senganan</span>
              <Tagline />
              <button className="text-btn" onClick={() => go("guide")}>
                Panduan publik <ArrowRight size={15} />
              </button>
            </footer>
          </main>
        </div>
      ) : (
        <>
          <header className="public-header">
            <button className="brand" onClick={() => go("home")}>
              {brand}
            </button>
            <nav className={mobile ? "open" : ""}>
              {nav.map(([p, n]) => (
                <button
                  key={p}
                  className={page === p ? "selected" : ""}
                  onClick={() => go(p)}
                >
                  {n}
                </button>
              ))}
            </nav>
            <button
              className="btn secondary login-nav"
              onClick={() => go(role ? "admin/dashboard" : "login")}
            >
              <LogIn size={16} /> {role ? "Dashboard" : "Pengurus"}
            </button>
            <button
              className="icon-btn mobile-toggle"
              onClick={() => SM(!mobile)}
              aria-label="Menu navigasi"
            >
              <Menu />
            </button>
          </header>
          <main className="public-main">
            {page === "home" ? (
              <>
                <section className="hero">
                  <div className="hero-content">
                    <div className="eyebrow">
                      <span /> Portal organisasi
                    </div>
                    <h1>
                      Bala Melayu
                      <br />
                      <em>Senganan.</em>
                    </h1>
                    <p>{profile.tagline}</p>
                    <div className="hero-actions">
                      <button
                        className="btn gold"
                        onClick={() => go("register")}
                      >
                        Pendaftaran anggota <ArrowRight size={19} />
                      </button>
                      <button
                        className="btn outline-light"
                        onClick={() => go("profile")}
                      >
                        Kenali organisasi
                      </button>
                    </div>
                  </div>
                  <div className="hero-decoration" aria-hidden="true">
                    <div className="woven"></div>
                    <div className="hero-monogram">
                      <div className="monogram-edge">
                        {safeUrl(profile.logo) ? (
                          <img
                            className="hero-logo"
                            src={safeUrl(profile.logo)}
                            alt="Logo resmi BMS"
                          />
                        ) : (
                          <span>BMS</span>
                        )}
                        <span className="monogram-small">MELAYU SENGANAN</span>
                      </div>
                    </div>
                  </div>
                </section>
                <section className="quick-grid">
                  <button onClick={() => go("culture")}>
                    <span className="quick-icon">
                      <BookOpen />
                    </span>
                    <span>
                      <strong>Adat & budaya</strong>
                      <small>Literasi dan informasi budaya</small>
                    </span>
                    <ArrowUpRight />
                  </button>
                  <button onClick={() => go("agenda")}>
                    <span className="quick-icon">
                      <CalendarDays />
                    </span>
                    <span>
                      <strong>Agenda kegiatan</strong>
                      <small>Ikuti kegiatan organisasi</small>
                    </span>
                    <ArrowUpRight />
                  </button>
                  <button onClick={() => go("guide")}>
                    <span className="quick-icon">
                      <HandHeart />
                    </span>
                    <span>
                      <strong>Panduan & layanan masyarakat</strong>
                      <small>Bantuan, pendampingan dan pengaduan</small>
                    </span>
                    <ArrowUpRight />
                  </button>
                </section>
                <section className="content-wrap">
                  <div className="heading-row">
                    <div>
                      <span className="kicker">Informasi publik</span>
                      <h2>Berita & kegiatan terbaru</h2>
                    </div>
                    <button className="text-btn" onClick={() => go("news")}>
                      Lihat berita <ArrowRight size={16} />
                    </button>
                  </div>
                  <PublicCards
                    entries={published
                      .filter((e) => e.kind !== "board")
                      .slice(0, 3)}
                    go={go}
                  />
                </section>
                <section className="join-banner">
                  <div>
                    <h2>Terhubung dengan BMS</h2>
                    <p>
                      Daftar anggota, ajukan bantuan atau sampaikan pengaduan
                      kepada pengurus.
                    </p>
                  </div>
                  <button className="btn primary" onClick={() => go("guide")}>
                    Panduan & layanan <ArrowRight size={17} />
                  </button>
                </section>
              </>
            ) : page === "profile" ? (
              <PublicPage
                title="Profil organisasi"
                subtitle="Bala Melayu Senganan"
              >
                <div className="profile-grid">
                  {[
                    ["Tentang organisasi", profile.about],
                    ["Visi", profile.vision],
                    ["Misi", profile.mission],
                    ["Legalitas", profile.legal],
                    ["AD/ART", profile.adart],
                  ].map(([title, value]) => (
                    <section className="panel" key={title}>
                      <h2>{title}</h2>
                      <p className="preserve">
                        {value ||
                          "Informasi resmi belum diterbitkan oleh pengurus."}
                      </p>
                    </section>
                  ))}
                </div>
                <section className="panel">
                  <h2>Struktur kepengurusan</h2>
                  {published.filter((e) => e.kind === "board").length ? (
                    <div className="board-grid">
                      {published
                        .filter((e) => e.kind === "board")
                        .map((e) => (
                          <div className="board-card" key={e.id}>
                            <span className="quick-icon">
                              <Users />
                            </span>
                            <div>
                              <strong>{e.title}</strong>
                              <p>
                                {e.data.position}{" "}
                                {e.data.unitName ? " · " + e.data.unitName : ""}
                              </p>
                              <small>
                                {e.data.start ? readableDate(e.data.start) : ""}
                                {e.data.end
                                  ? " – " + readableDate(e.data.end)
                                  : ""}
                              </small>
                            </div>
                          </div>
                        ))}
                    </div>
                  ) : (
                    <p>Struktur resmi belum diterbitkan.</p>
                  )}
                </section>
              </PublicPage>
            ) : page === "gallery" ? (
              <PublicPage
                title="Galeri"
                subtitle="Dokumentasi yang diterbitkan oleh pengurus"
              >
                <PublicCards
                  entries={published.filter(
                    (e) => e.kind !== "board" && !!safeUrl(e.data.photo),
                  )}
                  go={go}
                />
              </PublicPage>
            ) : page.startsWith("verify/") ? (
              <PublicPage
                title="Verifikasi KTA"
                subtitle="Pemeriksaan status keanggotaan"
              >
                <VerifyView token={page.split("/")[1]} />
              </PublicPage>
            ) : ["culture", "news", "agenda"].includes(page) ? (
              <PublicPage
                title={
                  page === "culture"
                    ? "Adat & budaya"
                    : page === "news"
                      ? "Berita dan publikasi"
                      : "Agenda kegiatan"
                }
                subtitle="Informasi terbaru dari organisasi"
              >
                <PublicCards
                  entries={published.filter((e) =>
                    page === "agenda"
                      ? e.kind === "activity"
                      : e.kind === "article" &&
                        (page === "culture"
                          ? e.data.category === "Adat dan budaya"
                          : true),
                  )}
                  go={go}
                />
              </PublicPage>
            ) : page.startsWith("detail/") ? (
              <PublicPage
                title={
                  published.find((e) => e.id === page.split("/")[1])?.title ||
                  "Informasi tidak tersedia"
                }
                subtitle="Publikasi organisasi"
              >
                {(() => {
                  const e = published.find((e) => e.id === page.split("/")[1]);
                  return e ? (
                    <article className="panel article">
                      <small>
                        {e.data.category} · {readableDate(e.data.date)}
                      </small>
                      {safeUrl(e.data.photo) && (
                        <img src={safeUrl(e.data.photo)} alt={e.title} />
                      )}
                      <p className="preserve">
                        {e.data.description || "Belum ada uraian."}
                      </p>
                      {e.data.place && <p>Lokasi: {e.data.place}</p>}
                    </article>
                  ) : (
                    <p>Artikel tidak ditemukan atau belum dipublikasikan.</p>
                  );
                })()}
              </PublicPage>
            ) : page === "track" ? (
              <PublicPage
                title="Lacak pengajuan"
                subtitle="Periksa perkembangan layanan dengan nomor pengajuan dan kode akses rahasia."
              >
                <TrackView />
              </PublicPage>
            ) : page === "guide" ? (
              <PublicPage
                title="Panduan & Layanan Masyarakat"
                subtitle="Pendaftaran anggota, bantuan, pendampingan dan pengaduan."
              >
                <PublicGuide profile={profile} go={go} />
              </PublicPage>
            ) : page === "register" ||
              page === "aspiration" ||
              !!serviceFromRoute(page) ? (
              <PublicForm
                key={page}
                profile={profile}
                kind={page === "register" ? "member" : "aspiration"}
                initialService={serviceFromRoute(page)?.id || ""}
                go={go}
                onSuccess={async () => {
                  await reload();
                  notify("Pengajuan berhasil disimpan");
                }}
              />
            ) : page === "privacy" ? (
              <PublicPage
                title="Kebijakan privasi"
                subtitle="Pengelolaan data pengajuan"
              >
                <div className="panel preserve">
                  {profile.privacy ||
                    "Kebijakan privasi resmi belum diterbitkan."}
                </div>
              </PublicPage>
            ) : page === "contact" ? (
              <PublicPage
                title="Kontak organisasi"
                subtitle="Hubungi pengurus Bala Melayu Senganan"
              >
                <div className="panel">
                  <h2>Sekretariat</h2>
                  <p className="preserve">
                    {profile.address || "Alamat sekretariat belum diterbitkan."}
                  </p>
                  <h2>Kontak</h2>
                  <p className="preserve">
                    {profile.contact || "Kontak resmi belum diterbitkan."}
                  </p>
                  <button className="btn primary" onClick={() => go("guide")}>
                    Panduan & layanan masyarakat
                  </button>
                </div>
              </PublicPage>
            ) : (
              <Login onLogin={logged} />
            )}
          </main>
          <footer className="footer">
            <div>
              <button className="brand" onClick={() => go("home")}>
                {brand}
              </button>
              <p>Portal informasi dan manajemen organisasi.</p>
            </div>
            <Tagline />
            <div className="footer-end">
              <div className="footer-links">
                <button onClick={() => go("profile")}>Profil</button>
                <button onClick={() => go("guide")}>Panduan publik</button>
                <button onClick={() => go("aspiration")}>
                  Pengaduan & aspirasi
                </button>
                <button onClick={() => go("track")}>Lacak pengajuan</button>
                <button onClick={() => go("contact")}>Kontak</button>
                <button onClick={() => go("privacy")}>Privasi</button>
              </div>
              <div>© {new Date().getFullYear()} Bala Melayu Senganan</div>
            </div>
          </footer>
        </>
      )}
      {toast && (
        <div className="toast" role="status">
          <CheckCircle2 size={20} />
          {toast}
        </div>
      )}
    </>
  );
}
function PublicPage({
  title,
  subtitle,
  children,
}: {
  title: string;
  subtitle: string;
  children: React.ReactNode;
}) {
  return (
    <>
      <section className="page-banner">
        <span className="eyebrow">Bala Melayu Senganan</span>
        <h1>{title}</h1>
        <p>{subtitle}</p>
      </section>
      <section className="content-wrap subpage">{children}</section>
    </>
  );
}
function PublicCards({
  entries,
  go,
}: {
  entries: Entry[];
  go: (s: string) => void;
}) {
  return entries.length ? (
    <div className="public-cards">
      {entries.map((e) => (
        <button
          className="story"
          key={e.id}
          onClick={() => go("detail/" + e.id)}
        >
          {safeUrl(e.data.photo) ? (
            <img src={safeUrl(e.data.photo)} alt="" />
          ) : (
            <div className="story-placeholder">
              {e.kind === "activity" ? (
                <CalendarDays size={36} />
              ) : (
                <BookOpen size={36} />
              )}
            </div>
          )}
          <div className="story-body">
            <small>
              {e.data.category || modules[e.kind].label} ·{" "}
              {readableDate(e.data.date)}
            </small>
            <h3>{e.title}</h3>
            <p>{(e.data.description || "").slice(0, 120)}</p>
            <span>
              Baca selengkapnya <ArrowRight size={15} />
            </span>
          </div>
        </button>
      ))}
    </div>
  ) : (
    <div className="empty">
      <BookOpen size={30} />
      <strong>Belum ada publikasi</strong>
      <p>Berita dan kegiatan akan muncul setelah diterbitkan oleh pengurus.</p>
    </div>
  );
}
function PublicForm({
  profile,
  kind,
  initialService,
  go,
  onSuccess,
}: {
  profile: Profile;
  kind: "member" | "aspiration";
  initialService: string;
  go: (s: string) => void;
  onSuccess: () => Promise<void>;
}) {
  const [busy, SB] = useState(false),
    [err, SE] = useState(""),
    [done, SD] = useState(false);
  const [receipt, setReceipt] = useState<ServiceReceipt | null>(null);
  const member = kind === "member";
  const [service, setService] = useState(initialService);
  const serviceType = services.find((s) => s.id === service);
  const needsContact = service === "bantuan" || service === "pendampingan";
  const [token, T] = useState(""),
    [captchaId, C] = useState(0);
  const formOpen =
    (member ? profile.registrationOpen : profile.aspirationOpen) === "Ya" &&
    (demo || Boolean(profile.privacy.trim() && captchaSiteKey));
  const readiness = useSubmissionReadiness(false, formOpen);
  if (
    (member ? profile.registrationOpen : profile.aspirationOpen) !== "Ya" ||
    (!demo && (!profile.privacy.trim() || !captchaSiteKey))
  )
    return (
      <PublicPage
        title={member ? "Pendaftaran anggota" : "Layanan masyarakat"}
        subtitle="Formulir online belum tersedia"
      >
        <div className="empty">
          <p>Hubungi pengurus untuk informasi lebih lanjut.</p>
          <button className="btn secondary" onClick={() => go("contact")}>
            Kontak organisasi
          </button>
        </div>
      </PublicPage>
    );
  if (!demo && !done && (readiness.loading || readiness.result?.ready !== true))
    return (
      <PublicPage
        title={member ? "Pendaftaran anggota" : "Layanan masyarakat"}
        subtitle="Kesiapan layanan pengajuan"
      >
        <div className="panel form-panel">
          <p role="status">
            {readiness.loading
              ? "Memeriksa kesiapan server pengajuan…"
              : "Layanan pengajuan belum siap. Jangan masukkan data dahulu. Hubungi pengurus atau periksa kembali nanti."}
          </p>
          {!readiness.loading && (
            <button
              type="button"
              className="btn secondary"
              onClick={readiness.refresh}
            >
              Periksa kembali
            </button>
          )}
          <button
            type="button"
            className="text-btn"
            onClick={() => go("contact")}
          >
            Kontak organisasi
          </button>
        </div>
      </PublicPage>
    );
  if (!member && done)
    return (
      <PublicPage
        title="Pengajuan diterima"
        subtitle="Pengajuan Anda tercatat dan menunggu tindak lanjut."
      >
        <div className="panel form-panel">
          <div className="success">
            Pengajuan diterima dan menunggu tindak lanjut pengurus.
          </div>
          {receipt ? (
            <ReceiptCard receipt={receipt} go={go} />
          ) : (
            <div className="notice">
              Nomor belum ditampilkan. Hubungi pengurus; jangan kirim pengajuan
              ulang.
            </div>
          )}
          <button className="btn secondary" onClick={() => go("guide")}>
            Kembali ke panduan & layanan
          </button>
        </div>
      </PublicPage>
    );
  return (
    <PublicPage
      title={member ? "Pendaftaran anggota" : "Layanan masyarakat"}
      subtitle={
        member
          ? "Ajukan pendaftaran untuk ditinjau oleh pengurus."
          : "Ajukan bantuan, pendampingan, pengaduan, atau aspirasi."
      }
    >
      <form
        className="panel form-panel"
        onSubmit={async (e) => {
          e.preventDefault();
          const form = e.currentTarget;
          const values = Object.fromEntries(new FormData(form)) as Record<
            string,
            string
          >;
          const { title, service: selectedService, ...data } = values;
          const selected = services.find((s) => s.id === selectedService);
          if (!title.trim()) {
            SE("Isi nama atau judul terlebih dahulu.");
            return;
          }
          if (!member && !selected) {
            SE("Pilih jenis pengajuan terlebih dahulu.");
            return;
          }
          const recordTitle = member
            ? title
            : "[" + selected!.label + "] " + title.trim();
          data.consent = "Ya";
          SB(true);
          SE("");
          try {
            const result = await submitPublic(kind, recordTitle, data, token);
            setReceipt(result || null);
            SD(true);
            form.reset();
            setService(initialService);
            await onSuccess();
          } catch (e) {
            SE((e as Error).message);
          } finally {
            SB(false);
            T("");
            C((i) => i + 1);
          }
        }}
      >
        <button type="button" className="text-btn" onClick={() => go("guide")}>
          <BookOpen size={16} /> Panduan & layanan masyarakat
        </button>
        <h2>{member ? "Data calon anggota" : "Form pengajuan layanan"}</h2>
        {!member && (
          <div className="notice">
            Pengajuan ini akan ditinjau secara internal. Bantuan atau
            pendampingan akan ditinjau sesuai kapasitas dan kewenangan
            organisasi. Bukan layanan darurat.
          </div>
        )}
        {done && (
          <div className="success">
            Pengajuan diterima dan menunggu tindak lanjut pengurus.
          </div>
        )}
        {err && <div className="error">{err}</div>}
        {!member && (
          <label>
            Jenis pengajuan
            <select
              name="service"
              required
              value={service}
              onChange={(e) => setService(e.target.value)}
            >
              <option value="">Pilih jenis pengajuan</option>
              {services.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.label}
                </option>
              ))}
            </select>
            {serviceType && (
              <small className="muted">{serviceType.description}</small>
            )}
          </label>
        )}
        <label>
          {member ? "Nama lengkap" : "Judul pengajuan"}
          <input name="title" required maxLength={member ? 160 : 120} />
        </label>
        {!member && (
          <label>
            Nama pengirim (opsional)
            <input name="sender" maxLength={160} />
          </label>
        )}
        <label>
          Kontak{!member && !needsContact ? " (opsional)" : ""}
          <input
            name="contact"
            required={member || needsContact}
            maxLength={100}
          />
          {!member && (
            <small className="muted">
              Gunakan nomor atau kontak aktif agar pengurus dapat menghubungi
              Anda.
            </small>
          )}
        </label>
        {member && (
          <>
            <label>
              Email (opsional)
              <input name="email" type="email" />
            </label>
            <label>
              Domisili
              <input name="domicile" required maxLength={200} />
            </label>
          </>
        )}
        <label>
          {member ? "Alasan bergabung (opsional)" : "Uraian pengajuan"}
          <textarea
            name="description"
            rows={5}
            placeholder={
              member
                ? undefined
                : "Jelaskan kebutuhan, lokasi bila relevan, dan informasi yang diperlukan untuk tindak lanjut."
            }
            required={!member}
            maxLength={4000}
          />
        </label>
        {profile.privacy && (
          <details className="privacy-details">
            <summary>Kebijakan privasi pengajuan</summary>
            <p className="preserve">{profile.privacy}</p>
          </details>
        )}
        <label className="consent">
          <input type="checkbox" name="consent" required /> Saya menyetujui
          penggunaan data ini untuk menindaklanjuti pengajuan.
        </label>
        <Captcha key={captchaId} onToken={T} />
        <button disabled={busy || (!demo && !token)} className="btn primary">
          {busy ? "Mengirim…" : "Kirim pengajuan"} <ArrowRight size={17} />
        </button>
      </form>
    </PublicPage>
  );
}
function Login({ onLogin }: { onLogin: (r: Role) => Promise<void> }) {
  const [error, SE] = useState(""),
    [busy, SB] = useState(false);
  return (
    <PublicPage
      title="Akses pengurus"
      subtitle="Ruang kerja internal organisasi"
    >
      <form
        className="panel form-panel"
        onSubmit={async (e) => {
          e.preventDefault();
          SB(true);
          SE("");
          const d = new FormData(e.currentTarget);
          try {
            await onLogin(
              await signIn(
                String(d.get("email") || ""),
                String(d.get("password") || ""),
                String(d.get("role") || "admin") as Role,
              ),
            );
          } catch (e) {
            SE((e as Error).message);
          } finally {
            SB(false);
          }
        }}
      >
        <h2>Masuk ke dashboard</h2>
        {demo ? (
          <>
            <div className="notice">
              Mode pratinjau: akses simulasi tanpa kata sandi. Bukan autentikasi
              produksi.
            </div>
            <label>
              Peran demo
              <select name="role" aria-label="Peran demo">
                {Object.entries(roles).map(([key, label]) => (
                  <option value={key} key={key}>
                    {label}
                  </option>
                ))}
              </select>
            </label>
          </>
        ) : (
          <>
            <label>
              Email
              <input name="email" type="email" required />
            </label>
            <label>
              Kata sandi
              <input name="password" type="password" required />
            </label>
          </>
        )}
        {error && <div className="error">{error}</div>}
        <button className="btn primary" disabled={busy}>
          {busy ? "Memproses…" : demo ? "Masuk sebagai admin demo" : "Masuk"}{" "}
          <LogIn size={17} />
        </button>
      </form>
    </PublicPage>
  );
}
function Dashboard({
  records,
  role,
  go,
}: {
  records: Entry[];
  role: Role;
  go: (s: string) => void;
}) {
  const permitted = kinds.filter((k) => modules[k].roles.includes(role));
  const count = (k: Kind) => records.filter((e) => e.kind === k).length;
  return (
    <>
      <div className="desk-welcome">
        <div>
          <span className="kicker">Ruang kerja organisasi</span>
          <h1>Selamat datang, {roles[role]}.</h1>
          <p>
            Kelola data dan pantau perkembangan organisasi dalam satu tempat.
          </p>
        </div>
        <button className="btn primary" onClick={() => go("home")}>
          <Globe size={17} /> Buka portal publik
        </button>
      </div>
      <div className="metric-grid">
        {permitted.slice(0, 4).map((k) => {
          const I = iconMap[k];
          return (
            <div className="metric" key={k}>
              <span className="metric-icon">
                <I />
              </span>
              <span>{modules[k].label}</span>
              <strong>{count(k)}</strong>
              <button className="text-btn" onClick={() => go("admin/" + k)}>
                Lihat data <ArrowRight size={15} />
              </button>
            </div>
          );
        })}
      </div>
      <div className="panel">
        <div className="heading-row">
          <h2>Data terbaru</h2>
          <small>{records.length} data</small>
        </div>
        {records.length ? (
          <div className="table-scroll">
            <table>
              <thead>
                <tr>
                  <th>Nama / judul</th>
                  <th>Modul</th>
                  <th>Status</th>
                  <th>Tanggal input</th>
                </tr>
              </thead>
              <tbody>
                {records.slice(0, 8).map((e) => (
                  <tr key={e.id}>
                    <td>{e.title}</td>
                    <td>{modules[e.kind].label}</td>
                    <td>
                      <span className="pill">{e.status}</span>
                    </td>
                    <td>{readableDate(e.created_at)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="empty">
            <ClipboardList size={30} />
            <strong>Belum ada data</strong>
            <p>Mulai dengan memilih menu pengelolaan.</p>
          </div>
        )}
      </div>
      <div className="panel">
        <h2>Modul pengelolaan</h2>
        <div className="module-links">
          {permitted.map((k) => {
            const I = iconMap[k];
            return (
              <button key={k} onClick={() => go("admin/" + k)}>
                <I size={20} />
                <span>
                  <strong>{modules[k].label}</strong>
                  <small>{modules[k].summary}</small>
                </span>
                <ArrowRight size={16} />
              </button>
            );
          })}
        </div>
      </div>
    </>
  );
}
function normalizeContact(value?: string) {
  const v = (value || "").trim().toLowerCase();
  if (/^[+\d().\s-]+$/.test(v)) {
    let digits = v.replace(/\D/g, "");
    if (digits.startsWith("62")) digits = "0" + digits.slice(2);
    if (digits.length >= 7) return digits;
  }
  return v;
}
function ModuleView({
  initialFilter,
  onRefresh,
  go,
  role,
  profile,
  kind,
  records,
  onSave,
  onDelete,
}: {
  initialFilter: string;
  onRefresh: () => Promise<void>;
  go: (path: string) => void;
  role: Role;
  profile: Profile;
  kind: Kind;
  records: Entry[];
  onSave: (e: Entry) => Promise<void>;
  onDelete: (e: Entry) => Promise<void>;
}) {
  const m = modules[kind];
  const [q, SQ] = useState(""),
    [filter, SF] = useState(initialFilter),
    [editing, SE] = useState<Entry | null>(null),
    [busy, SB] = useState(false),
    [err, SR] = useState(""),
    [refreshing, setRefreshing] = useState(false);
  const [serviceFilter, setServiceFilter] = useState("");
  const [serviceCases, setServiceCases] = useState<ServiceCase[]>([]);
  const [serviceAssignees, setServiceAssignees] = useState<ServiceAssignee[]>(
    [],
  );
  const [serviceBusy, setServiceBusy] = useState(false);
  const [serviceError, setServiceError] = useState("");
  const [selectedService, setSelectedService] = useState<string | null>(null);
  async function refreshService() {
    if (kind !== "aspiration") return;
    setServiceBusy(true);
    setServiceError("");
    try {
      const [cases, assignees] = await Promise.all([
        getServiceCases(),
        getServiceAssignees(),
      ]);
      setServiceCases(cases);
      setServiceAssignees(assignees);
    } catch (e) {
      setServiceError(
        "Register layanan belum tersedia. Periksa migrasi 1.3.0 atau koneksi. " +
          (e as Error).message,
      );
    } finally {
      setServiceBusy(false);
    }
  }
  useEffect(() => {
    void refreshService();
  }, [kind, records]);
  const serviceById = new Map(serviceCases.map((c) => [c.record_id, c]));
  const selectedEntry = records.find((e) => e.id === selectedService);
  const selectedCase = selectedService
    ? serviceById.get(selectedService)
    : undefined;
  const memberRows = records.filter((e) => e.kind === "member");
  const potentialDuplicates =
    kind === "member" && editing
      ? memberRows.filter(
          (e) =>
            e.id !== editing.id &&
            ((!!normalizeContact(editing.data.contact) &&
              normalizeContact(e.data.contact) ===
                normalizeContact(editing.data.contact)) ||
              (!!editing.data.email?.trim() &&
                e.data.email?.trim().toLowerCase() ===
                  editing.data.email.trim().toLowerCase())),
        )
      : [];
  const rows = records.filter(
    (e) =>
      e.kind === kind &&
      (!filter || e.status === filter) &&
      (kind !== "aspiration" ||
        !serviceFilter ||
        (serviceFilter === "uncategorized"
          ? !serviceFromTitle(e.title)
          : serviceFromTitle(e.title)?.id === serviceFilter)) &&
      (kind === "member"
        ? [
            e.title,
            e.member_number,
            e.data.contact,
            e.data.email,
            e.data.domicile,
          ]
            .filter(Boolean)
            .join(" ")
            .toLowerCase()
            .includes(q.trim().toLowerCase()) ||
          (!!q.trim() &&
            normalizeContact(e.data.contact).includes(normalizeContact(q)))
        : kind === "aspiration"
          ? [
              e.title,
              serviceById.get(e.id)?.number,
              e.data.sender,
              e.data.contact,
            ]
              .filter(Boolean)
              .join(" ")
              .toLowerCase()
              .includes(q.trim().toLowerCase())
          : e.title.toLowerCase().includes(q.toLowerCase())),
  );
  const programs = records.filter((r) => r.kind === "program");
  const units = records.filter((r) => r.kind === "unit");
  const [attachment, SA] = useState<Entry | null>(null),
    [kta, SK] = useState<Entry | null>(null),
    [output, SO] = useState<Output | null>(null);
  const makeDoc = async (e: Entry) => {
    const t = templateFor(e, role);
    if (!t || !confirm("Buat snapshot draf baru dan nomor register internal?"))
      return;
    SB(true);
    try {
      SO(await createOutput(e, t));
    } catch (err) {
      SR((err as Error).message);
    } finally {
      SB(false);
    }
  };

  return (
    <>
      <div className="heading-row module-head">
        <div>
          <h1>{m.label}</h1>
          <p>{m.summary}</p>
        </div>
        <button
          className="btn primary"
          onClick={() => {
            SR("");
            SE(entry(kind, "", m.statuses[0], {}));
          }}
        >
          <Plus size={18} /> Tambah {m.single.toLowerCase()}
        </button>
      </div>
      {err && !editing && <div className="error">{err}</div>}
      {kind === "member" && (
        <section className="panel member-queue">
          <div className="member-queue-top">
            <div>
              <h2>Antrean verifikasi</h2>
              <p>
                Pengajuan mandiri dan input dibantu berada dalam satu daftar.
                Muat ulang untuk mengambil pengajuan terbaru.
              </p>
            </div>
            <div className="guide-actions">
              <button
                className="btn primary"
                onClick={() => {
                  SQ("");
                  SF("Menunggu verifikasi");
                }}
              >
                <ClipboardList size={17} /> Menunggu verifikasi (
                {
                  memberRows.filter((e) => e.status === "Menunggu verifikasi")
                    .length
                }
                )
              </button>
              <button
                className="btn secondary"
                onClick={() => {
                  SQ("");
                  SF("");
                }}
              >
                Semua anggota
              </button>
              <button
                className="btn secondary"
                disabled={refreshing}
                onClick={async () => {
                  setRefreshing(true);
                  try {
                    await onRefresh();
                  } finally {
                    setRefreshing(false);
                  }
                }}
              >
                <RefreshCw size={16} /> {refreshing ? "Memuat…" : "Muat ulang"}
              </button>
            </div>
          </div>
          <RegistrationShare profile={profile} go={go} compact />
        </section>
      )}
      {kind === "unit" && (
        <div className="notice unit-help">
          <strong>Unit organisasi bersifat opsional.</strong> Jika BMS hanya
          memiliki satu kepengurusan, boleh dikosongkan atau buat satu unit
          Pusat. Unit induk hanya dipilih untuk cabang/wilayah di bawah unit
          lain. Pusat tidak mempunyai unit induk.
        </div>
      )}
      {kind === "aspiration" && (
        <ServiceSummary
          records={records.filter((e) => e.kind === "aspiration")}
          filtered={rows}
          cases={serviceCases}
          assignees={serviceAssignees}
          filter={filter}
          selectFilter={SF}
          refresh={async () => {
            await onRefresh();
            await refreshService();
          }}
          busy={serviceBusy}
          error={serviceError}
        />
      )}
      <div
        className={"panel" + (kind === "aspiration" ? " service-register" : "")}
      >
        <div className="filters">
          <label className="search">
            <Search size={17} />
            <input
              placeholder={
                kind === "member"
                  ? "Cari nama, nomor anggota, kontak, domisili…"
                  : kind === "aspiration"
                    ? "Cari judul, nomor register, kontak…"
                    : "Cari nama atau judul…"
              }
              aria-label={kind === "member" ? "Cari anggota" : "Cari data"}
              value={q}
              onChange={(e) => SQ(e.target.value)}
            />
          </label>
          <select
            aria-label="Filter status"
            value={filter}
            onChange={(e) => SF(e.target.value)}
          >
            <option value="">Semua status</option>
            {m.statuses.map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
          {kind === "aspiration" && (
            <select
              aria-label="Filter jenis layanan"
              value={serviceFilter}
              onChange={(e) => setServiceFilter(e.target.value)}
            >
              <option value="">Semua jenis layanan</option>
              {services.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.label}
                </option>
              ))}
              <option value="uncategorized">Tanpa kategori (lama)</option>
            </select>
          )}
          <button
            className="btn secondary"
            onClick={() =>
              kind === "aspiration"
                ? exportServiceRegister(rows, serviceCases, serviceAssignees)
                : csv(rows, m.label)
            }
          >
            <Download size={16} /> CSV
          </button>
        </div>
        {rows.length ? (
          <div className="table-scroll">
            <table>
              <thead>
                <tr>
                  <th>Nama / judul</th>
                  <th>Status</th>
                  <th>Informasi</th>
                  <th>Ditambahkan</th>
                  <th>Aksi</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((e) => (
                  <tr key={e.id}>
                    <td>
                      {kind === "aspiration" && (
                        <small className="service-number">
                          {serviceById.get(e.id)?.number ||
                            "Nomor belum tersedia"}
                        </small>
                      )}
                      <strong>{e.title}</strong>
                    </td>
                    <td>
                      <span className="pill">{e.status}</span>
                    </td>
                    <td>
                      {kind === "aspiration"
                        ? serviceAssignees.find(
                            (a) => a.id === serviceById.get(e.id)?.assignee_id,
                          )?.name || "Belum ditugaskan"
                        : kind === "finance"
                          ? rupiah(Number(e.data.amount || 0))
                          : kind === "member"
                            ? e.member_number || e.data.domicile || "—"
                            : e.data.unitId && kind === "unit"
                              ? units.find((u) => u.id === e.data.unitId)
                                  ?.title || "—"
                              : e.data.programId
                                ? programs.find(
                                    (p) => p.id === e.data.programId,
                                  )?.title || "Program tidak tersedia"
                                : e.data.category ||
                                  e.data.position ||
                                  e.data.number ||
                                  e.data.domicile ||
                                  "—"}
                    </td>
                    <td>{readableDate(e.created_at)}</td>
                    <td>
                      <div className="actions">
                        {kind === "aspiration" && (
                          <button
                            className="icon-btn"
                            title="Tindak lanjut layanan"
                            disabled={!serviceById.has(e.id)}
                            onClick={() => setSelectedService(e.id)}
                          >
                            <ClipboardList size={17} />
                          </button>
                        )}
                        {kind === "member" &&
                          e.status === "Aktif" &&
                          e.verification_token && (
                            <button
                              className="icon-btn"
                              title="Cetak KTA"
                              onClick={() => SK(e)}
                            >
                              <CreditCard size={16} />
                            </button>
                          )}
                        {templateFor(e, role) && (
                          <button
                            className="icon-btn"
                            disabled={busy}
                            title="Buat dokumen otomatis"
                            onClick={() => makeDoc(e)}
                          >
                            <Printer size={16} />
                          </button>
                        )}
                        <button
                          className="icon-btn"
                          title="Lampiran"
                          onClick={() => SA(e)}
                        >
                          <Paperclip size={16} />
                        </button>
                        <button
                          className="icon-btn"
                          title="Edit"
                          onClick={() => {
                            SR("");
                            SE({ ...e, data: { ...e.data } });
                          }}
                        >
                          <Pencil size={16} />
                        </button>
                        {kind !== "aspiration" && (
                          <button
                            className="icon-btn danger"
                            title="Hapus"
                            onClick={async () => {
                              if (!confirm("Hapus data ini?")) return;
                              try {
                                await onDelete(e);
                              } catch (e) {
                                SR((e as Error).message);
                              }
                            }}
                          >
                            <Trash2 size={16} />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="empty">
            <Search size={29} />
            <strong>
              {q || filter ? "Tidak ada hasil" : "Belum ada data"}
            </strong>
            <p>
              {q || filter
                ? "Coba kata kunci atau status lain."
                : "Tambahkan data untuk memulai."}
            </p>
          </div>
        )}
      </div>
      {selectedEntry && selectedCase && (
        <ServiceCaseModal
          entry={selectedEntry}
          service={selectedCase}
          assignees={serviceAssignees}
          close={() => setSelectedService(null)}
          onRefresh={async () => {
            await onRefresh();
            await refreshService();
          }}
        />
      )}
      {attachment && (
        <AttachmentModal entry={attachment} onClose={() => SA(null)} />
      )}
      {kta && (
        <KtaModal
          entry={kta}
          profile={profile}
          unit={units.find((u) => u.id === kta.data.unitId)?.title || ""}
          onClose={() => SK(null)}
        />
      )}
      {output && <OutputModal output={output} onClose={() => SO(null)} />}
      {editing && (
        <div className="modal-backdrop">
          <form
            className="modal"
            onSubmit={async (e) => {
              e.preventDefault();
              if (
                kind === "aspiration" &&
                (!serviceTitleBody(editing.title).trim() ||
                  editing.title.length > 160)
              ) {
                SR(
                  "Isi judul dan pastikan panjang judul termasuk kategori tidak melebihi 160 karakter.",
                );
                return;
              }
              SB(true);
              SR("");
              try {
                await onSave(editing);
                SE(null);
              } catch (e) {
                SR((e as Error).message);
              } finally {
                SB(false);
              }
            }}
          >
            <header>
              <h2>
                {editing.title ? "Kelola" : "Tambah"} {m.single.toLowerCase()}
              </h2>
              <button
                type="button"
                className="icon-btn"
                onClick={() => SE(null)}
                aria-label="Tutup"
              >
                <X />
              </button>
            </header>
            {err && <div className="error">{err}</div>}
            <div className="modal-fields">
              {kind === "aspiration" && (
                <label>
                  Jenis layanan
                  <select
                    aria-label="Jenis layanan"
                    value={serviceFromTitle(editing.title)?.id || ""}
                    onChange={(e) =>
                      SE({
                        ...editing,
                        title: withService(
                          e.target.value,
                          serviceTitleBody(editing.title),
                        ),
                      })
                    }
                  >
                    <option value="">Tanpa kategori</option>
                    {services.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.label}
                      </option>
                    ))}
                  </select>
                </label>
              )}
              <label>
                Nama / judul
                <input
                  value={
                    kind === "aspiration"
                      ? serviceTitleBody(editing.title)
                      : editing.title
                  }
                  onChange={(e) =>
                    SE({
                      ...editing,
                      title:
                        kind === "aspiration"
                          ? withService(
                              serviceFromTitle(editing.title)?.id || "",
                              e.target.value,
                            )
                          : e.target.value,
                    })
                  }
                  required
                  maxLength={
                    kind === "aspiration" && serviceFromTitle(editing.title)
                      ? 120
                      : 160
                  }
                />
              </label>
              <label>
                Status
                <select
                  aria-label="Status"
                  value={editing.status}
                  onChange={(e) => SE({ ...editing, status: e.target.value })}
                >
                  {m.statuses.map((s) => (
                    <option key={s}>{s}</option>
                  ))}
                </select>
              </label>
              {kind === "member" && potentialDuplicates.length > 0 && (
                <div className="notice">
                  <strong>Kemungkinan data ganda.</strong> Kontak atau email
                  cocok dengan {potentialDuplicates.length} rekaman anggota
                  lain. Periksa dan konfirmasi identitas sebelum disetujui.
                  Kontak yang dipakai bersama tidak selalu berarti anggota
                  ganda.
                </div>
              )}
              {kind === "member" && editing.status === "Aktif" && (
                <div className="notice">
                  Nomor anggota dan token KTA dibuat otomatis saat disimpan.
                  Menonaktifkan anggota mencabut QR.
                </div>
              )}
              {(editing.status === "Dipublikasikan" ||
                editing.data.public === "Ya") && (
                <div className="notice">
                  Data ini akan tampil di portal publik. Pastikan tidak memuat
                  informasi rahasia.
                </div>
              )}
              {m.fields.map((f) => {
                const val = editing.data[f.name] || "";
                const update = (value: string) =>
                  SE({
                    ...editing,
                    data: { ...editing.data, [f.name]: value },
                  });
                return (
                  <label key={f.name}>
                    {f.label}
                    {f.type === "textarea" ? (
                      <textarea
                        rows={4}
                        value={val}
                        onChange={(e) => update(e.target.value)}
                        required={f.required}
                      />
                    ) : f.type === "select" ||
                      f.type === "program" ||
                      f.type === "unit" ? (
                      <select
                        aria-label={f.label}
                        value={val}
                        onChange={(e) => update(e.target.value)}
                        required={f.required}
                      >
                        <option value="">Pilih…</option>
                        {f.type === "program" || f.type === "unit"
                          ? (f.type === "program"
                              ? programs
                              : units.filter((u) => u.id !== editing.id)
                            ).map((p) => (
                              <option key={p.id} value={p.id}>
                                {p.title}
                              </option>
                            ))
                          : f.options?.map((o) => <option key={o}>{o}</option>)}
                      </select>
                    ) : (
                      <input
                        type={f.type || "text"}
                        min={f.type === "number" ? 0 : undefined}
                        step={f.type === "number" ? 1 : undefined}
                        value={val}
                        onChange={(e) => update(e.target.value)}
                        required={f.required}
                      />
                    )}
                    {f.name === "photo" && (
                      <UploadImage
                        folder="media"
                        onChange={(url) =>
                          SE((old) =>
                            old
                              ? { ...old, data: { ...old.data, photo: url } }
                              : old,
                          )
                        }
                      />
                    )}
                  </label>
                );
              })}
            </div>
            <footer>
              <button
                type="button"
                className="btn secondary"
                onClick={() => SE(null)}
              >
                Batal
              </button>
              <button className="btn primary" disabled={busy}>
                {busy ? "Menyimpan…" : "Simpan data"}
              </button>
            </footer>
          </form>
        </div>
      )}
    </>
  );
}
function csv(records: Entry[], name: string) {
  const fields = [...new Set(records.flatMap((e) => Object.keys(e.data)))];
  const c = (v: string) =>
    '"' + (/^[=+\-@]/.test(v) ? "'" + v : v).replaceAll('"', '""') + '"';
  const text = [
    ["ID", "Modul", "Judul", "Status", "Dibuat", "Nomor anggota", ...fields],
    ...records.map((e) => [
      e.id,
      modules[e.kind].label,
      e.title,
      e.status,
      e.created_at,
      e.member_number || "",
      ...fields.map((f) => e.data[f] || ""),
    ]),
  ]
    .map((row) => row.map(c).join(","))
    .join("\n");
  const url = URL.createObjectURL(
    new Blob(["\uFEFF" + text], { type: "text/csv;charset=utf-8" }),
  );
  const a = document.createElement("a");
  a.href = url;
  a.download = name.replaceAll(" ", "_") + ".csv";
  a.click();
  URL.revokeObjectURL(url);
}
function Report({ records, role }: { records: Entry[]; role: Role }) {
  const [year, SY] = useState("");
  const rows = records.filter(
    (e) =>
      !year || (e.data.date || e.data.year || e.created_at).startsWith(year),
  );
  const finance = rows.filter(
    (e) => e.kind === "finance" && e.status === "Tercatat",
  );
  const sum = (s: string) =>
    finance
      .filter((e) => e.data.direction === s)
      .reduce((n, e) => n + Number(e.data.amount || 0), 0);
  return (
    <>
      <div className="heading-row">
        <div>
          <h1>Laporan organisasi</h1>
          <p>Rekap otomatis dari data yang sama, tanpa penginputan ulang.</p>
        </div>
        <button className="btn secondary" onClick={() => window.print()}>
          Cetak laporan
        </button>
      </div>
      <div className="panel">
        <div className="filters">
          <label>
            Tahun{" "}
            <input
              type="number"
              placeholder="Semua tahun"
              value={year}
              onChange={(e) => SY(e.target.value)}
            />
          </label>
          <button
            className="btn secondary"
            onClick={() => csv(rows, "Laporan_BMS")}
          >
            <Download size={16} /> Ekspor rekap
          </button>
        </div>
        <table>
          <thead>
            <tr>
              <th>Modul</th>
              <th>Total data</th>
            </tr>
          </thead>
          <tbody>
            {kinds
              .filter((k) => modules[k].roles.includes(role))
              .map((k) => (
                <tr key={k}>
                  <td>{modules[k].label}</td>
                  <td>{rows.filter((e) => e.kind === k).length}</td>
                </tr>
              ))}
          </tbody>
        </table>
      </div>
      {["admin", "bendahara"].includes(role) && (
        <div className="metric-grid">
          {[
            ["Penerimaan", sum("Penerimaan")],
            ["Pengeluaran", sum("Pengeluaran")],
            ["Saldo tercatat", sum("Penerimaan") - sum("Pengeluaran")],
          ].map(([s, n]) => (
            <div className="metric" key={s}>
              <span>{s}</span>
              <strong className="money">{rupiah(Number(n))}</strong>
            </div>
          ))}
        </div>
      )}
    </>
  );
}
function SettingsView({
  profile,
  onSave,
  onGuide,
}: {
  profile: Profile;
  onSave: (p: Profile) => Promise<Profile>;
  onGuide: () => void;
}) {
  const [p, SP] = useState(profile),
    [busy, SB] = useState(false),
    [err, SE] = useState(""),
    [feedback, SF] = useState<{
      success: boolean;
      message: string;
      privacy?: boolean;
    } | null>(null);
  const popup = useRef<HTMLDialogElement>(null);
  const privacyField = useRef<HTMLTextAreaElement>(null);
  const submit = useRef<HTMLButtonElement>(null);
  const readiness = useSubmissionReadiness(true);
  const opensForm = p.registrationOpen === "Ya" || p.aspirationOpen === "Ya";
  const needsPrivacy = opensForm && !p.privacy.trim();

  useEffect(() => {
    if (feedback && popup.current && !popup.current.open)
      popup.current.showModal();
  }, [feedback]);

  const closeFeedback = () => {
    const focusPrivacy = feedback?.privacy;
    popup.current?.close();
    SF(null);
    requestAnimationFrame(() => {
      if (focusPrivacy) {
        privacyField.current?.focus();
        privacyField.current?.scrollIntoView({
          block: "center",
          behavior: "smooth",
        });
      } else submit.current?.focus({ preventScroll: true });
    });
  };

  return (
    <form
      className="panel form-panel settings"
      onSubmit={async (e) => {
        e.preventDefault();
        if (busy) return;
        SE("");
        if (needsPrivacy) {
          const message =
            "Isi Kebijakan privasi dan pengelolaan data terlebih dahulu. Pilihan Ya belum disimpan. Setelah kebijakan diisi, klik Simpan profil kembali.";
          SE(message);
          SF({ success: false, message, privacy: true });
          return;
        }
        SB(true);
        try {
          const saved = await onSave(p);
          SP(saved);
          const message =
            "Pendaftaran anggota: " +
            (saved.registrationOpen === "Ya" ? "Dibuka" : "Ditutup") +
            ". Pengaduan & layanan masyarakat: " +
            (saved.aspirationOpen === "Ya" ? "Dibuka" : "Ditutup") +
            "." +
            (!demo &&
            !captchaSiteKey &&
            (saved.registrationOpen === "Ya" || saved.aspirationOpen === "Ya")
              ? " Site key Turnstile belum tersedia, sehingga pengiriman formulir belum dapat dilakukan. Lengkapi konfigurasi keamanan formulir sebelum membagikan tautan."
              : !demo &&
                  (saved.registrationOpen === "Ya" ||
                    saved.aspirationOpen === "Ya")
                ? readiness.result?.ready === true
                  ? " Konfigurasi server terdeteksi. Uji pengiriman formulir di portal publik sebelum membagikan tautan."
                  : " Konfigurasi server belum terverifikasi. Periksa bagian Kesiapan server pengajuan sebelum membagikan tautan."
                : "");
          SF({ success: true, message });
        } catch (e) {
          const message =
            (e instanceof Error ? e.message : "Terjadi kesalahan.") +
            " Perubahan tetap ada di formulir ini. Coba simpan kembali setelah masalah diatasi.";
          SE(message);
          SF({ success: false, message });
        } finally {
          SB(false);
        }
      }}
    >
      <h1>Profil website</h1>
      <p>
        Isikan identitas resmi. Perubahan langsung tampil pada portal publik
        setelah berhasil disimpan.
      </p>
      <fieldset disabled={busy} className="settings-fields">
        <div className="marwah-setting">
          <span className="marwah-swatches">
            <i style={{ background: "#111111" }} />
            <i style={{ background: "#d4af37" }} />
          </span>
          <div>
            <strong>Marwah BMS — Hitam & Kuning Emas</strong>
            <small>Hitam #111111 · Kuning Emas #D4AF37</small>
          </div>
          <button
            type="button"
            className="btn secondary"
            onClick={() => SP({ ...p, primary: "#111111", gold: "#d4af37" })}
          >
            Gunakan warna BMS
          </button>
        </div>
        {(
          Object.entries({
            tagline: "Slogan",
            about: "Profil / sejarah organisasi",
            vision: "Visi",
            mission: "Misi",
            address: "Alamat sekretariat",
            contact: "Kontak resmi",
            logo: "URL logo resmi",
            legal: "Legalitas / informasi dasar organisasi",
            adart: "Ringkasan AD/ART yang boleh dipublikasikan",
            privacy: "Kebijakan privasi dan pengelolaan data",
            signatory: "Nama pejabat penandatangan draf (internal)",
            position: "Jabatan penandatangan (internal)",
            place: "Tempat penerbitan dokumen (internal)",
            primary: "Warna utama",
            gold: "Warna aksen",
          }) as [keyof Profile, string][]
        ).map(([key, label]) => (
          <label key={key}>
            {label}
            {[
              "about",
              "vision",
              "mission",
              "address",
              "legal",
              "adart",
              "privacy",
            ].includes(key) ? (
              <textarea
                ref={key === "privacy" ? privacyField : undefined}
                aria-label={label}
                aria-invalid={
                  key === "privacy" && needsPrivacy ? true : undefined
                }
                aria-describedby={
                  key === "privacy" ? "privacy-help" : undefined
                }
                value={p[key]}
                rows={4}
                onChange={(e) => SP({ ...p, [key]: e.target.value })}
              />
            ) : (
              <input
                type={["primary", "gold"].includes(key) ? "color" : "text"}
                value={p[key]}
                onChange={(e) => SP({ ...p, [key]: e.target.value })}
              />
            )}
            {key === "privacy" && (
              <small id="privacy-help" className="muted">
                Wajib diisi sebelum membuka salah satu formulir. Jelaskan data
                yang dikumpulkan, tujuan penggunaan, siapa yang boleh mengakses,
                penyimpanan, serta kontak pengurus untuk pertanyaan atau
                permintaan terkait data. Gunakan kebijakan yang telah disetujui
                organisasi.
              </small>
            )}
            {key === "logo" && (
              <UploadImage
                folder="logo"
                onChange={(url) => SP((old) => ({ ...old, logo: url }))}
              />
            )}
          </label>
        ))}
        <section className="settings-form-access">
          <h2>Formulir publik</h2>
          <p className="muted">
            Atur pembukaan pendaftaran dan pengaduan secara terpisah.
          </p>
          <dl
            className="settings-readiness"
            aria-label="Status pengaturan tersimpan"
          >
            <div>
              <dt>Pendaftaran tersimpan</dt>
              <dd>{profile.registrationOpen === "Ya" ? "Ya" : "Tidak"}</dd>
            </div>
            <div>
              <dt>Pengaduan & layanan tersimpan</dt>
              <dd>{profile.aspirationOpen === "Ya" ? "Ya" : "Tidak"}</dd>
            </div>
            <div>
              <dt>Kebijakan privasi tersimpan</dt>
              <dd>{profile.privacy.trim() ? "Sudah diisi" : "Belum diisi"}</dd>
            </div>
            <div>
              <dt>Site key Turnstile</dt>
              <dd>
                {demo
                  ? "Mode pratinjau"
                  : captchaSiteKey
                    ? "Terdeteksi"
                    : "Belum tersedia"}
              </dd>
            </div>
          </dl>
          <section
            className="server-readiness"
            aria-label="Kesiapan server pengajuan"
          >
            <h3>Kesiapan server pengajuan</h3>
            {demo ? (
              <p className="muted">
                Mode pratinjau; tidak menguji server produksi.
              </p>
            ) : (
              <>
                <p
                  role="status"
                  className={readiness.result?.ready ? "success" : "notice"}
                >
                  {readiness.loading
                    ? "Memeriksa konfigurasi…"
                    : readiness.failed
                      ? "Server belum dapat diperiksa. Pastikan deployment terbaru aktif."
                      : readiness.result?.ready
                        ? "Konfigurasi terdeteksi. Belum membuktikan pengiriman berhasil."
                        : "Konfigurasi belum lengkap atau tidak sesuai."}
                </p>
                {readiness.result?.checks ? (
                  <dl className="settings-readiness">
                    {readiness.result.checks.map((c) => (
                      <div key={c.name}>
                        <dt>{c.name}</dt>
                        <dd>
                          {c.ok ? "Siap — " : "Periksa — "}
                          {c.detail}
                        </dd>
                      </div>
                    ))}
                  </dl>
                ) : (
                  !readiness.loading && (
                    <p className="muted">
                      Detail belum dapat diverifikasi. Masuk kembali sebagai
                      Admin utama dan periksa Variables and Secrets pada
                      Production Cloudflare.
                    </p>
                  )
                )}
                <button
                  type="button"
                  className="btn secondary"
                  disabled={readiness.loading}
                  onClick={readiness.refresh}
                >
                  <RefreshCw size={16} /> Periksa kesiapan server
                </button>
                <p className="muted">
                  Nilai secret tidak ditampilkan. Lengkapi di Workers &amp;
                  Pages → SI-BMS → Settings → Variables and Secrets
                  (Production), kemudian deploy ulang.
                </p>
              </>
            )}
          </section>
          <button type="button" className="text-btn" onClick={onGuide}>
            <BookOpenCheck size={16} /> Panduan pengaktifan formulir
          </button>
          {(
            [
              ["registrationOpen", "Buka formulir pendaftaran"],
              ["aspirationOpen", "Buka formulir pengaduan & layanan"],
            ] as const
          ).map(([key, label]) => (
            <label key={key}>
              {label}
              <select
                aria-label={label}
                value={p[key]}
                onChange={(e) => SP({ ...p, [key]: e.target.value })}
              >
                <option>Tidak</option>
                <option>Ya</option>
              </select>
            </label>
          ))}
          {needsPrivacy ? (
            <div className="notice">
              Kebijakan privasi belum diisi. Pilihan Ya belum dapat disimpan.{" "}
              <button
                type="button"
                className="text-btn"
                onClick={() => privacyField.current?.focus()}
              >
                Isi kebijakan privasi
              </button>
            </div>
          ) : opensForm && !demo && !captchaSiteKey ? (
            <div className="notice">
              Site key Turnstile belum tersedia. Pengaturan dapat disimpan,
              tetapi pengiriman formulir memerlukan konfigurasi keamanan.
            </div>
          ) : opensForm ? (
            <div className="notice">
              Kebijakan privasi tersedia. Simpan profil, lalu uji formulir di
              portal publik.
            </div>
          ) : null}
        </section>
      </fieldset>
      {err && (
        <div className="error" role="alert">
          {err}
        </div>
      )}
      <button
        ref={submit}
        type="submit"
        className="btn primary"
        disabled={busy}
      >
        {busy ? "Menyimpan…" : "Simpan profil"}
      </button>
      {feedback && (
        <dialog
          ref={popup}
          className="profile-feedback"
          aria-labelledby="profile-feedback-title"
          onCancel={(e) => {
            e.preventDefault();
            closeFeedback();
          }}
        >
          <div
            className={
              feedback.success ? "feedback-icon ok" : "feedback-icon failed"
            }
          >
            {feedback.success ? (
              <CheckCircle2 size={28} />
            ) : (
              <AlertCircle size={28} />
            )}
          </div>
          <h2 id="profile-feedback-title">
            {feedback.success
              ? "Profil berhasil diperbarui"
              : "Profil belum tersimpan"}
          </h2>
          <p>{feedback.message}</p>
          <button
            type="button"
            className="btn primary"
            autoFocus
            onClick={closeFeedback}
          >
            {feedback.privacy ? "Isi kebijakan privasi" : "OK"}
          </button>
        </dialog>
      )}
    </form>
  );
}
function AuditView() {
  const [rows, S] = useState<Awaited<ReturnType<typeof getAudit>>>([]),
    [err, SE] = useState("");
  useEffect(() => {
    getAudit()
      .then(S)
      .catch((e) => SE(e.message));
  }, []);
  return (
    <div className="panel">
      <h1>Riwayat aktivitas</h1>
      {err && <div className="error">{err}</div>}
      {rows.length ? (
        <div className="table-scroll">
          <table>
            <thead>
              <tr>
                <th>Aksi</th>
                <th>Modul</th>
                <th>ID data</th>
                <th>Aktor (ID)</th>
                <th>Waktu</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((e, i) => (
                <tr key={i}>
                  <td>{e.action}</td>
                  <td>{e.kind}</td>
                  <td>{e.record_id}</td>
                  <td>{e.actor || "Sistem/publik"}</td>
                  <td>{new Date(e.created_at).toLocaleString("id-ID")}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="empty">Belum ada catatan aktivitas.</div>
      )}
    </div>
  );
}
createRoot(document.getElementById("root")!).render(<App />);

// Register only on the operational HTTPS site (including localhost production tests).
if (
  !demo &&
  window.isSecureContext &&
  "serviceWorker" in navigator &&
  /^https?:$/.test(location.protocol)
) {
  window.addEventListener("load", () => {
    void navigator.serviceWorker
      .register("/sw.js", { scope: "/", updateViaCache: "none" })
      .catch((err) => console.warn("PWA tidak dapat diaktifkan:", err));
  });
}
