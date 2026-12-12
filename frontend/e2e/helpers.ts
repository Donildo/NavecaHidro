import type { Page } from "@playwright/test";

export const BASE_URL = process.env.E2E_BASE_URL ?? "http://localhost:3000";
export const API_URL = (process.env.API_URL ?? "http://localhost:8000").replace(/\/$/, "");

/** Usuários criados pelo `make seed` do backend (só desenvolvimento). */
export const USERS = {
  admin: { email: "admin@naveca.local", password: "admin123", name: "Rafael Mendes" },
  vendedor: { email: "vendedor@naveca.local", password: "vendedor123", name: "Carlos Silva" },
  revenda: { email: "revenda@naveca.local", password: "revenda123", name: "Instaladora Souza & Filhos" },
  cliente: { email: "cliente@naveca.local", password: "cliente123", name: "Cliente Público" },
} as const;

export type Role = keyof typeof USERS;

/** Produtos dos dados de exemplo usados nos testes. */
export const PRODUCTS = {
  cabo: { slug: "cabo-flexivel-2-5-mm2-azul-750v", sku: "ELE-CAB-25-AZ", name: "Cabo Flexível 2,5 mm² Azul 750V" },
  disjuntor: { slug: "disjuntor-bipolar-20a-curva-c", sku: "ELE-DISJ-2P20", name: "Disjuntor Bipolar 20A Curva C" },
  joelho: { slug: "joelho-90-soldavel-25mm", sku: "HID-JOE-25", name: "Joelho 90 Soldável 25mm" },
} as const;

async function apiToken(role: Role): Promise<string> {
  const { email, password } = USERS[role];
  const res = await fetch(`${API_URL}/auth/login`, {
    method: "POST",
    body: new URLSearchParams({ username: email, password }),
  });
  if (!res.ok) throw new Error(`login de ${email} falhou: ${res.status}`);
  return (await res.json()).access_token;
}

/**
 * Entra sem passar pela tela de login (mais rápido; a tela tem teste próprio).
 * Grava o mesmo cookie httpOnly que a Server Action grava.
 */
export async function loginAs(page: Page, role: Role) {
  const url = new URL(BASE_URL);
  await page.context().addCookies([
    {
      name: "naveca_token",
      value: await apiToken(role),
      domain: url.hostname,
      path: "/",
      httpOnly: true,
      sameSite: "Lax",
    },
  ]);
}

/** Textos com valores em reais usam espaço não separável; isto normaliza para comparar. */
export const plain = (s: string | null) => (s ?? "").replace(/\s+/g, " ").trim();
