import type { ReactNode } from "react";

/**
 * Caixa que rola para o lado (tabelas largas no celular).
 * Recebe foco pelo teclado para dar para rolar com as setas, e tem nome para o leitor de tela.
 * O `relative` prende dentro dela os textos `sr-only` (position: absolute) da tabela,
 * que senão alargam a página inteira.
 */
export function ScrollArea({
  label,
  className = "",
  children,
}: {
  label: string;
  className?: string;
  children: ReactNode;
}) {
  return (
    <div
      role="region"
      aria-label={label}
      tabIndex={0}
      className={`relative overflow-x-auto rounded-lg border border-outline-variant focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary ${className}`}
    >
      {children}
    </div>
  );
}
