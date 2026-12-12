"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

import { Icon } from "@/components/ui/Icon";

import { adminButton } from "./PageHeader";

type Props = { id: number; status: string; valid: number; errors: number };

const RUNNING = new Set(["na_fila", "processando"]);

/** Confirmar a gravação e acompanhar o andamento (recarrega a página até terminar). */
export function BatchActions({ id, status, valid, errors }: Props) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!RUNNING.has(status)) return;
    const t = setInterval(() => router.refresh(), 1500);
    return () => clearInterval(t);
  }, [status, router]);

  async function commit() {
    const skip = errors ? `\n\n${errors} linha(s) com erro serão puladas.` : "";
    if (!window.confirm(`Gravar ${valid} peça(s) no catálogo?${skip}`)) return;
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`/api/backend/admin/imports/${id}/commit`, {
        method: "POST",
      });
      if (!res.ok) {
        const data = (await res.json().catch(() => null)) as {
          detail?: string;
        } | null;
        setError(
          typeof data?.detail === "string"
            ? data.detail
            : "Não foi possível gravar agora.",
        );
      }
    } catch {
      setError("Não foi possível falar com o servidor.");
    }
    setBusy(false);
    router.refresh();
  }

  if (RUNNING.has(status)) {
    return (
      <p
        role="status"
        className="flex items-center gap-gutter-xs font-label text-label-lg text-on-surface"
      >
        <Icon
          name="progress_activity"
          className="animate-spin text-[20px] text-primary"
        />
        Gravando no catálogo… esta página atualiza sozinha.
      </p>
    );
  }
  if (status !== "validado") return null;

  return (
    <div className="flex flex-col items-start gap-gutter-xs">
      <button
        type="button"
        onClick={commit}
        disabled={busy || valid === 0}
        className={adminButton.primary}
      >
        <Icon
          name={busy ? "progress_activity" : "save"}
          className={`text-[18px] ${busy ? "animate-spin" : ""}`}
        />
        {valid === 0
          ? "Nenhuma linha válida para gravar"
          : `Gravar ${valid} peça(s) no catálogo`}
      </button>
      {error && (
        <p role="alert" className="font-body text-body-sm text-error">
          {error}
        </p>
      )}
    </div>
  );
}
