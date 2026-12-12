import Link from "next/link";

import { Icon } from "@/components/ui/Icon";
import { getSession, profileLabel } from "@/lib/auth";

import { AccountMenu } from "./AccountMenu";
import { accountButton, LoginLink } from "./LoginLink";
import { PriceViewToggle } from "./PriceViewToggle";
import { SessionSync } from "./SessionSync";

/** Parte do cabeçalho que depende do login. Lê cookies: fica em <Suspense>. */
export async function AccountArea() {
  const session = await getSession();
  const syncId = session
    ? `${session.user.id}:${session.priceView}`
    : "visitante";
  return (
    <>
      <SessionSync id={syncId} />
      {session?.canSeeCnpj && (
        <div className="hidden sm:block">
          <PriceViewToggle view={session.priceView} />
        </div>
      )}
      {session ? (
        <AccountMenu
          name={session.user.name}
          email={session.user.email}
          profile={profileLabel(session.user)}
          isAdmin={session.user.role === "admin"}
          priceToggle={
            session.canSeeCnpj ? (
              <PriceViewToggle view={session.priceView} />
            ) : undefined
          }
        />
      ) : (
        <LoginLink />
      )}
    </>
  );
}

/** Enquanto a sessão carrega (e no HTML estático): o mesmo "Entrar" de sempre. */
export function AccountAreaFallback() {
  return (
    <Link href="/login" className={accountButton}>
      <Icon name="person" className="text-[18px]" />
      <span className="sr-only sm:not-sr-only">Entrar</span>
    </Link>
  );
}
