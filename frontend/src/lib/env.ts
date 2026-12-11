/** Endereço do backend FastAPI visto pelo servidor Next (nunca vai para o navegador). */
export const API_URL = (process.env.API_URL ?? "http://localhost:8000").replace(/\/$/, "");

/** Número da loja no formato internacional, só dígitos (ex.: 5511999999999). */
export const WHATSAPP_NUMBER = process.env.NEXT_PUBLIC_WHATSAPP_NUMBER ?? "";

/** Cookie httpOnly que guarda o JWT do usuário logado. */
export const TOKEN_COOKIE = "naveca_token";
