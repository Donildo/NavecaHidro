"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";

import {
  API_URL,
  COOKIE_SECURE,
  PRICE_VIEW_COOKIE,
  TOKEN_COOKIE,
} from "@/lib/env";
import { tokenExpiry } from "@/lib/jwt";

export type LoginState = { error?: string; email?: string };

/** Só caminhos internos ("/admin", "/carrinho"), nunca outro site. */
function safeNext(value: FormDataEntryValue | null): string {
  const next = typeof value === "string" ? value : "";
  return next.startsWith("/") &&
    !next.startsWith("//") &&
    !next.startsWith("/\\")
    ? next
    : "/";
}

export async function login(
  _prev: LoginState,
  formData: FormData,
): Promise<LoginState> {
  const email = String(formData.get("email") ?? "").trim();
  const password = String(formData.get("password") ?? "");
  const next = safeNext(formData.get("next"));
  if (!email || !password)
    return { error: "Informe o e-mail e a senha.", email };

  let res: Response;
  try {
    res = await fetch(`${API_URL}/auth/login`, {
      method: "POST",
      body: new URLSearchParams({ username: email, password }),
      cache: "no-store",
    });
  } catch {
    return {
      error: "Não foi possível falar com o servidor agora. Tente em instantes.",
      email,
    };
  }
  if (res.status === 401)
    return { error: "E-mail ou senha incorretos.", email };
  if (res.status === 429) {
    const body = (await res.json().catch(() => null)) as {
      detail?: string;
    } | null;
    return {
      error: body?.detail ?? "Muitas tentativas. Aguarde alguns minutos.",
      email,
    };
  }
  if (!res.ok)
    return {
      error: "Não foi possível entrar agora. Tente em instantes.",
      email,
    };

  const { access_token: token } = (await res.json()) as {
    access_token: string;
  };
  const exp = tokenExpiry(token);
  const jar = await cookies();
  jar.set(TOKEN_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: COOKIE_SECURE,
    path: "/",
    maxAge: exp ? Math.max(0, Math.floor(exp - Date.now() / 1000)) : undefined,
  });
  jar.delete(PRICE_VIEW_COOKIE); // cada login começa no preço do próprio perfil
  redirect(next);
}

export async function logout(): Promise<void> {
  const jar = await cookies();
  jar.delete(TOKEN_COOKIE);
  jar.delete(PRICE_VIEW_COOKIE);
  redirect("/");
}

/** Seletor "Preço público / Revenda CNPJ". O backend decide o que cada perfil pode ver. */
export async function setPriceView(view: "publico" | "cnpj"): Promise<void> {
  const jar = await cookies();
  if (view === "publico") {
    jar.set(PRICE_VIEW_COOKIE, "publico", {
      httpOnly: true,
      sameSite: "lax",
      secure: COOKIE_SECURE,
      path: "/",
      maxAge: 60 * 60 * 24 * 30,
    });
  } else {
    jar.delete(PRICE_VIEW_COOKIE);
  }
}
