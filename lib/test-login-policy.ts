export function testLoginAllowed(mode: string | undefined, flag: string | undefined, host: string | null) {
  return mode === "development" && flag === "true" && !!host && /^(localhost|127\.0\.0\.1)(:\d+)?$/.test(host);
}

export function testAccountPrefix(alias: string) {
  const accounts: Record<string, string> = { guest_a: "BIRKA_TEST_GUEST_A", guest_b: "BIRKA_TEST_GUEST_B", staff: "BIRKA_TEST_STAFF" };
  return Object.hasOwn(accounts, alias) ? accounts[alias] : null;
}
