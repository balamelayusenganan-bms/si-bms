export interface Env {
  SUPABASE_URL?: string;
  VITE_SUPABASE_URL?: string;
  VITE_SUPABASE_PUBLISHABLE_KEY?: string;
  VITE_SUPABASE_ANON_KEY?: string;
  SUPABASE_SECRET_KEY?: string;
  SUPABASE_SERVICE_ROLE_KEY?: string;
  SUPABASE_SERVER_KEY?: string;
  TURNSTILE_SECRET_KEY?: string;
  TURNSTILE_HOSTNAME?: string;
}
const json = (body: unknown, status: number) =>
  new Response(JSON.stringify(body), {
    status,
    headers: {
      "content-type": "application/json; charset=utf-8",
      "cache-control": "no-store",
    },
  });
// Compatible with Cloudflare Pages and Wrangler without an SDK dependency.
export function serverHeaders(key: string): Record<string, string> | null {
  const headers: Record<string, string> = {
    "content-type": "application/json",
    apikey: key,
  };
  // New secret keys must be sent in apikey; legacy service_role JWTs
  // also require Authorization. Reject frontend keys here.
  if (key.startsWith("sb_secret_") && key.length > "sb_secret_".length)
    return headers;
  try {
    const parts = key.split(".");
    if (parts.length !== 3) return null;
    const payload = parts[1].replace(/-/g, "+").replace(/_/g, "/");
    const padded = payload.padEnd(Math.ceil(payload.length / 4) * 4, "=");
    if (JSON.parse(atob(padded)).role !== "service_role") return null;
    headers.Authorization = "Bearer " + key;
    return headers;
  } catch {
    return null;
  }
}
// Runtime only. Reuse the public project URL when the duplicate runtime URL
// was not configured. Never substitute a public API key for a server secret.
const defaultHostname = "si-bms.pages.dev";
export const config = (env: Env, request: Request) => {
  const clean = (s?: string) => (typeof s === "string" ? s.trim() : "");
  const url = clean(env.SUPABASE_URL).replace(/\/+$/, "");
  const publicUrl = clean(env.VITE_SUPABASE_URL).replace(/\/+$/, "");
  const projectUrl = url || publicUrl;
  const serverKey =
    clean(env.SUPABASE_SERVER_KEY) ||
    clean(env.SUPABASE_SECRET_KEY) ||
    clean(env.SUPABASE_SERVICE_ROLE_KEY);
  const secret = clean(env.TURNSTILE_SECRET_KEY);
  const hostname =
    clean(env.TURNSTILE_HOSTNAME).toLowerCase() || defaultHostname;
  const headers = serverHeaders(serverKey);
  const validUrl = /^https:\/\/[a-z0-9-]+\.supabase\.co$/.test(projectUrl);
  const checks = [
    {
      name: "SUPABASE_URL",
      ok: validUrl && (!url || !publicUrl || url === publicUrl),
      detail: !projectUrl
        ? "Belum tersedia; isi URL proyek Supabase."
        : !validUrl
          ? "Format URL tidak valid."
          : url && publicUrl && url !== publicUrl
            ? "Tidak sama dengan VITE_SUPABASE_URL."
            : url
              ? "Terdeteksi."
              : "Menggunakan VITE_SUPABASE_URL.",
    },
    {
      name: "SUPABASE_SERVER_KEY",
      ok: Boolean(headers),
      detail: !serverKey
        ? "Belum tersedia; tambahkan sebagai Secret."
        : !headers
          ? "Bukan secret key atau service_role yang valid."
          : "Format kunci server terdeteksi.",
    },
    {
      name: "TURNSTILE_SECRET_KEY",
      ok: Boolean(secret),
      detail: secret
        ? "Terdeteksi."
        : "Belum tersedia; tambahkan Secret Turnstile.",
    },
    {
      name: "TURNSTILE_HOSTNAME",
      ok: hostname === new URL(request.url).hostname,
      detail:
        hostname !== new URL(request.url).hostname
          ? "Tidak sesuai domain deployment ini."
          : clean(env.TURNSTILE_HOSTNAME)
            ? "Sesuai domain."
            : "Menggunakan domain resmi SI-BMS.",
    },
  ];
  return {
    projectUrl,
    headers,
    secret,
    hostname,
    checks,
    ready: checks.every((c) => c.ok),
    validUrl,
    publicUrl,
  };
};
// Public preflight discloses only readiness. Admin details require the real
// Supabase authenticated user's role, checked with the public key under RLS.
export const onRequestGet: PagesFunction<Env> = async ({ request, env }) => {
  const cfg = config(env, request);
  const result = { ready: cfg.ready };
  const bearer = request.headers.get("authorization");
  const publicKey = (
    env.VITE_SUPABASE_PUBLISHABLE_KEY ||
    env.VITE_SUPABASE_ANON_KEY ||
    ""
  ).trim();
  const authUrl = cfg.publicUrl || cfg.projectUrl;
  if (
    bearer?.startsWith("Bearer ") &&
    bearer.length < 8192 &&
    /^https:\/\/[a-z0-9-]+\.supabase\.co$/.test(authUrl) &&
    publicKey &&
    !serverHeaders(publicKey)
  ) {
    try {
      const role = await fetch(authUrl + "/rest/v1/rpc/current_bms_role", {
        method: "POST",
        headers: {
          apikey: publicKey,
          Authorization: bearer,
          "content-type": "application/json",
        },
        body: "{}",
        redirect: "error",
      });
      if (role.ok && (await role.json()) === "admin")
        return json({ ...result, checks: cfg.checks }, 200);
    } catch {
      /* Never reveal configuration details on failed authorization. */
    }
  }
  return json(result, 200);
};
export const onRequestPost: PagesFunction<Env> = async ({ request, env }) => {
  const { ready, projectUrl, headers, secret, hostname } = config(env, request);
  if (!ready || !headers)
    return json(
      {
        error:
          "Layanan pengajuan belum siap. Hubungi pengurus; data Anda belum dikirim.",
        code: "CONFIG_NOT_READY",
      },
      503,
    );
  if (request.headers.get("origin") !== new URL(request.url).origin)
    return json({ error: "Asal permintaan tidak valid." }, 403);
  if (!request.headers.get("content-type")?.startsWith("application/json"))
    return json({ error: "Format permintaan tidak valid." }, 415);
  if (Number(request.headers.get("content-length") || 0) > 20000)
    return json({ error: "Data terlalu besar." }, 413);
  try {
    const text = await request.text();
    if (text.length > 20000) return json({ error: "Data terlalu besar." }, 413);
    const { kind, title, data, token } = JSON.parse(text);
    if (
      !["member", "aspiration"].includes(kind) ||
      typeof title !== "string" ||
      title.trim().length === 0 ||
      title.length > 160 ||
      !data ||
      typeof data !== "object" ||
      Array.isArray(data) ||
      data.consent !== "Ya" ||
      typeof token !== "string" ||
      token.length < 1 ||
      token.length > 2048
    )
      return json({ error: "Isian tidak valid." }, 400);
    const captcha = await fetch(
      "https://challenges.cloudflare.com/turnstile/v0/siteverify",
      {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          secret,
          response: token,
          remoteip: request.headers.get("CF-Connecting-IP") || undefined,
        }),
      },
    );
    const verdict = (await captcha.json()) as {
      success: boolean;
      hostname: string;
      action: string;
      "error-codes"?: string[];
    };
    if (
      Array.isArray(verdict["error-codes"]) &&
      verdict["error-codes"].includes("invalid-input-secret")
    )
      return json(
        {
          error:
            "Konfigurasi verifikasi keamanan server tidak sesuai. Hubungi pengurus.",
          code: "CAPTCHA_CONFIG",
        },
        503,
      );
    if (
      !captcha.ok ||
      !verdict.success ||
      verdict.action !== "bms_submit" ||
      verdict.hostname !== hostname
    )
      return json(
        { error: "Verifikasi keamanan tidak berhasil. Coba lagi." },
        400,
      );
    const allowed =
      kind === "member"
        ? [
            "contact",
            "email",
            "domicile",
            "description",
            "eligibleWni",
            "eligibleAge",
            "conduct",
            "adartConsent",
            "memberType",
          ]
        : ["sender", "contact", "description"];
    const clean: Record<string, string> = { consent: "Ya" };
    for (const k of allowed) {
      if (typeof data[k] === "string")
        clean[k] = data[k].slice(0, k === "description" ? 4000 : 200);
    }
    // RPC is still protected by service_role grants and all validations
    // in schema.sql; no key is exposed to the browser.
    const service = kind === "aspiration";
    const rpc = await fetch(
      projectUrl +
        "/rest/v1/rpc/" +
        (service ? "submit_service_v130" : "submit_public"),
      {
        method: "POST",
        headers,
        redirect: "error",
        body: JSON.stringify({
          ...(service ? {} : { p_kind: kind }),
          p_title: title.trim(),
          p_data: clean,
        }),
      },
    );
    if (!rpc.ok) {
      if ([401, 403, 404].includes(rpc.status))
        return json(
          {
            error:
              "Server pengajuan belum dapat mengakses layanan penyimpanan. Hubungi pengurus.",
            code: "DATABASE_UNAVAILABLE",
          },
          503,
        );
      return json(
        {
          error:
            "Pengajuan tidak dapat diterima. Periksa isian, status formulir, atau coba beberapa saat lagi.",
        },
        400,
      );
    }
    if (service) {
      const receipt = (await rpc.json().catch(() => null)) as {
        number?: string;
        code?: string;
      };
      if (
        typeof receipt?.number !== "string" ||
        typeof receipt?.code !== "string"
      ) {
        return json(
          {
            error:
              "Pengajuan mungkin telah diterima, tetapi nomor tidak dapat ditampilkan. Hubungi pengurus; jangan mengirim ulang.",
          },
          502,
        );
      }
      return json({ ok: true, receipt }, 200);
    }
    return json({ ok: true }, 200);
  } catch {
    return json({ error: "Pengajuan gagal diproses." }, 400);
  }
};
