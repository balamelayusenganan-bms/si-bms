import QRCode from "qrcode";
import { safeUrl, type Profile } from "./model";
import { bidangName } from "./adart";
import { KTA_MOTTO } from "./kta-brand";
import { loadPhotoImage } from "./identity-photo";
import type { CardSubject } from "./card-model";
export type CardArtwork = { front: string; back: string; warning: string };
const W = 204,
  H = 325,
  GOLD = "#d6b258",
  INK = "#151515",
  LIGHT = "#fff",
  MUTED = "#e8dfcb";
export const CARD_PIXEL_WIDTH = 638,
  CARD_PIXEL_HEIGHT = 1016;
function canvas() {
  const c = document.createElement("canvas");
  c.width = CARD_PIXEL_WIDTH;
  c.height = CARD_PIXEL_HEIGHT;
  const ctx = c.getContext("2d");
  if (!ctx) throw Error("Pencetakan kartu tidak didukung browser.");
  ctx.scale(c.width / W, c.height / H);
  ctx.textBaseline = "top";
  return { c, ctx };
}
function font(ctx: CanvasRenderingContext2D, size: number, bold = false) {
  ctx.font =
    (bold ? "700 " : "400 ") + size + "px Arial, Helvetica, sans-serif";
}
function wrap(ctx: CanvasRenderingContext2D, text: string, width: number) {
  const lines: string[] = [];
  let current = "";
  for (const word of text.replace(/\s+/g, " ").trim().split(" ")) {
    if (current && ctx.measureText(current + " " + word).width > width) {
      lines.push(current);
      current = "";
    }
    if (ctx.measureText(word).width <= width) {
      current += (current ? " " : "") + word;
      continue;
    }
    if (current) {
      lines.push(current);
      current = "";
    }
    for (const ch of word) {
      if (current && ctx.measureText(current + ch).width > width) {
        lines.push(current);
        current = "";
      }
      current += ch;
    }
  }
  if (current) lines.push(current);
  return lines;
}
function block(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  width: number,
  height: number,
  size: number,
  color: string,
  bold = false,
  align: CanvasTextAlign = "center",
) {
  let lines: string[] = [];
  while (size >= 5) {
    font(ctx, size, bold);
    lines = wrap(ctx, text, width);
    if (lines.length * size * 1.13 <= height) break;
    size -= 0.5;
  }
  if (lines.length * size * 1.13 > height)
    throw Error(
      "Teks kartu terlalu panjang untuk dicetak dengan jelas. Periksa nama/jabatan/unit.",
    );
  ctx.fillStyle = color;
  ctx.textAlign = align;
  lines.forEach((line, i) => ctx.fillText(line, x, y + i * size * 1.13));
}
// Name and titles share one line; measure the actual font, not character count.
function nameLine(ctx: CanvasRenderingContext2D, name: string) {
  const text = name.replace(/\s+/g, " ").trim();
  if (!text) return;
  const maxSize = 13,
    maxWidth = W - 20,
    target = maxWidth - 1;
  ctx.save();
  ctx.textAlign = "center";
  ctx.fillStyle = LIGHT;
  const measuredWidth = (size: number) => {
    font(ctx, size, true);
    const m = ctx.measureText(text);
    // Include overhanging glyphs while keeping the name centred.
    return Math.max(
      m.width,
      2 * Math.max(m.actualBoundingBoxLeft || 0, m.actualBoundingBoxRight || 0),
    );
  };
  let size = maxSize;
  if (measuredWidth(size) > target) {
    let low = 0.1,
      high = maxSize;
    for (let i = 0; i < 24; i++) {
      const mid = (low + high) / 2;
      if (measuredWidth(mid) <= target) low = mid;
      else high = mid;
    }
    size = low;
  }
  font(ctx, size, true);
  // A single draw call, without wrapping or ellipsis. Keep the original row.
  ctx.fillText(text, W / 2, 169 + (maxSize - size) / 2, target);
  ctx.restore();
}
function base(ctx: CanvasRenderingContext2D) {
  ctx.fillStyle = INK;
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = GOLD;
  ctx.fillRect(0, 0, W, 6);
  ctx.fillRect(0, H - 17, W, 17);
  ctx.strokeStyle = "#a58945";
  ctx.lineWidth = 0.8;
  ctx.strokeRect(0.5, 0.5, W - 1, H - 1);
  block(ctx, KTA_MOTTO, W / 2, H - 12, W - 10, 10, 7, INK, true);
}
function contain(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  x: number,
  y: number,
  w: number,
  h: number,
) {
  const s = Math.min(w / img.naturalWidth, h / img.naturalHeight);
  ctx.drawImage(
    img,
    x + (w - img.naturalWidth * s) / 2,
    y + (h - img.naturalHeight * s) / 2,
    img.naturalWidth * s,
    img.naturalHeight * s,
  );
}
function line(ctx: CanvasRenderingContext2D, y: number) {
  ctx.strokeStyle = "#8d7743";
  ctx.lineWidth = 0.6;
  ctx.beginPath();
  ctx.moveTo(13, y);
  ctx.lineTo(W - 13, y);
  ctx.stroke();
}
const timeout = <T>(p: Promise<T>, ms = 12000) =>
  new Promise<T>((resolve, reject) => {
    const t = setTimeout(
      () => reject(Error("Pemuatan gambar terlalu lama.")),
      ms,
    );
    p.then(
      (v) => {
        clearTimeout(t);
        resolve(v);
      },
      (e) => {
        clearTimeout(t);
        reject(e);
      },
    );
  });
export async function makeCardLogo(
  profile: Profile,
): Promise<{ image: HTMLImageElement | null; warning: string }> {
  const url = safeUrl(profile.logo);
  if (!url)
    return {
      image: null,
      warning: "Logo belum diatur; menggunakan tanda BMS.",
    };
  try {
    return { image: await timeout(loadPhotoImage(url, true)), warning: "" };
  } catch {
    return {
      image: null,
      warning:
        "Logo resmi gagal dimuat; tanda BMS digunakan. Periksa logo sebelum cetak resmi.",
    };
  }
}
export async function renderCardArtwork(
  subject: CardSubject,
  photo: string,
  logo: { image: HTMLImageElement | null; warning: string },
  baseUrl: string,
  isDemo = false,
): Promise<CardArtwork> {
  const { member, board, unit } = subject;
  if (
    member.status !== "Aktif" ||
    !member.member_number ||
    !member.verification_token
  )
    throw Error("Bala tidak aktif atau KTA belum diterbitkan.");
  const img = photo ? await timeout(loadPhotoImage(photo)) : null;
  const qr = await loadPhotoImage(
    await QRCode.toDataURL(baseUrl + "#verify/" + member.verification_token, {
      width: 540,
      margin: 4,
      errorCorrectionLevel: "M",
    }),
  );
  const f = canvas(),
    b = canvas();
  const ctx = f.ctx,
    back = b.ctx;
  base(ctx);
  base(back);
  ctx.fillStyle = "#2d2921";
  ctx.fillRect(14, 15, 36, 36);
  if (logo.image) contain(ctx, logo.image, 14, 15, 36, 36);
  else block(ctx, "BMS", 32, 27, 32, 18, 12, GOLD, true);
  block(ctx, "BALA MELAYU", 57, 21, 134, 13, 10, LIGHT, true, "left");
  block(ctx, "SENGANAN", 57, 34, 134, 13, 10, LIGHT, true, "left");
  block(
    ctx,
    "ID CARD · " + (board ? "PENGURUS" : "BALA") + (isDemo ? " · DEMO" : ""),
    W / 2,
    60,
    W - 20,
    14,
    9,
    GOLD,
    true,
  );
  const px = 66,
    py = 78,
    pw = 72,
    ph = 83.37;
  ctx.fillStyle = "#2c2922";
  ctx.fillRect(px, py, pw, ph);
  ctx.strokeStyle = GOLD;
  ctx.strokeRect(px, py, pw, ph);
  if (img) {
    ctx.save();
    ctx.beginPath();
    ctx.rect(px + 0.6, py + 0.6, pw - 1.2, ph - 1.2);
    ctx.clip();
    contain(ctx, img, px, py, pw, ph);
    ctx.restore();
  } else
    block(
      ctx,
      member.title
        .trim()
        .split(/\s+/)
        .slice(0, 2)
        .map((w) => w[0]?.toUpperCase())
        .join(""),
      W / 2,
      109,
      pw - 4,
      30,
      22,
      GOLD,
      true,
    );
  nameLine(ctx, member.title);
  block(
    ctx,
    board?.data.position || member.data.memberType || "Bala aktif",
    W / 2,
    209,
    W - 18,
    23,
    9.7,
    GOLD,
    true,
  );
  if (board?.data.bidang)
    block(
      ctx,
      bidangName(board.data.bidang),
      W / 2,
      233,
      W - 18,
      18,
      8.1,
      MUTED,
    );
  line(ctx, 253);
  block(ctx, "NO. ANGGOTA", W / 2, 258, W - 20, 10, 7.4, MUTED);
  block(ctx, member.member_number, W / 2, 270, W - 18, 14, 10.4, LIGHT, true);
  block(
    ctx,
    unit || "Unit belum ditentukan",
    W / 2,
    287,
    W - 22,
    18,
    8.8,
    MUTED,
  );
  block(back, "BALA MELAYU SENGANAN", W / 2, 21, W - 20, 16, 10.4, GOLD, true);
  block(back, "IDENTITAS ORGANISASI", W / 2, 40, W - 20, 11, 8.1, MUTED);
  back.fillStyle = "white";
  back.fillRect(51, 58, 102, 102);
  back.imageSmoothingEnabled = false;
  back.drawImage(qr, 51, 58, 102, 102);
  back.imageSmoothingEnabled = true;
  block(back, "PINDAI UNTUK VERIFIKASI", W / 2, 171, W - 20, 15, 9, GOLD, true);
  block(
    back,
    "QR memeriksa status keanggotaan Bala, bukan jabatan atau foto.",
    W / 2,
    187,
    W - 22,
    29,
    8.2,
    MUTED,
  );
  line(back, 219);
  block(back, "Nomor KTA", W / 2, 226, W - 20, 11, 7.7, MUTED);
  block(back, member.member_number, W / 2, 239, W - 20, 14, 10.2, LIGHT, true);
  if (board) {
    block(back, "Masa bakti tercatat", W / 2, 257, W - 20, 10, 7.2, MUTED);
    block(
      back,
      [board.data.start, board.data.end].filter(Boolean).join(" – ") ||
        "Belum diisi",
      W / 2,
      270,
      W - 20,
      13,
      8.5,
      LIGHT,
      true,
    );
  }
  block(
    back,
    board
      ? "Bukan identitas pemerintah. Jabatan mengikuti SK."
      : "Bukan kartu identitas pemerintah.",
    W / 2,
    288,
    W - 20,
    17,
    7.5,
    MUTED,
  );
  return {
    front: f.c.toDataURL("image/png"),
    back: b.c.toDataURL("image/png"),
    warning: logo.warning,
  };
}
export function downloadCardImage(url: string, number: string, side: string) {
  const a = document.createElement("a");
  a.href = url;
  a.download =
    "ID-BMS-" + number.replace(/[^a-zA-Z0-9-]/g, "_") + "-" + side + ".png";
  a.click();
}
