import React, { useEffect, useState } from "react";
import { Entry, Role, entry, rupiah } from "./model";
import { rpc } from "./member-api";
import { demo, saveRecord } from "./api";
import { localDate } from "./adart";
import { cashLedger, CashSnapshot } from "./cash-model";

export function CashWorkspace({
  records,
  role,
  refresh,
  go,
}: {
  records: Entry[];
  role: Role;
  refresh: () => Promise<unknown>;
  go: (s: string) => void;
}) {
  const [snapshot, S] = useState<CashSnapshot | null>(null),
    [error, E] = useState(""),
    [message, M] = useState(""),
    [busy, B] = useState(false),
    [until, U] = useState(localDate()),
    [from, F] = useState(""),
    [account, A] = useState(""),
    [reverse, R] = useState(""),
    [category, Category] = useState("Bulanan");
  const writable = ["admin", "bendahara"].includes(role),
    config = snapshot?.config,
    ledger = config
      ? cashLedger(config, records, snapshot!.transfers, until)
      : null,
    start = from || config?.start_on || "",
    validPeriod = !!config && start >= config.start_on && start <= until;
  const lines =
    ledger?.lines.filter(
      (l) => l.date >= start && (!account || l.account === account),
    ) || [];
  const amount = (n: number) => rupiah(Number(n));
  const msg = (e: unknown) => (e instanceof Error ? e.message : String(e));
  async function load() {
    try {
      S(
        demo
          ? { config: null, transfers: [], reconciliations: [] }
          : await rpc<CashSnapshot>("bms_cash_snapshot_v226"),
      );
    } catch (e) {
      E(msg(e));
    }
  }
  useEffect(() => {
    void load();
  }, []);
  async function submit(e: React.FormEvent<HTMLFormElement>, action: string) {
    e.preventDefault();
    const form = e.currentTarget,
      payload = Object.fromEntries(new FormData(form));
    if (
      action === "configure" &&
      !confirm(
        "Saldo awal ditetapkan sekali. Pastikan tidak menghitung transaksi lama dua kali. Lanjut?",
      )
    )
      return;
    B(true);
    E("");
    M("");
    try {
      if (demo) throw Error("Mode demo: pembukuan tidak tersimpan.");
      await rpc("bms_cash_action_v226", {
        p_action: action,
        p_payload: payload,
      });
      M(
        "Berhasil menyimpan " +
          ({
            configure: "saldo awal",
            transfer: "transfer",
            reverse: "pembalikan",
            reconcile: "rekonsiliasi",
          }[action] || action) +
          ".",
      );
      form.reset();
      R("");
      await load();
      await refresh();
    } catch (e) {
      E(msg(e));
    } finally {
      B(false);
    }
  }
  function dateInput() {
    return (
      <input
        name="date"
        type="date"
        required
        defaultValue={localDate()}
        min={config?.start_on}
        max={localDate()}
      />
    );
  }
  function moneyInput(name: string, positive = false) {
    return (
      <input
        name={name}
        inputMode="numeric"
        type="number"
        min={positive ? 1 : 0}
        max="999999999999999"
        step="1"
        required
      />
    );
  }
  function reference() {
    return (
      <label>
        Nomor bukti / referensi
        <input name="reference" required maxLength={300} />
      </label>
    );
  }
  function csv() {
    const esc = (s: unknown) =>
      '"' +
      String(s ?? "")
        .replace(/^[=+\-@\t\r]/, "'$&")
        .replaceAll('"', '""') +
      '"';
    const rows = [
      [
        "Tanggal",
        "Kas/Rekening",
        "Uraian",
        "Bukti",
        "Masuk",
        "Keluar",
        "Jenis",
      ],
      ...lines.map((l) => [
        l.date,
        l.account,
        l.title,
        l.reference,
        l.inflow,
        l.outflow,
        l.type,
      ]),
    ];
    const blob = new Blob(
      ["\uFEFF" + rows.map((r) => r.map(esc).join(";")).join("\r\n")],
      { type: "text/csv;charset=utf-8" },
    );
    const u = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = u;
    a.download = "BMS-buku-kas-" + start + "-" + until + ".csv";
    a.click();
    setTimeout(() => URL.revokeObjectURL(u), 1000);
  }
  async function draft() {
    if (
      !ledger ||
      !config ||
      !confirm("Buat draf laporan keseluruhan kas dan bank periode terpilih?")
    )
      return;
    B(true);
    E("");
    M("");
    try {
      const period = ledger.lines.filter(
          (l) => l.date >= start && l.type === "Transaksi",
        ),
        desc = [
          "Periode " + start + " s.d. " + until,
          "Saldo awal periode Tunai: " + amount(ledger.balance("Tunai", start)),
          "Saldo awal periode Bank: " + amount(ledger.balance("Bank", start)),
          "Penerimaan: " + amount(period.reduce((v, l) => v + l.inflow, 0)),
          "Pengeluaran: " + amount(period.reduce((v, l) => v + l.outflow, 0)),
          "Saldo akhir Tunai: " + amount(ledger.cash),
          "Saldo akhir Bank: " + amount(ledger.bank),
          "Jumlah: " + amount(ledger.cash + ledger.bank),
          "Transfer internal tidak dihitung sebagai penerimaan atau pengeluaran.",
          "Transaksi tidak valid untuk rekap: " +
            ledger.excluded +
            ". Periksa bukti dan rekonsiliasi sebelum pengesahan.",
        ].join("\n");
      await saveRecord(
        entry(
          "annual_report",
          "Draf buku kas " + start + " – " + until,
          "Draf",
          {
            category,
            year: until.slice(0, 4),
            period: start + " s.d. " + until,
            description: desc,
            publicToMembers: "Tidak",
          },
        ),
      );
      await refresh();
      M("Draf laporan berhasil dibuat. Periksa pada Laporan berkala & LPJ.");
    } catch (e) {
      E(msg(e));
    } finally {
      B(false);
    }
  }
  return (
    <>
      <div className="desk-welcome">
        <div>
          <span className="kicker">Keuangan organisasi</span>
          <h1>Buku kas & bank</h1>
          <p>
            Satu kas tunai dan satu rekening organisasi. Semua transaksi
            Tercatat ditarik dari modul Keuangan, bukan diinput ulang.
          </p>
        </div>
      </div>
      <div className="guide-actions no-print">
        <button className="btn secondary" onClick={() => go("admin/finance")}>
          Transaksi & bukti
        </button>
        {writable && (
          <button
            className="btn secondary"
            onClick={() => go("admin/engagement")}
          >
            Konfirmasi iuran
          </button>
        )}
        <button
          className="btn secondary"
          onClick={() => go("admin/annual_report")}
        >
          Laporan & LPJ
        </button>
        <button
          className="btn secondary"
          onClick={async () => {
            await refresh();
            await load();
          }}
        >
          Muat ulang
        </button>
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
      {!snapshot && (
        <p>Memuat pembukuan… Pastikan migrasi 2.2.6 telah dijalankan.</p>
      )}
      {snapshot && !config && (
        <section className="panel">
          <h2>Saldo awal belum ditetapkan</h2>
          <p>
            Masukkan saldo sesaat sebelum transaksi pertama pada tanggal mulai.
            Transaksi sebelum tanggal ini tidak dijumlahkan kembali. Tetapkan
            satu kali berdasarkan bukti.
          </p>
          {writable && (
            <form onSubmit={(e) => submit(e, "configure")}>
              <div className="filters">
                <label>Tanggal mulai{dateInput()}</label>
                <label>
                  Nama bank
                  <input name="bank_name" required maxLength={150} />
                </label>
                <label>
                  Atas nama (organisasi)
                  <input name="holder" maxLength={150} />
                </label>
                <label>
                  4 digit terakhir (opsional)
                  <input
                    name="last4"
                    pattern="[0-9]{4}"
                    maxLength={4}
                    inputMode="numeric"
                  />
                </label>
                <label>Saldo kas tunai (Rp){moneyInput("opening_cash")}</label>
                <label>
                  Saldo rekening bank (Rp){moneyInput("opening_bank")}
                </label>
                {reference()}
              </div>
              <button className="btn primary" disabled={busy}>
                Tetapkan saldo awal
              </button>
            </form>
          )}
        </section>
      )}
      {config && ledger && (
        <>
          <section className="panel">
            <h2>Posisi kas & rekening</h2>
            <p>
              {config.bank_name} {config.last4 ? "•••• " + config.last4 : ""} ·{" "}
              {config.holder || "Rekening organisasi"} · Mulai {config.start_on}{" "}
              · Bukti awal {config.reference}
            </p>
            <p>
              Saldo awal ditetapkan: Tunai {amount(config.opening_cash)} · Bank{" "}
              {amount(config.opening_bank)}.
            </p>
            <div className="filters">
              <label>
                Dari tanggal
                <input
                  type="date"
                  min={config.start_on}
                  max={until}
                  value={start}
                  onChange={(e) => F(e.target.value)}
                />
              </label>
              <label>
                Sampai tanggal
                <input
                  type="date"
                  min={config.start_on}
                  max={localDate()}
                  value={until}
                  onChange={(e) => U(e.target.value)}
                />
              </label>
              <label>
                Filter buku
                <select value={account} onChange={(e) => A(e.target.value)}>
                  <option value="">Semua kas/rekening</option>
                  <option>Tunai</option>
                  <option>Bank</option>
                </select>
              </label>
            </div>
            {!validPeriod ? (
              <p className="error">Periode tidak valid.</p>
            ) : (
              <>
                <div className="metric-grid">
                  {[
                    ["Saldo Tunai", ledger.cash],
                    ["Saldo Bank", ledger.bank],
                    ["Total kas & bank", ledger.cash + ledger.bank],
                  ].map(([label, n]) => (
                    <div className="metric" key={label}>
                      <span>{label}</span>
                      <strong>{amount(Number(n))}</strong>
                    </div>
                  ))}
                </div>
                <p>
                  Saldo awal periode: Tunai{" "}
                  {amount(ledger.balance("Tunai", start))} · Bank{" "}
                  {amount(ledger.balance("Bank", start))}.
                </p>
                {ledger.excluded > 0 && (
                  <p className="notice">
                    {ledger.excluded} transaksi Tercatat tidak memiliki
                    akun/tanggal/nominal valid dan tidak masuk buku. Telusuri
                    melalui Keuangan sebelum menggunakan laporan.
                  </p>
                )}
                <div className="table-wrap">
                  <table>
                    <thead>
                      <tr>
                        <th>Tanggal</th>
                        <th>Kas</th>
                        <th>Uraian / bukti</th>
                        <th>Masuk</th>
                        <th>Keluar</th>
                      </tr>
                    </thead>
                    <tbody>
                      {lines.map((l) => (
                        <tr key={l.id}>
                          <td>{l.date}</td>
                          <td>{l.account}</td>
                          <td>
                            {l.title}
                            <br />
                            <small>
                              {l.reference} · {l.type}
                            </small>
                          </td>
                          <td>{amount(l.inflow)}</td>
                          <td>{amount(l.outflow)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <div className="guide-actions">
                  <button className="btn secondary" onClick={csv}>
                    Unduh CSV buku kas
                  </button>
                  {writable && (
                    <>
                      <label>
                        Jenis laporan
                        <select
                          value={category}
                          onChange={(e) => Category(e.target.value)}
                        >
                          <option>Bulanan</option>
                          <option>Semesteran</option>
                          <option>Tahunan</option>
                        </select>
                      </label>
                      <button
                        className="btn primary"
                        disabled={busy}
                        onClick={draft}
                      >
                        Buat draf laporan semua kas
                      </button>
                    </>
                  )}
                </div>
              </>
            )}
          </section>
          <section className="panel">
            <h2>Transfer internal kas ↔ bank</h2>
            <p>
              Setoran atau penarikan memindahkan saldo, bukan pendapatan/belanja
              baru. Koreksi dilakukan dengan transfer kebalikan dan bukti
              berbeda.
            </p>
            {writable && (
              <form onSubmit={(e) => submit(e, "transfer")}>
                <div className="filters">
                  <label>Tanggal{dateInput()}</label>
                  <label>
                    Dari
                    <select name="from_account">
                      <option>Tunai</option>
                      <option>Bank</option>
                    </select>
                  </label>
                  <label>Nominal (Rp){moneyInput("amount", true)}</label>
                  {reference()}
                  <label>
                    Catatan
                    <input name="note" maxLength={1000} />
                  </label>
                </div>
                <button className="btn primary" disabled={busy}>
                  Catat transfer
                </button>
              </form>
            )}
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Tanggal</th>
                    <th>Arah</th>
                    <th>Nominal</th>
                    <th>Bukti</th>
                    <th>Jenis</th>
                  </tr>
                </thead>
                <tbody>
                  {snapshot.transfers.map((t) => (
                    <tr key={t.id}>
                      <td>{t.date}</td>
                      <td>
                        {t.from_account} →{" "}
                        {t.from_account === "Bank" ? "Tunai" : "Bank"}
                      </td>
                      <td>{amount(t.amount)}</td>
                      <td>{t.reference}</td>
                      <td>
                        {t.reverse_of
                          ? "Pembalikan"
                          : snapshot.transfers.some(
                                (r) => r.reverse_of === t.id,
                              )
                            ? "Sudah dibalik"
                            : "Transfer"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {writable && (
              <form onSubmit={(e) => submit(e, "reverse")}>
                <h3>Koreksi transfer</h3>
                <div className="filters">
                  <label>
                    Transfer asli
                    <select
                      required
                      name="id"
                      value={reverse}
                      onChange={(e) => R(e.target.value)}
                    >
                      <option value="">Pilih transfer</option>
                      {snapshot.transfers
                        .filter(
                          (t) =>
                            !t.reverse_of &&
                            !snapshot.transfers.some(
                              (r) => r.reverse_of === t.id,
                            ),
                        )
                        .map((t) => (
                          <option key={t.id} value={t.id}>
                            {t.date} · {t.reference} · {amount(t.amount)}
                          </option>
                        ))}
                    </select>
                  </label>
                  <label>Tanggal{dateInput()}</label>
                  {reference()}
                  <label>
                    Alasan
                    <input name="note" required maxLength={1000} />
                  </label>
                </div>
                <button className="btn secondary" disabled={busy || !reverse}>
                  Catat pembalikan
                </button>
              </form>
            )}
          </section>
          <section className="panel">
            <h2>Rekonsiliasi rekening bank</h2>
            <p>
              Bandingkan saldo buku dengan saldo rekening koran per tanggal.
              Catatan selisih tidak otomatis mengubah saldo.
            </p>
            {writable && (
              <form onSubmit={(e) => submit(e, "reconcile")}>
                <div className="filters">
                  <label>Tanggal rekening koran{dateInput()}</label>
                  <label>
                    Saldo rekening koran (Rp)
                    <input
                      name="statement_balance"
                      type="number"
                      step="1"
                      min="-999999999999999"
                      max="999999999999999"
                      required
                    />
                  </label>
                  {reference()}
                </div>
                <button className="btn primary" disabled={busy}>
                  Simpan rekonsiliasi
                </button>
              </form>
            )}
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Tanggal</th>
                    <th>Saldo buku saat dicatat</th>
                    <th>Rekening koran</th>
                    <th>Selisih</th>
                    <th>Bukti</th>
                  </tr>
                </thead>
                <tbody>
                  {snapshot.reconciliations.map((r) => (
                    <tr key={r.id}>
                      <td>{r.date}</td>
                      <td>{amount(r.book_balance)}</td>
                      <td>{amount(r.statement_balance)}</td>
                      <td>
                        {amount(
                          Number(r.statement_balance) - Number(r.book_balance),
                        )}
                      </td>
                      <td>{r.reference}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </>
      )}
    </>
  );
}
