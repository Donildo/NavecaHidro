/**
 * Lê o "exp" do JWT SEM validar a assinatura. Serve só para decidir coisas de tela
 * (apagar um cookie vencido, duração do cookie). Quem valida o token é o backend.
 */
export function tokenExpiry(token: string): number | null {
  try {
    const payload = token.split(".")[1];
    const json = JSON.parse(
      atob(payload.replace(/-/g, "+").replace(/_/g, "/")),
    );
    return typeof json.exp === "number" ? json.exp : null;
  } catch {
    return null;
  }
}

export function isTokenExpired(
  token: string,
  nowSeconds = Date.now() / 1000,
): boolean {
  const exp = tokenExpiry(token);
  return exp == null || exp <= nowSeconds;
}
