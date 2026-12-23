import { useCallback, useEffect, useState } from "react";
import { demo, supabase } from "./api";
export type SubmissionReadiness = {
  ready: boolean;
  checks?: { name: string; ok: boolean; detail: string }[];
};
export function useSubmissionReadiness(admin = false, enabled = true) {
  const [result, setResult] = useState<SubmissionReadiness | null>(
    demo ? { ready: true } : null,
  );
  const [loading, setLoading] = useState(!demo && enabled);
  const [failed, setFailed] = useState(false);
  const [revision, setRevision] = useState(0);
  const refresh = useCallback(() => setRevision((v) => v + 1), []);
  useEffect(() => {
    if (!enabled || demo) return;
    const controller = new AbortController();
    let active = true;
    setLoading(true);
    setFailed(false);
    const timer = setTimeout(() => controller.abort(), 8000);
    (async () => {
      const token = admin
        ? (await supabase?.auth.getSession())?.data.session?.access_token
        : undefined;
      const response = await fetch("/api/submit", {
        method: "GET",
        cache: "no-store",
        signal: controller.signal,
        headers: token ? { Authorization: "Bearer " + token } : {},
      });
      if (!response.ok) throw Error("Tidak dapat memeriksa server.");
      const data = await response.json();
      if (typeof data.ready !== "boolean")
        throw Error("Status server tidak valid.");
      if (active) setResult(data);
    })()
      .catch(() => {
        if (active) {
          setFailed(true);
          setResult(null);
        }
      })
      .finally(() => {
        clearTimeout(timer);
        if (active) setLoading(false);
      });
    return () => {
      active = false;
      clearTimeout(timer);
      controller.abort();
    };
  }, [admin, enabled, revision]);
  return { result, loading, failed, refresh };
}
