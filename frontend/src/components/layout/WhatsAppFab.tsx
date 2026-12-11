"use client";

import { usePathname } from "next/navigation";

import { Icon } from "@/components/ui/Icon";
import { WHATSAPP_NUMBER } from "@/lib/env";
import { useCompare } from "@/lib/stores/compare";
import { whatsappUrl } from "@/lib/whatsapp";

/** Botão flutuante "Falar com a loja". Na ficha, a mensagem já leva o link da peça. */
export function WhatsAppFab() {
  const pathname = usePathname();
  const comparing = useCompare((s) => s.items.length > 0);
  if (!WHATSAPP_NUMBER || pathname === "/carrinho") return null;

  // A barra do comparador ocupa o rodapé (exceto na própria /comparar).
  const raised = comparing && pathname !== "/comparar";

  return (
    <a
      href={whatsappUrl(
        WHATSAPP_NUMBER,
        "Olá, Naveca! Preciso de ajuda no catálogo.",
      )}
      target="_blank"
      rel="noopener noreferrer"
      onClick={(e) => {
        if (pathname.startsWith("/produto/")) {
          e.currentTarget.href = whatsappUrl(
            WHATSAPP_NUMBER,
            `Olá, Naveca! Tenho uma dúvida sobre esta peça: ${window.location.origin}${pathname}`,
          );
        }
      }}
      className={`fixed right-gutter-md z-20 inline-flex h-12 items-center gap-gutter-xs rounded-full bg-success px-gutter-md font-label text-label-lg text-on-success shadow-lg transition-[bottom] hover:opacity-90 ${
        raised ? "bottom-28 sm:bottom-20" : "bottom-gutter-md"
      }`}
    >
      <Icon name="chat" className="text-[20px]" />
      <span className="hidden sm:inline">Falar com a loja</span>
      <span className="sr-only sm:hidden">Falar com a loja no WhatsApp</span>
    </a>
  );
}
