/** Endereço do backend FastAPI visto pelo servidor Next (nunca vai para o navegador). */
export const API_URL = (process.env.API_URL ?? "http://localhost:8000").replace(
  /\/$/,
  "",
);

/** Número da loja no formato internacional, só dígitos (ex.: 5511999999999). */
export const WHATSAPP_NUMBER = process.env.NEXT_PUBLIC_WHATSAPP_NUMBER ?? "";

/** Cookie httpOnly que guarda o JWT do usuário logado. */
export const TOKEN_COOKIE = "naveca_token";

/** Cookie com a escolha "ver preço público" de quem tem direito ao preço CNPJ. */
export const PRICE_VIEW_COOKIE = "naveca_price_view";

/**
 * Cookies só por HTTPS. Padrão: ligado em produção. Para testar o build de produção
 * por http numa rede local (ex.: http://192.168.0.10:3000), use COOKIE_SECURE=false.
 */
export const COOKIE_SECURE =
  process.env.COOKIE_SECURE != null
    ? process.env.COOKIE_SECURE === "true"
    : process.env.NODE_ENV === "production";
