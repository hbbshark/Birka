// Supabase Auth and PostgREST return small JSON responses. Include reading the
// body in the deadline: a connection can stall after returning headers.
export const supabaseFetch: typeof fetch = async (input, init) => {
  const request = input instanceof Request ? input : undefined;
  const method = (init?.method ?? request?.method ?? "GET").toUpperCase();
  const read = method === "GET" || method === "HEAD";
  const parent = init?.signal ?? request?.signal;
  const headers = new Headers(init?.headers ?? request?.headers);
  for (let attempt = 0; ; attempt++) {
    const local = process.env.NODE_ENV === "development";
    const timeout = AbortSignal.timeout(read ? (local && attempt ? 6500 : 3000) : 10000);
    const signal = parent ? AbortSignal.any([parent, timeout]) : timeout;
    try {
      const options = { ...init, headers, signal, cache: "no-store" as const };
      const response = local && !request
        ? await (await import("./local-fetch")).localFetch(String(input), options)
        : await fetch(input, options);
      if (read && !attempt && [502, 503, 504].includes(response.status)) {
        await response.body?.cancel();
        continue;
      }
      if (response.body) await response.clone().arrayBuffer();
      return response;
    } catch (error) {
      if (process.env.NODE_ENV === "development" && !parent?.aborted) {
        const cause = error instanceof Error ? error.cause : null;
        const code = cause && typeof cause === "object" && "code" in cause ? String(cause.code) : "";
        console.warn("[Birka] Supabase", method, timeout.aborted ? "timeout" :
          /^(UND_ERR_[A-Z_]+|ECONNRESET|ETIMEDOUT|ENOTFOUND|EAI_AGAIN)$/.test(code) ? code : "network");
      }
      if (parent?.aborted || !read || attempt) throw error;
    }
  }
};

export const transport = {
  db: { retry: false },
  global: { fetch: supabaseFetch },
};
