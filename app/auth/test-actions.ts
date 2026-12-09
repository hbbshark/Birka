"use server";

import { headers } from "next/headers";
import { signIn } from "./actions";
import { loginRequestHost, testAccountPrefix, testLoginAllowed } from "@/lib/test-login-policy";
import type { AuthState } from "@/lib/auth-validation";

export async function testSignIn(_previous: AuthState, form: FormData): Promise<AuthState> {
  const host = loginRequestHost(await headers());
  if (!testLoginAllowed(process.env.NODE_ENV, process.env.BIRKA_TEST_LOGIN_ENABLED, host, process.env.BIRKA_DEMO_LOGIN_ENABLED, process.env.BIRKA_DEMO_LOGIN_HOSTS)) {
    return { error: "Быстрый вход сейчас недоступен. Войдите по email." };
  }
  const prefix = testAccountPrefix(String(form.get("account") ?? ""));
  if (!prefix) return { error: "Выберите тестовый аккаунт из списка." };
  const email = process.env[`${prefix}_EMAIL`];
  const password = process.env[`${prefix}_PASSWORD`];
  if (!email || !password) return { error: "Этот тестовый аккаунт пока не настроен. Выберите другой или войдите по email." };
  const credentials = new FormData();
  credentials.set("email", email);
  credentials.set("password", password);
  return signIn({}, credentials);
}
