import { supabase, demo } from "./api";
import { rpc } from "./member-api";
import {
  MAX_PHOTO_BYTES,
  MAX_SOURCE_BYTES,
  PHOTO_WIDTH,
  PHOTO_HEIGHT,
  cropGeometry,
  type Crop,
} from "./card-model";
const bucket = "bms-identity-photos";
const demoPhotos = new Map<string, string>();
const path = (id: string) => id + "/photo.jpg";
export const photoDataUrl = (blob: Blob): Promise<string> =>
  new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(Error("Foto tidak dapat dibaca."));
    reader.readAsDataURL(blob);
  });
export async function readIdentityPhoto(id: string): Promise<string> {
  if (demo) return demoPhotos.get(id) || "";
  if (!supabase) throw Error("Supabase tidak tersedia.");
  if (!(await rpc<boolean>("bms_photo_exists_v222", { p_member: id })))
    return "";
  const { data, error } = await supabase.storage
    .from(bucket)
    .download(path(id));
  if (error) throw Error("Foto belum dapat dimuat: " + error.message);
  if (!data || data.size > MAX_PHOTO_BYTES)
    throw Error("Ukuran foto tersimpan tidak valid.");
  return photoDataUrl(new Blob([data], { type: "image/jpeg" }));
}
export async function saveIdentityPhoto(id: string, blob: Blob) {
  if (
    blob.type !== "image/jpeg" ||
    blob.size > MAX_PHOTO_BYTES ||
    blob.size === 0
  )
    throw Error("Hasil foto JPEG maksimal 1 MB.");
  if (demo) {
    demoPhotos.set(id, await photoDataUrl(blob));
    return;
  }
  if (!supabase) throw Error("Supabase tidak tersedia.");
  const { error } = await supabase.storage
    .from(bucket)
    .upload(path(id), blob, {
      upsert: true,
      contentType: "image/jpeg",
      cacheControl: "0",
    });
  if (error) throw Error(error.message);
}
export async function removeIdentityPhoto(id: string) {
  if (demo) {
    demoPhotos.delete(id);
    return;
  }
  if (!supabase) throw Error("Supabase tidak tersedia.");
  // DELETE may return zero rows under RLS; confirm independently rather than claiming success.
  const { error } = await supabase.storage.from(bucket).remove([path(id)]);
  if (error) throw Error(error.message);
  if (await rpc<boolean>("bms_photo_exists_v222", { p_member: id }))
    throw Error("Foto masih tersimpan; muat ulang dan coba lagi.");
}
export function loadPhotoImage(
  url: string,
  external = false,
): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    if (external) img.crossOrigin = "anonymous";
    img.onload = () =>
      img.naturalWidth > 0 && img.naturalHeight > 0
        ? resolve(img)
        : reject(Error("Foto kosong."));
    img.onerror = () => reject(Error("Gambar tidak dapat dibaca."));
    img.src = url;
  });
}
export async function decodePhotoFile(file: File) {
  if (
    !["image/jpeg", "image/png", "image/webp"].includes(file.type) ||
    file.size < 1 ||
    file.size > MAX_SOURCE_BYTES
  )
    throw Error("Pilih JPG, PNG atau WebP maksimal 5 MB.");
  const img = await loadPhotoImage(await photoDataUrl(file));
  if (img.naturalWidth * img.naturalHeight > 40_000_000)
    throw Error("Resolusi terlalu besar. Kecilkan foto terlebih dahulu.");
  return img;
}
export function drawCrop(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  crop: Crop,
) {
  const w = ctx.canvas.width,
    h = ctx.canvas.height,
    g = cropGeometry(img.naturalWidth, img.naturalHeight, crop, w, h);
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, w, h);
  ctx.save();
  ctx.translate(w / 2 + g.dx, h / 2 + g.dy);
  ctx.rotate((g.rotation * Math.PI) / 180);
  ctx.scale(g.scale, g.scale);
  ctx.drawImage(img, -img.naturalWidth / 2, -img.naturalHeight / 2);
  ctx.restore();
}
export async function cropBlob(
  img: HTMLImageElement,
  crop: Crop,
): Promise<Blob> {
  const canvas = document.createElement("canvas");
  canvas.width = PHOTO_WIDTH;
  canvas.height = PHOTO_HEIGHT;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw Error("Editor foto tidak tersedia.");
  drawCrop(ctx, img, crop);
  const blob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob(resolve, "image/jpeg", 0.92),
  );
  if (!blob || blob.size > MAX_PHOTO_BYTES)
    throw Error("Gagal membuat foto tersimpan.");
  return blob;
}
