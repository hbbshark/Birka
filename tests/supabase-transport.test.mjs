import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";
import ts from "typescript";

const source = readFileSync(new URL("../lib/supabase/transport.ts", import.meta.url), "utf8");
const code = ts.transpileModule(source, { compilerOptions: {
  module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022,
} }).outputText;

function client(fetch) {
  const exports = {};
  vm.runInNewContext(code, { exports, fetch, Request, Headers, AbortSignal, process: { env: {} } });
  return exports.supabaseFetch;
}

test("retry interrupted read once, including a stalled body", async () => {
  let count = 0;
  const send = client(async (_, options) => {
    assert.equal(options.cache, "no-store");
    assert.ok(options.signal);
    if (++count === 1) return new Response(new ReadableStream({
      start(controller) { controller.error(new Error("reset")); },
    }));
    return Response.json({ ok: true });
  });
  assert.deepEqual(await (await send("https://example.invalid")).json(), { ok: true });
  assert.equal(count, 2);
});

test("no replay of writes, revoked access, or cancelled requests", async () => {
  let count = 0;
  const send = client(async (_, options) => {
    count++;
    options.signal.throwIfAborted();
    if (options.method === "POST") throw new Error("interrupted");
    return new Response(null, { status: 403 });
  });
  await assert.rejects(send("https://example.invalid", { method: "POST" }), /interrupted/);
  assert.equal((await send("https://example.invalid")).status, 403);
  await assert.rejects(send("https://example.invalid", { signal: AbortSignal.abort() }));
  assert.equal(count, 3);
});
