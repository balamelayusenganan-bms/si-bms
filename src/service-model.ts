export type ServiceReceipt = { number: string; code: string };
export type ServiceCase = {
  record_id: string;
  number: string;
  assignee_id: string | null;
  created_at: string;
  updated_at: string;
};
export type ServiceEvent = {
  id: number;
  record_id: string;
  event_type: "status" | "assignment" | "note";
  status: string;
  note: string;
  assignee_name: string;
  actor?: string | null;
  created_at: string;
};
export type ServiceAssignee = {
  id: string;
  name: string;
  position: string;
  active: boolean;
};
export type ServiceTracking = {
  number: string;
  status: string;
  created_at: string;
  status_at: string;
  events: { status: string; created_at: string }[];
};
export const serviceStatuses = [
  "Diterima",
  "Diproses",
  "Ditindaklanjuti",
  "Ditutup",
];
export const serviceStatusDescriptions: Record<string, string> = {
  Diterima: "Pengajuan sudah tercatat dan menunggu penelaahan pengurus.",
  Diproses: "Pengurus sedang memeriksa dan menyiapkan tindak lanjut.",
  Ditindaklanjuti:
    "Tindak lanjut sudah dicatat oleh pengurus; bukan jaminan bantuan telah diberikan.",
  Ditutup:
    "Penanganan pengajuan ditutup. Hubungi sekretariat jika membutuhkan penjelasan.",
};
