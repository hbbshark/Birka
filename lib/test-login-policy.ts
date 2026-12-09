export function testLoginAllowed(mode: string | undefined, flag: string | undefined, host: string | null) {
  if (mode !== "development" || flag !== "true" || !host) return false;
  const match = /^(localhost|(?:\d{1,3}\.){3}\d{1,3})(?::([1-9]\d{0,4}))?$/.exec(host.toLowerCase());
  if (!match || (match[2] && Number(match[2]) > 65535)) return false;
  if (match[1] === "localhost") return true;
  const parts = match[1].split(".");
  if (parts.some(part => !/^(0|[1-9]\d{0,2})$/.test(part) || Number(part) > 255)) return false;
  const [a, b, c, d] = parts.map(Number);
  return (a === 127 && b === 0 && c === 0 && d === 1)
    || a === 10 || (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168);
}

export function testAccountPrefix(alias: string) {
  const accounts: Record<string, string> = { guest_a: "BIRKA_TEST_GUEST_A", guest_b: "BIRKA_TEST_GUEST_B", staff: "BIRKA_TEST_STAFF" };
  return Object.hasOwn(accounts, alias) ? accounts[alias] : null;
}
