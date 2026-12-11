import { Icon } from "@/components/ui/Icon";
import { WHATSAPP_NUMBER } from "@/lib/env";

function formatPhone(digits: string) {
  // 5511999999999 -> (11) 99999-9999
  const local = digits.startsWith("55") ? digits.slice(2) : digits;
  const m = local.match(/^(\d{2})(\d{4,5})(\d{4})$/);
  return m ? `(${m[1]}) ${m[2]}-${m[3]}` : digits;
}

export function Footer() {
  return (
    <footer className="mt-auto border-t border-outline-variant bg-surface-container-lowest px-gutter-lg py-gutter-lg">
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
