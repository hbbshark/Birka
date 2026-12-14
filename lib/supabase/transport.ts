// Supabase Auth and PostgREST return small JSON responses. Include reading the
// body in the deadline: a connection can stall after returning headers.
export const supabaseFetch: typeof fetch = async (input, init) => {
  const request = input instanceof Request ? input : undefined;
  const method = (init?.method ?? request?.method ?? "GET").toUpperCase();
  const read = method === "GET" || method === "HEAD";
  const parent = init?.signal ?? request?.signal;
  const headers = new Headers(init?.headers ?? request?.headers);
  for (let attempt = 0; ; attempt++) {
    const timeout = AbortSignal.timeout(read ? 3000 : 10000);
    const signal = parent ? AbortSignal.any([parent, timeout]) : timeout;
    // Avoid reusing a stalled local development connection.
    if (process.env.NODE_ENV === "development") headers.set("connection", "close");
    try {
      const response = await fetch(input, { ...init, headers, signal, cache: "no-store" });
      if (read && !attempt && [502, 503, 504].includes(response.status)) {
        await response.body?.cancel();
        continue;
      }
      if (response.body) await response.clone().arrayBuffer();
      return response;
    } catch (error) {
      if (parent?.aborted || !read || attempt) throw error;
    }
  }
};

export const transport = {
  db: { retry: false },
  global: { fetch: supabaseFetch },
};
