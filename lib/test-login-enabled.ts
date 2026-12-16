import "server-only";
import { headers } from "next/headers";
import { loginRequestHost, testLoginAllowed } from "./test-login-policy";

export async function testLoginEnabled() {
  const host = loginRequestHost(await headers());
  return testLoginAllowed(process.env.NODE_ENV, process.env.BIRKA_TEST_LOGIN_ENABLED, host,
    process.env.BIRKA_DEMO_LOGIN_ENABLED, process.env.BIRKA_DEMO_LOGIN_HOSTS);
}
