import createClient from "openapi-fetch";

import type { paths } from "./schema";

/**
 * Cliente para Client Components. Fala com /api/backend (mesma origem), que repassa
 * para o FastAPI e acrescenta o token do cookie httpOnly. O token nunca fica exposto
 * ao JavaScript da página.
 */
export const browserApi = createClient<paths>({ baseUrl: "/api/backend" });
