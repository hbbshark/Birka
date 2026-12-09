"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { authError, normalizeContactPhone, validateCredentials, type AuthState } from "@/lib/auth-validation";

export async function signIn(_previous: AuthState, form: FormData): Promise<AuthState> {
  const email = String(form.get("email") ?? "").trim();
  const password = String(form.get("password") ?? "");
  const error = validateCredentials(email, password);
  if (error) return { error };
  try {
    const supabase = await createClient();
    const result = await supabase.auth.signInWithPassword({ email, password });
    if (result.error) return { error: authError(result.error.code) };
  } catch {
    return { error: "Не удалось подключиться. Проверьте интернет и попробуйте снова." };
  }
  revalidatePath("/", "layout");
  redirect("/");
}

export async function signUp(_previous: AuthState, form: FormData): Promise<AuthState> {
  const email = String(form.get("email") ?? "").trim();
  const password = String(form.get("password") ?? "");
  const name = String(form.get("name") ?? "").trim();
  const phone = normalizeContactPhone(form.get("phone"));
  const error = validateCredentials(email, password, name);
  if (error) return { error };
  if (!phone) return { error: "Введите корректный номер телефона с кодом страны." };
  try {
    const supabase = await createClient();
    const origin = (await headers()).get("origin");
    if (!origin) return { error: "Откройте страницу заново и повторите регистрацию." };
    const result = await supabase.auth.signUp({
      email, password,
      options: { data: { display_name: name, contact_phone: phone }, emailRedirectTo: `${origin}/auth/callback` },
    });
    if (result.error) return { error: authError(result.error.code) };
    if (!result.data.session) {
      return { notice: "Если регистрация доступна для этого email, придёт письмо с подтверждением. Откройте ссылку в этом же браузере, затем войдите." };
    }
  } catch {
    return { error: "Не удалось подключиться. Проверьте интернет и попробуйте снова." };
  }
  revalidatePath("/", "layout");
  redirect("/");
}

export async function signOut(): Promise<AuthState> {
  try {
    const supabase = await createClient();
    const { error } = await supabase.auth.signOut({ scope: "local" });
    if (error) return { error: "Не удалось выйти. Попробуйте ещё раз." };
  } catch {
    return { error: "Не удалось подключиться для выхода. Попробуйте ещё раз." };
  }
  revalidatePath("/", "layout");
  redirect("/login");
}
