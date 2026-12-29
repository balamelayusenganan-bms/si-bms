import { config, serverHeaders, type Env } from "./submit";
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const roles = new Set([
  "sekretaris",
  "bendahara",
  "ketua",
  "wakil",
  "editor",
  "reviewer",
  "kehormatan",
  "pembina",
  "pakar",
  "koordinator",
]);
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: {
      "content-type": "application/json; charset=utf-8",
      "cache-control": "no-store",
      "x-content-type-options": "nosniff",
    },
  });
const validPassword = (p: unknown): p is string =>
  typeof p === "string" &&
  p.length >= 12 &&
  new TextEncoder().encode(p).length <= 72 &&
  /[a-z]/.test(p) &&
  /[A-Z]/.test(p) &&
  /\d/.test(p) &&
  /[^a-zA-Z0-9\s]/.test(p);
type AuthUser = {
  id: string;
  email?: string;
  user?: { id: string; email?: string };
};
type ResetOp = { user_id: string; email: string; operation: string };
export const onRequestPost: PagesFunction<Env> = async ({ request, env }) => {
  if (request.headers.get("origin") !== new URL(request.url).origin)
    return json({ error: "Asal permintaan tidak valid." }, 403);
  if (!request.headers.get("content-type")?.startsWith("application/json"))
    return json({ error: "Format tidak valid." }, 415);
  if (Number(request.headers.get("content-length") || 0) > 8192)
    return json({ error: "Permintaan terlalu besar." }, 413);
  const cfg = config(env, request),
    key = (
      env.VITE_SUPABASE_PUBLISHABLE_KEY ||
      env.VITE_SUPABASE_ANON_KEY ||
      ""
    ).trim();
  if (!cfg.ready || !cfg.headers || !key || serverHeaders(key))
    return json(
      {
        error:
          "Layanan akun belum siap. Periksa konfigurasi server Cloudflare.",
      },
      503,
    );
  const root = cfg.projectUrl,
    server = cfg.headers;
  const bearer = request.headers.get("authorization") || "";
  if (!bearer.startsWith("Bearer ") || bearer.length > 8192)
    return json({ error: "Login diperlukan." }, 401);
  const publicH: Record<string, string> = {
    "content-type": "application/json",
    apikey: key,
    ...(!key.startsWith("sb_publishable_")
      ? { Authorization: "Bearer " + key }
      : {}),
  };
  const caller = { ...publicH, Authorization: bearer };
  const call = async <T>(
    path: string,
    method: string,
    h: Record<string, string>,
    value?: unknown,
  ): Promise<T | null> => {
    const res = await fetch(root + path, {
      method,
      headers: h,
      body: value === undefined ? undefined : JSON.stringify(value),
      redirect: "error",
    });
    if (!res.ok) return null;
    const raw = await res.text();
    return (raw ? JSON.parse(raw) : {}) as T;
  };
  const rpc = async <T>(
    name: string,
    value: Record<string, unknown>,
  ): Promise<T> => {
    const res = await fetch(root + "/rest/v1/rpc/" + name, {
      method: "POST",
      headers: server,
      body: JSON.stringify(value),
      redirect: "error",
    });
    if (!res.ok) throw Error("Operasi database ditolak.");
    const raw = await res.text();
    return (raw ? JSON.parse(raw) : null) as T;
  };
  const passwordLogin = (email: string, password: string) =>
    call<{ user?: { id: string } }>(
      "/auth/v1/token?grant_type=password",
      "POST",
      publicH,
      { email, password },
    );
  try {
    const raw = await request.text();
    if (raw.length > 8192)
      return json({ error: "Permintaan terlalu besar." }, 413);
    const d = JSON.parse(raw) as Record<string, unknown>;
    if (!d || typeof d !== "object" || Array.isArray(d))
      return json({ error: "Permintaan tidak valid." }, 400);
    const actor = await call<AuthUser>("/auth/v1/user", "GET", caller);
    if (!actor?.id || !uuid.test(actor.id))
      return json({ error: "Sesi tidak valid." }, 401);
    const effective = await call<string>(
      "/rest/v1/rpc/current_bms_role",
      "POST",
      caller,
      {},
    );
    const self = d.action === "change";
    if (self ? !effective || !roles.has(effective) : effective !== "admin")
      return json(
        {
          error:
            "Hak akses tidak sesuai atau sesi sudah dicabut. Login kembali.",
        },
        403,
      );
    const target = typeof d.userId === "string" ? d.userId : "";
    const action = String(d.action || "");
    const role = typeof d.role === "string" ? d.role : "";
    const bidang =
      role === "koordinator" && typeof d.bidang === "string" ? d.bidang : null;
    const member =
      d.memberId === null || d.memberId === undefined || d.memberId === ""
        ? null
        : typeof d.memberId === "string"
          ? d.memberId
          : "invalid";
    const name = typeof d.name === "string" ? d.name.trim() : "";
    const validAssignment = () =>
      roles.has(role) &&
      (!bidang || /^B(0[1-9]|1[0-2])$/.test(bidang)) &&
      (role !== "koordinator" || !!bidang) &&
      (!member || uuid.test(member)) &&
      name.length <= 150;
    if (["create", "adopt", "edit"].includes(action) && !validAssignment())
      return json(
        { error: "Periksa peran, bidang, nama dan relasi Bala." },
        400,
      );
    if (
      ["create", "reset", "change"].includes(action) &&
      !validPassword(d.password)
    )
      return json(
        {
          error:
            "Gunakan password unik 12–72 byte dengan huruf besar, kecil, angka dan simbol.",
        },
        400,
      );
    const args = {
      p_actor: actor.id,
      p_role: role,
      p_bidang: bidang,
      p_member: member,
      p_name: name,
    };
    if (action === "create" || action === "adopt") {
      const email =
        typeof d.email === "string" ? d.email.trim().toLowerCase() : "";
      if (
        email.length > 254 ||
        !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ||
        (email.endsWith("@si-bms.example.com") && email.startsWith("bala."))
      )
        return json(
          {
            error:
              "Email pengurus tidak valid atau merupakan alamat internal Bala.",
          },
          400,
        );
      const adopt = action === "adopt";
      let uid = await rpc<string | null>("bms_staff_preflight_v227", {
        ...args,
        p_email: email,
        p_adopt: adopt,
      });
      if (!adopt) {
        const created = await call<AuthUser>(
          "/auth/v1/admin/users",
          "POST",
          server,
          { email, password: d.password, email_confirm: true },
        );
        uid = created?.id || created?.user?.id || null;
        if (!uid || !uuid.test(uid))
          return json(
            {
              error:
                "Pembuatan akun Auth belum terkonfirmasi. Muat ulang; jika email sudah ada gunakan Tautkan akun Auth lama.",
            },
            409,
          );
      }
      if (!uid || !uuid.test(uid))
        return json({ error: "Akun Auth tidak ditemukan." }, 404);
      try {
        await rpc("bms_staff_register_v227", {
          ...args,
          p_user: uid,
          p_email: email,
          p_adopt: adopt,
        });
      } catch {
        return json(
          {
            error:
              "Penautan belum terkonfirmasi. Muat ulang daftar, jangan buat akun ganda. Bila email sudah ada tetapi belum tercatat, gunakan Tautkan akun Auth lama.",
          },
          409,
        );
      }
      return json({ ok: true, adopted: adopt });
    }
    if (["edit", "disable", "enable"].includes(action)) {
      if (!uuid.test(target))
        return json({ error: "Pilih akun pengurus." }, 400);
      await rpc("bms_staff_manage_v227", {
        ...args,
        p_user: target,
        p_action: action,
        p_role: action === "edit" ? role : null,
        p_bidang: action === "edit" ? bidang : null,
        p_member: action === "edit" ? member : null,
        p_name: action === "edit" ? name : null,
      });
      return json({ ok: true });
    }
    if (action === "reset" || self) {
      const uid = self ? actor.id : target;
      if (!uuid.test(uid)) return json({ error: "Pilih akun pengurus." }, 400);
      if (self) {
        if (
          typeof d.current !== "string" ||
          !d.current ||
          d.current.length > 128 ||
          d.current === d.password ||
          !actor.email
        )
          return json(
            { error: "Isi password lama dan baru yang berbeda." },
            400,
          );
        const old = await passwordLogin(actor.email, d.current);
        if (old?.user?.id !== actor.id)
          return json({ error: "Password saat ini tidak sesuai." }, 401);
      }
      const op = await rpc<ResetOp>("bms_staff_begin_reset_v227", {
        p_actor: actor.id,
        p_user: uid,
        p_self: self,
      });
      if (!op || op.user_id !== uid || !uuid.test(op.operation))
        return json(
          { error: "Reset tidak terkonfirmasi; hubungi Admin Utama." },
          409,
        );
      let success = false;
      try {
        // Auth returns the updated user; no password, hash or token is recorded.
        // DB gate invalidates all older sessions even if refresh token still exists.
        const updated = await call<AuthUser>(
          "/auth/v1/admin/users/" + uid,
          "PUT",
          server,
          { password: d.password, email_confirm: true },
        );
        success = (updated?.id || updated?.user?.id) === uid;
      } finally {
        await rpc("bms_staff_finish_reset_v227", {
          p_actor: actor.id,
          p_user: uid,
          p_operation: op.operation,
          p_success: success,
        });
      }
      return success
        ? json({ ok: true })
        : json(
            {
              error:
                "Reset gagal/tidak terkonfirmasi. Akses pengurus dikunci sampai reset berhasil. Hubungi Admin Utama.",
            },
            502,
          );
    }
    return json({ error: "Tindakan tidak valid." }, 400);
  } catch {
    // Never expose upstream responses, credentials, or tokens.
    return json(
      {
        error:
          "Operasi belum terkonfirmasi. Periksa data, migrasi, dan konfigurasi; muat ulang daftar sebelum mencoba kembali.",
      },
      409,
    );
  }
};
