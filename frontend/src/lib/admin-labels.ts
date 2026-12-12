/** Textos e cores dos estados mostrados no painel. */

export const PRODUCT_STATUS: Record<string, { label: string; badge: string }> =
  {
    ativo: {
      label: "Ativo",
      badge: "bg-success-container text-on-success-container",
    },
    lancamento: {
      label: "Lançamento",
      badge: "bg-secondary-container text-on-secondary-container",
    },
    inativo: {
      label: "Inativo",
      badge: "bg-surface-container-high text-on-surface-variant",
    },
    fora_linha: {
      label: "Fora de linha",
      badge: "bg-error-container text-on-error-container",
    },
  };

export const BATCH_STATUS: Record<
  string,
  { label: string; badge: string; icon: string }
> = {
  validado: {
    label: "Prévia pronta",
    badge: "bg-info-container text-on-info-container",
    icon: "fact_check",
  },
  na_fila: {
    label: "Na fila",
    badge: "bg-warning-container text-on-warning-container",
    icon: "schedule",
  },
  processando: {
    label: "Gravando…",
    badge: "bg-warning-container text-on-warning-container",
    icon: "progress_activity",
  },
  concluido: {
    label: "Concluído",
    badge: "bg-success-container text-on-success-container",
    icon: "check_circle",
  },
  falhou: {
    label: "Falhou",
    badge: "bg-error-container text-on-error-container",
    icon: "error",
  },
};

export const ROW_ACTION: Record<string, { label: string; badge: string }> = {
  inserir: {
    label: "Nova",
    badge: "bg-success-container text-on-success-container",
  },
  atualizar: {
    label: "Atualizar",
    badge: "bg-info-container text-on-info-container",
  },
  ignorar: {
    label: "Ignorada",
    badge: "bg-surface-container-high text-on-surface-variant",
  },
  erro: { label: "Erro", badge: "bg-error-container text-on-error-container" },
};

const dt = new Intl.DateTimeFormat("pt-BR", {
  dateStyle: "short",
  timeStyle: "short",
});
export function formatDateTime(iso: string): string {
  return dt.format(new Date(iso));
}

const int = new Intl.NumberFormat("pt-BR");
export function formatInt(n: number): string {
  return int.format(n);
}
