export interface ApiResult<T> {
  ok: boolean;
  status: number;
  data?: T;
  error?: string;
}

export async function postJsonWithRetry<T>(
  url: string,
  body: unknown,
  options?: { retries?: number; timeoutMs?: number; signal?: AbortSignal }
): Promise<ApiResult<T>> {
  const retries = options?.retries ?? 1;
  const timeoutMs = options?.timeoutMs ?? 40000;

  let lastError = 'تعذّر الاتصال بالخادم. تأكد من الاتصال وحاول مرة أخرى.';

  for (let attempt = 0; attempt <= retries; attempt++) {
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), timeoutMs);

    const onExternalAbort = () => controller.abort();
    if (options?.signal) {
      if (options.signal.aborted) {
        window.clearTimeout(timer);
        return { ok: false, status: 0, error: 'تم إلغاء الطلب.' };
      }
      options.signal.addEventListener('abort', onExternalAbort, { once: true });
    }

    try {
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
        signal: controller.signal,
      });

      const rawText = await res.text();
      let parsed: Record<string, unknown> | null = null;
      if (rawText) {
        try {
          parsed = JSON.parse(rawText) as Record<string, unknown>;
        } catch {
          parsed = null;
        }
      }

      if (res.ok && parsed !== null) {
        return { ok: true, status: res.status, data: parsed as T };
      }

      // Transient proxy/startup non-JSON 502/503/504 -> retry automatically once
      if ((res.status >= 502 || parsed === null) && attempt < retries) {
        await new Promise((r) => window.setTimeout(r, 1100));
        continue;
      }

      const serverMsg =
        parsed && typeof parsed.error === 'string'
          ? parsed.error
          : `تعذّر إتمام الطلب (رمز ${res.status}). حاول مرة أخرى بعد لحظات.`;

      return { ok: false, status: res.status, error: serverMsg };
    } catch (err) {
      if (options?.signal?.aborted) {
        return { ok: false, status: 0, error: 'تم إلغاء الطلب.' };
      }
      lastError =
        (err as Error).name === 'AbortError'
          ? 'استغرق الرد وقتًا أطول من المعتاد. حاول مرة أخرى.'
          : 'تعذّر الاتصال بالخادم حاليًا. حاول مرة أخرى بعد لحظات.';
      if (attempt < retries) {
        await new Promise((r) => window.setTimeout(r, 1100));
        continue;
      }
    } finally {
      window.clearTimeout(timer);
      options?.signal?.removeEventListener('abort', onExternalAbort);
    }
  }

  return { ok: false, status: 0, error: lastError };
}
