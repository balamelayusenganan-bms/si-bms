interface Env {
  SUPABASE_URL?: string;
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
function serverHeaders(key: string): Record<string, string> | null {
  const headers: Record<string, string> = {
    "content-type": "application/json",
    apikey: key,
  };
  // New secret keys must be sent in apikey; legacy service_role JWTs
  // also require Authorization. Reject frontend keys here.
  if (key.startsWith("sb_secret_")) return headers;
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
export const onRequestPost: PagesFunction<Env> = async ({ request, env }) => {
  if (
    !env.SUPABASE_URL ||
    !env.SUPABASE_SERVER_KEY ||
    !env.TURNSTILE_SECRET_KEY ||
    !env.TURNSTILE_HOSTNAME
  )
    return json({ error: "Layanan pengajuan belum dikonfigurasi." }, 503);
  const projectUrl = env.SUPABASE_URL.replace(/\/+$/, "");
  const headers = serverHeaders(env.SUPABASE_SERVER_KEY);
  if (!/^https:\/\/[a-z0-9-]+\.supabase\.co$/.test(projectUrl) || !headers)
    return json({ error: "Konfigurasi server pengajuan tidak valid." }, 503);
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
          secret: env.TURNSTILE_SECRET_KEY,
          response: token,
          remoteip: request.headers.get("CF-Connecting-IP") || undefined,
        }),
      },
    );
    const verdict = (await captcha.json()) as {
      success: boolean;
      hostname: string;
      action: string;
    };
    if (
      !captcha.ok ||
      !verdict.success ||
      verdict.action !== "bms_submit" ||
      verdict.hostname !== env.TURNSTILE_HOSTNAME
    )
      return json(
        { error: "Verifikasi keamanan tidak berhasil. Coba lagi." },
        400,
      );
    const allowed =
      kind === "member"
        ? ["contact", "email", "domicile", "description"]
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
