"use server";

import { headers } from "next/headers";
import { signIn } from "./actions";
import { testAccountPrefix, testLoginAllowed } from "@/lib/test-login-policy";
import type { AuthState } from "@/lib/auth-validation";

export async function testSignIn(_previous: AuthState, form: FormData): Promise<AuthState> {
  const host = (await headers()).get("host");
  if (!testLoginAllowed(process.env.NODE_ENV, process.env.BIRKA_TEST_LOGIN_ENABLED, host)) {
    return { error: "Быстрый вход доступен только в локальном режиме разработки." };
  }
  const prefix = testAccountPrefix(String(form.get("account") ?? ""));
  if (!prefix) return { error: "Выберите тестовый аккаунт из списка." };
  const email = process.env[`${prefix}_EMAIL`];
  const password = process.env[`${prefix}_PASSWORD`];
  if (!email || !password) return { error: "Этот аккаунт ещё не настроен в локальных параметрах сервера." };
  const credentials = new FormData();
  credentials.set("email", email);
  credentials.set("password", password);
  return signIn({}, credentials);
}
