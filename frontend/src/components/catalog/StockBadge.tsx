import type { StockOut } from "@/lib/api/types";

const VARIANTS = {
  disponivel: {
    label: "Disponível",
    badge: "bg-success-container text-on-success-container",
    dot: "bg-success",
  },
  baixo: {
    label: "Baixo estoque",
    badge: "bg-warning-container text-on-warning-container",
    dot: "bg-warning",
  },
  encomenda: {
    label: "Sob encomenda",
    badge: "bg-info-container text-on-info-container",
    dot: "bg-info",
  },
  indisponivel: {
    label: "Indisponível",
    badge: "bg-surface-container-high text-on-surface-variant",
    dot: "bg-outline",
  },
} as const;

export function StockBadge({ stock }: { stock: StockOut | null | undefined }) {
  const status = (stock?.status ?? "indisponivel") as keyof typeof VARIANTS;
  const v = VARIANTS[status] ?? VARIANTS.indisponivel;
  return (
    <span
      className={`inline-flex shrink-0 items-center gap-gutter-xs rounded-full px-gutter-sm py-0.5 font-label text-label-sm ${v.badge}`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${v.dot}`} aria-hidden="true" />
      {v.label}
    </span>
  );
}
