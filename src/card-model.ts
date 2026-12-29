import type { Entry } from "./model";
import { eligibleMain, linkedBoardMember } from "./identity-model";
import { bidangName } from "./adart";
export const PHOTO_WIDTH = 570,
  PHOTO_HEIGHT = 660;
export const MAX_SOURCE_BYTES = 5 * 1024 * 1024,
  MAX_PHOTO_BYTES = 1024 * 1024;
export type Crop = { zoom: number; x: number; y: number; rotation: number };
export const initialCrop: Crop = { zoom: 1, x: 0, y: 0, rotation: 0 };
export const clamp = (n: number, min: number, max: number) =>
  Math.max(min, Math.min(max, n));
export function cropGeometry(
  w: number,
  h: number,
  crop: Crop,
  fw = PHOTO_WIDTH,
  fh = PHOTO_HEIGHT,
) {
  if (![w, h, fw, fh].every((v) => Number.isFinite(v) && v > 0))
    throw Error("Ukuran foto tidak valid.");
  const rotation = (((Math.round(crop.rotation / 90) * 90) % 360) + 360) % 360;
  const rotated = rotation === 90 || rotation === 270;
  const rw = rotated ? h : w,
    rh = rotated ? w : h;
  const zoom = clamp(Number.isFinite(crop.zoom) ? crop.zoom : 1, 1, 3);
  const scale = Math.max(fw / rw, fh / rh) * zoom;
  const maxX = Math.max(0, (rw * scale - fw) / 2),
    maxY = Math.max(0, (rh * scale - fh) / 2);
  return {
    rotation,
    scale,
    zoom,
    dx: clamp(Number.isFinite(crop.x) ? crop.x : 0, -1, 1) * maxX,
    dy: clamp(Number.isFinite(crop.y) ? crop.y : 0, -1, 1) * maxY,
    maxX,
    maxY,
  };
}
export function dragCrop(
  w: number,
  h: number,
  crop: Crop,
  dx: number,
  dy: number,
  fw: number,
  fh: number,
): Crop {
  const g = cropGeometry(w, h, crop, fw, fh);
  return {
    ...crop,
    x: g.maxX ? clamp((g.dx + dx) / g.maxX, -1, 1) : 0,
    y: g.maxY ? clamp((g.dy + dy) / g.maxY, -1, 1) : 0,
  };
}
// Minimal position projection used by both admin and the private Bala RPC.
export type CardOffice = {
  id: string;
  position: string;
  bidang: string;
  unitName: string;
  start: string;
  end: string;
};
const unitTitle = (records: Entry[], id?: string) =>
  records.find(r => r.kind === "unit" && r.id === id)?.title || "";
export function cardOffice(board: Entry, records: Entry[]): CardOffice {
  return {
    id: board.id,
    position: (board.data.position || "").trim(),
    bidang: (board.data.bidang || "").trim(),
    unitName: unitTitle(records, board.data.unitId),
    start: board.data.start || "",
    end: board.data.end || "",
  };
}
export function cardOffices(member: Entry, records: Entry[]): CardOffice[] {
  // Default for bulk/single: same unit first, most recent start next, stable ID.
  return records.filter(b =>
    !!b.data.position?.trim() && linkedBoardMember(b, [member])?.id === member.id
  ).sort((a,b) => {
    const priority = (r: Entry) => r.data.unitId && r.data.unitId === member.data.unitId ? 0 : 1;
    return priority(a)-priority(b) || (b.data.start||"").localeCompare(a.data.start||"") || a.id.localeCompare(b.id);
  }).map(b => cardOffice(b, records));
}
export function selectedOffice(offices: CardOffice[], id?: string): CardOffice | undefined {
  return offices.find(o => o.id === id) || offices[0];
}
export function cardOfficeLabel(subject: CardSubject) {
  const office = subject.office;
  const position = (subject.board?.data.position || office?.position || "").trim() || "Anggota";
  const code = (subject.board?.data.bidang || office?.bidang || "").trim();
  return { position, bidang: code ? bidangName(code) : "" };
}
export type CardSubject = {
  id: string;
  member: Entry;
  board?: Entry;
  office?: CardOffice;
  unit: string;
};
export function cardSubjects(
  records: Entry[],
  kind: "member" | "board",
): CardSubject[] {
  const unit = (id?: string) =>
    records.find((r) => r.kind === "unit" && r.id === id)?.title ||
    "Unit belum ditentukan";
  return records
    .flatMap((r) => {
      if (kind === "member" && eligibleMain(r)) {
        const office = selectedOffice(cardOffices(r, records));
        return [{ id: r.id, member: r, office, unit: office?.unitName || unit(r.data.unitId) }];
      }
      if (kind === "board") {
        const member = linkedBoardMember(r, records);
        if (member)
          return [
            {
              id: r.id,
              member,
              board: r,
              office: cardOffice(r, records),
              unit: unit(r.data.unitId || member.data.unitId),
            },
          ];
      }
      return [];
    })
    .sort(
      (a, b) =>
        (a.member.member_number || "").localeCompare(
          b.member.member_number || "",
          "id",
        ) || a.id.localeCompare(b.id),
    );
}
export function filterSubjects(
  rows: CardSubject[],
  query: string,
  unit: string,
  field: string,
) {
  const q = query.trim().toLocaleLowerCase("id-ID");
  return rows.filter(
    (r) =>
      (!unit || r.unit === unit) &&
      (!field || (r.board?.data.bidang || r.office?.bidang) === field) &&
      (!q ||
        [r.member.title, r.member.member_number, cardOfficeLabel(r).position, cardOfficeLabel(r).bidang]
          .filter(Boolean)
          .join(" ")
          .toLocaleLowerCase("id-ID")
          .includes(q)),
  );
}
export function pagesOfCards<T>(rows: T[], perPage = 3): T[][] {
  return Array.from({ length: Math.ceil(rows.length / perPage) }, (_, i) =>
    rows.slice(i * perPage, (i + 1) * perPage),
  );
}
