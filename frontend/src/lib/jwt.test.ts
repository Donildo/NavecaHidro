import { describe, expect, it } from "vitest";
import { isTokenExpired, tokenExpiry } from "./jwt";

const b64url = (o: object) =>
  Buffer.from(JSON.stringify(o)).toString("base64").replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const jwt = (payload: object) => `${b64url({ alg: "HS256" })}.${b64url(payload)}.assinatura`;

describe("jwt", () => {
  it("lê o vencimento", () => {
    expect(tokenExpiry(jwt({ sub: "1", exp: 2000 }))).toBe(2000);
  });

  it("vencido ou não", () => {
    const t = jwt({ exp: 2000 });
    expect(isTokenExpired(t, 1999)).toBe(false);
    expect(isTokenExpired(t, 2000)).toBe(true);
  });

  it("token estragado ou sem exp conta como vencido", () => {
    expect(tokenExpiry("lixo")).toBeNull();
    expect(isTokenExpired("a.b.c")).toBe(true);
    expect(isTokenExpired(jwt({ sub: "1" }))).toBe(true);
  });
});
