import { Agent, fetch as directFetch } from "undici";

// Keep dev-server traffic separate from Next's shared connection pool.
const agent = new Agent({ pipelining: 0, maxCachedSessions: 0, allowH2: false });

export async function localFetch(url: string, options: RequestInit) {
  const response = await directFetch(url, {
    ...options,
    headers: Array.from(new Headers(options.headers).entries()),
    dispatcher: agent,
  } as Parameters<typeof directFetch>[1]);
  return new Response(response.body as ReadableStream | null, {
    status: response.status, statusText: response.statusText,
    headers: Array.from(response.headers.entries()),
  });
}
