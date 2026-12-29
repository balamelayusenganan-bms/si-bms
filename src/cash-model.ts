import type { Entry } from "./model";
export type CashConfig = {
  start_on: string;
  bank_name: string;
  holder: string;
  last4: string;
  opening_cash: number;
  opening_bank: number;
  reference: string;
};
export type CashTransfer = {
  id: string;
  date: string;
  from_account: "Tunai" | "Bank";
  amount: number;
  reference: string;
  note: string;
  reverse_of?: string | null;
};
export type Reconciliation = {
  id: string;
  date: string;
  statement_balance: number;
  book_balance: number;
  reference: string;
};
export type CashSnapshot = {
  config: CashConfig | null;
  transfers: CashTransfer[];
  reconciliations: Reconciliation[];
};
export type CashLine = {
  id: string;
  date: string;
  account: "Tunai" | "Bank";
  title: string;
  reference: string;
  inflow: number;
  outflow: number;
  type: "Transaksi" | "Transfer";
};
const validMoney = (v: string) =>
  /^\d{1,15}$/.test(v) && Number.isSafeInteger(Number(v));
export function cashLedger(
  config: CashConfig,
  records: Entry[],
  transfers: CashTransfer[],
  until: string,
) {
  const lines: CashLine[] = [];
  let excluded = 0;
  for (const e of records.filter(
    (x) => x.kind === "finance" && x.status === "Tercatat",
  )) {
    const d = e.data;
    if (
      !/^\d{4}-\d{2}-\d{2}$/.test(d.date || "") ||
      !["Tunai", "Bank"].includes(d.account) ||
      !["Penerimaan", "Pengeluaran"].includes(d.direction) ||
      !validMoney(d.amount || "")
    ) {
      excluded++;
      continue;
    }
    if (d.date < config.start_on || d.date > until) continue;
    lines.push({
      id: e.id,
      date: d.date,
      account: d.account as CashLine["account"],
      title: e.title,
      reference: d.reference || "",
      inflow: d.direction === "Penerimaan" ? Number(d.amount) : 0,
      outflow: d.direction === "Pengeluaran" ? Number(d.amount) : 0,
      type: "Transaksi",
    });
  }
  for (const t of transfers.filter(
    (t) => t.date >= config.start_on && t.date <= until,
  )) {
    lines.push(
      {
        id: t.id + "-out",
        date: t.date,
        account: t.from_account,
        title: "Transfer ke " + (t.from_account === "Bank" ? "Tunai" : "Bank"),
        reference: t.reference,
        inflow: 0,
        outflow: Number(t.amount),
        type: "Transfer",
      },
      {
        id: t.id + "-in",
        date: t.date,
        account: t.from_account === "Bank" ? "Tunai" : "Bank",
        title: "Transfer dari " + t.from_account,
        reference: t.reference,
        inflow: Number(t.amount),
        outflow: 0,
        type: "Transfer",
      },
    );
  }
  lines.sort(
    (a, b) => a.date.localeCompare(b.date) || a.id.localeCompare(b.id),
  );
  const balance = (a: "Tunai" | "Bank", before?: string) =>
    Number(a === "Tunai" ? config.opening_cash : config.opening_bank) +
    lines
      .filter((l) => l.account === a && (!before || l.date < before))
      .reduce((v, l) => v + l.inflow - l.outflow, 0);
  return {
    lines,
    excluded,
    cash: balance("Tunai"),
    bank: balance("Bank"),
    balance,
  };
}
