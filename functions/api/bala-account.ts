import { config, serverHeaders, type Env } from "./submit";
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: {
      "content-type": "application/json; charset=utf-8",
      "cache-control": "no-store",
      "x-content-type-options": "nosniff",
    },
  });
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const number = /^BMS-\d{4}-\d{6,}$/;
const strong = (p: unknown): p is string =>
  typeof p === "string" &&
  p.length >= 12 &&
  p.length <= 72 &&
  new TextEncoder().encode(p).length <= 72 &&
  /[a-z]/.test(p) &&
  /[A-Z]/.test(p) &&
  /\d/.test(p) &&
  /[^a-zA-Z0-9\s]/.test(p);
type Target = { user_id: string; email: string; operation: string };
type AuthResult = {
  access_token?: string;
  refresh_token?: string;
  user?: { id: string };
  id?: string;
};
export const onRequestPost: PagesFunction<Env> = async ({ request, env }) => {
  if (request.headers.get("origin") !== new URL(request.url).origin)
    return json({ error: "Asal permintaan tidak valid." }, 403);
  if (!request.headers.get("content-type")?.startsWith("application/json"))
    return json({ error: "Format tidak valid." }, 415);
  if (Number(request.headers.get("content-length") || 0) > 8192)
    return json({ error: "Permintaan terlalu besar." }, 413);
  const cfg = config(env, request);
  const publicKey = (
    env.VITE_SUPABASE_PUBLISHABLE_KEY ||
    env.VITE_SUPABASE_ANON_KEY ||
    ""
  ).trim();
  if (!cfg.ready || !cfg.headers || !publicKey || serverHeaders(publicKey))
    return json(
      { error: "Layanan akun belum siap. Hubungi Admin Utama." },
      503,
    );
  const root = cfg.projectUrl,
    headers = cfg.headers;
  // Domain-separated HMAC: the password is never persisted or returned.
  // Rotating the runtime server key invalidates social verifiers (reissue from admin).
  const socialVerifier = async (n: string, password: string) => {
    const key = await crypto.subtle.importKey(
      "raw",
      new TextEncoder().encode(headers.apikey),
      { name: "HMAC", hash: "SHA-256" },
      false,
      ["sign"],
    );
    const digest = await crypto.subtle.sign(
      "HMAC",
      key,
      new TextEncoder().encode("SI-BMS-SOCIAL-216|" + n + "|" + password),
    );
    return Array.from(new Uint8Array(digest), (b) =>
      b.toString(16).padStart(2, "0"),
    ).join("");
  };

  const publicHeaders: Record<string, string> = {
    "content-type": "application/json",
    apikey: publicKey,
    ...(!publicKey.startsWith("sb_publishable_")
      ? { Authorization: "Bearer " + publicKey }
      : {}),
  };
  const rpc = async <T>(
    name: string,
    args: Record<string, unknown>,
  ): Promise<T> => {
    const res = await fetch(root + "/rest/v1/rpc/" + name, {
      method: "POST",
      headers,
      body: JSON.stringify(args),
      redirect: "error",
    });
    if (!res.ok)
      throw Error("Operasi database ditolak atau migrasi belum dipasang.");
    const str = await res.text();
    return (str ? JSON.parse(str) : null) as T;
  };
  const auth = async <T>(
    path: string,
    method: string,
    h: Record<string, string>,
    body?: Record<string, unknown>,
  ): Promise<T | null> => {
    const res = await fetch(root + "/auth/v1/" + path, {
      method,
      headers: h,
      body: body ? JSON.stringify(body) : undefined,
      redirect: "error",
    });
    if (!res.ok) return null;
    const raw = await res.text();
    return (raw ? JSON.parse(raw) : {}) as T;
  };
  const passwordLogin = (email: string, password: string) =>
    auth<AuthResult>("token?grant_type=password", "POST", publicHeaders, {
      email,
      password,
    });
  const revokeSessions = async (
    email: string,
    password: string,
    userId: string,
  ) => {
    const session = await passwordLogin(email, password);
    if (!session?.access_token || session.user?.id !== userId) return false;
    return (
      (await auth("logout?scope=global", "POST", {
        ...publicHeaders,
        Authorization: "Bearer " + session.access_token,
      })) !== null
    );
  };
  try {
    const raw = await request.text();
    if (raw.length > 8192)
      return json({ error: "Permintaan terlalu besar." }, 413);
    const d = JSON.parse(raw) as Record<string, unknown>;
    if (!d || typeof d !== "object")
      return json({ error: "Permintaan tidak valid." }, 400);
    if (d.action === "login") {
      const n =
        typeof d.number === "string" ? d.number.trim().toUpperCase() : "";
      const password = typeof d.password === "string" ? d.password : "";
      const token = typeof d.token === "string" ? d.token : "";
      const fail = () =>
        json(
          {
            error:
              "Nomor anggota atau kata sandi salah, atau akun belum aktif.",
          },
          401,
        );
      if (
        !number.test(n) ||
        n.length > 40 ||
        !password ||
        password.length > 128 ||
        !token ||
        token.length > 2048
      )
        return fail();
      const ip = request.headers.get("CF-Connecting-IP") || "unknown";
      const verify = await fetch(
        "https://challenges.cloudflare.com/turnstile/v0/siteverify",
        {
          method: "POST",
          body: new URLSearchParams({
            secret: cfg.secret,
            response: token,
            remoteip: ip,
          }),
          redirect: "error",
        },
      );
      const sv = (await verify.json()) as {
        success?: boolean;
        hostname?: string;
        action?: string;
      };
      if (
        !verify.ok ||
        !sv.success ||
        sv.hostname !== cfg.hostname ||
        sv.action !== "bms_login"
      )
        return json({ error: "Verifikasi keamanan gagal. Coba lagi." }, 403);
      const hash = await crypto.subtle.digest(
        "SHA-256",
        new TextEncoder().encode(headers.apikey + "|" + ip),
      );
      const key = Array.from(new Uint8Array(hash), (x) =>
        x.toString(16).padStart(2, "0"),
      ).join("");
      if (!(await rpc<boolean>("bms_bala_login_limit_v214", { p_key: key })))
        return json(
          { error: "Terlalu banyak percobaan. Tunggu beberapa menit." },
          429,
        );
      // Shared access is checked first and never yields an Auth token, even if
      // the same member also owns an individual account.
      const social = await rpc<boolean>("bms_bala_social_login_v216", {
        p_number: n,
        p_verifier: await socialVerifier(n, password),
      });
      if (social) return json({ social: true });
      const t = await rpc<Target | null>("bms_bala_login_target_v214", {
        p_number: n,
      });
      if (!t?.email || !uuid.test(t.user_id)) return fail();
      const s = await passwordLogin(t.email, password);
      if (!s?.access_token || !s.refresh_token || s.user?.id !== t.user_id)
        return fail();
      return json({
        access_token: s.access_token,
        refresh_token: s.refresh_token,
      });
    }
    // Never trust actor/member role or Auth identifiers supplied by the client.
    const bearer = request.headers.get("authorization") || "";
    if (!bearer.startsWith("Bearer ") || bearer.length > 8192)
      return json({ error: "Sesi diperlukan." }, 401);
    const actor = await auth<{ id: string; email?: string }>("user", "GET", {
      ...publicHeaders,
      Authorization: bearer,
    });
    if (!actor?.id || !uuid.test(actor.id))
      return json({ error: "Sesi tidak valid." }, 401);
    if (d.action === "social_revoke") {
      const mid = typeof d.memberId === "string" ? d.memberId : "";
      if (!uuid.test(mid))
        return json({ error: "Pilih anggota yang sah." }, 400);
      await rpc("bms_bala_social_revoke_v216", {
        p_actor: actor.id,
        p_member: mid,
      });
      return json({ ok: true });
    }
    // 2.1.8: existing shared credentials are transitional only.
    // Handle historical clients explicitly instead of silently creating new shared access.
    if (d.action === "social_issue")
      return json({ error: "Akses sosialisasi baru tidak lagi dibuat. Gunakan akun pribadi anggota; muat ulang SI-BMS terbaru." }, 410);
    // Old admin clients also use the protected private create/reset flow.
    if (d.action === "create") d.action = "create_private";
    if (d.action === "reset") d.action = "reset_private";
    if (!strong(d.password))
      return json(
        { error: "Gunakan 12–72 byte, huruf besar, kecil, angka dan simbol." },
        400,
      );
    const password = d.password;
    if (
      [
        "create_private",
        "reset_private",
      ].includes(String(d.action))
    ) {
      const mid = typeof d.memberId === "string" ? d.memberId : "";
      if (!uuid.test(mid))
        return json({ error: "Pilih anggota yang sah." }, 400);
      const t = await rpc<{
        user_id: string | null;
        role: string | null;
        number: string;
      } | null>("bms_bala_target_v214", { p_actor: actor.id, p_member: mid });
      if (!t?.number)
        return json(
          { error: "Anggota harus aktif dan memiliki nomor KTA." },
          409,
        );
      if (d.action === "create_private" || d.action === "reset_private") {
        if (
          !(await rpc<boolean>("bms_bala_private_password_ok_v216", {
            p_actor: actor.id,
            p_member: mid,
            p_verifier: await socialVerifier(t.number, password),
          }))
        )
          return json(
            {
              error:
                "Kata sandi pribadi tidak boleh sama dengan kata sandi sosialisasi.",
            },
            400,
          );
      }
      if (d.action === "create_private") {
        if (t.user_id)
          return json(
            { error: "Anggota sudah memiliki akun; jangan membuat duplikat." },
            409,
          );
        // Random internal alias, never published; no mailbox or government domain.
        const alias = "bala." + crypto.randomUUID() + "@si-bms.example.com";
        const created = await auth<AuthResult>("admin/users", "POST", headers, {
          email: alias,
          password,
          email_confirm: true,
        });
        const uid = created?.id || created?.user?.id;
        if (!uid || !uuid.test(uid))
          return json(
            {
              error:
                "Akun Auth tidak berhasil dibuat. Periksa konfigurasi Supabase.",
            },
            502,
          );
        try {
          await rpc(
            "bms_bala_link_v216",
            {
              p_actor: actor.id,
              p_member: mid,
              p_user: uid,
            },
          );
        } catch {
          // Network uncertainty: never delete a possibly linked user.
          return json(
            {
              error:
                "Penautan belum terkonfirmasi. Muat ulang daftar; jangan buat akun ganda. Jika belum terhubung, periksa Auth Users (akun internal belum berperan).",
            },
            409,
          );
        }
        return json({ ok: true });
      }
      if (t.role !== "bala" || !t.user_id)
        return json(
          { error: "Hanya akun Bala yang dapat direset dari sini." },
          409,
        );
      const op = await rpc<Target>("bms_bala_begin_password_v214", {
        p_actor: actor.id,
        p_member: mid,
        p_self: false,
      });
      let success = false;
      try {
        const updated = await auth(
          "admin/users/" + op.user_id,
          "PUT",
          headers,
          { password },
        );
        success =
          updated !== null &&
          (await revokeSessions(op.email, password, op.user_id));
      } finally {
        await rpc(
          "bms_bala_finish_password_v216",
          {
            p_user: op.user_id,
            p_operation: op.operation,
            p_success: success,

          },
        );
      }
      return success
        ? json({ ok: true })
        : json(
            {
              error:
                "Reset belum terkonfirmasi; akses privat tetap terkunci. Coba ulang setelah memeriksa Auth.",
            },
            502,
          );
    }
    if (d.action === "change") {
      if (
        typeof d.current !== "string" ||
        !d.current ||
        d.current.length > 128 ||
        password === d.current ||
        !actor.email
      )
        return json(
          { error: "Isi kata sandi lama dan kata sandi baru yang berbeda." },
          400,
        );
      // Reauthentication validates the password AND identity before beginning.
      const old = await passwordLogin(actor.email, d.current);
      if (!old?.access_token || old.user?.id !== actor.id)
        return json({ error: "Kata sandi saat ini salah." }, 401);
      const context = await rpc<{ number: string; prior_verifier: string | null } | null>(
        "bms_bala_self_password_context_v218", { p_actor: actor.id },
      );
      if (!context?.number || !number.test(context.number))
        return json({ error: "Akun Bala tidak aktif atau nomor tidak tersedia." }, 409);
      if (context.prior_verifier && context.prior_verifier === await socialVerifier(context.number, password))
        return json({ error: "Gunakan kata sandi baru yang bukan kata sandi sosialisasi lama." }, 400);
      const op = await rpc<Target>("bms_bala_begin_password_v214", {
        p_actor: actor.id,
        p_member: null,
        p_self: true,
      });
      let success = false;
      try {
        const updated = await auth(
          "admin/users/" + op.user_id,
          "PUT",
          headers,
          { password },
        );
        success =
          updated !== null &&
          (await revokeSessions(op.email, password, op.user_id));
      } finally {
        await rpc("bms_bala_finish_password_v216", {
          p_user: op.user_id,
          p_operation: op.operation,
          p_success: success,
        });
      }
      return success
        ? json({ ok: true })
        : json(
            {
              error:
                "Perubahan belum terkonfirmasi. Hubungi Admin Utama untuk pemulihan akun.",
            },
            502,
          );
    }
    return json({ error: "Tindakan tidak valid." }, 400);
  } catch {
    // Never log or echo credentials, aliases, tokens, or upstream responses.
    return json(
      {
        error:
          "Operasi akun tidak dapat dikonfirmasi. Periksa hak akses, konfigurasi dan migrasi; muat ulang sebelum mencoba lagi.",
      },
      409,
    );
  }
};
