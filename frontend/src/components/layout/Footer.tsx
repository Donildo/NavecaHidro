import { Icon } from "@/components/ui/Icon";
import { WHATSAPP_NUMBER } from "@/lib/env";
import { formatPhone } from "@/lib/phone";

export function Footer() {
  return (
    <footer className="mt-auto border-t border-outline-variant bg-surface-container-lowest px-gutter-lg pb-20 pt-gutter-lg">
      <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-gutter-md font-body text-body-sm text-on-surface-variant">
        <p>Naveca Elétrica e Hidráulica · Catálogo online</p>
        {WHATSAPP_NUMBER && (
          <a
            href={`https://wa.me/${WHATSAPP_NUMBER}`}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-gutter-xs font-label text-label-md text-primary hover:underline"
          >
            <Icon name="chat" className="text-[16px]" />
            Atendimento WhatsApp: {formatPhone(WHATSAPP_NUMBER)}
          </a>
        )}
      </div>
    </footer>
  );
}
