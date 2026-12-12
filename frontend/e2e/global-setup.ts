import { API_URL } from "./helpers";

/** Falha cedo, com uma mensagem clara, se o backend não estiver no ar. */
export default async function globalSetup() {
  try {
    const res = await fetch(`${API_URL}/health`);
    if (!res.ok) throw new Error(`status ${res.status}`);
  } catch (e) {
    throw new Error(
      `Backend fora do ar em ${API_URL} (${(e as Error).message}).\n` +
        "Suba antes: cd ../backend && docker compose up -d && make seed",
    );
  }
}
