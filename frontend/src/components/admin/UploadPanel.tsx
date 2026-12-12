"use client";

import { useRouter } from "next/navigation";
import { useId, useRef, useState } from "react";

import { Icon } from "@/components/ui/Icon";

import { adminButton } from "./PageHeader";

const ACCEPT = ".csv,.xlsx,.xls,.ods";
const MAX_MB = 20;

const field =
  "h-10 w-full rounded border border-outline-variant bg-surface-container-lowest px-gutter-sm font-body text-body-md text-on-surface focus:border-primary focus:outline-none";

/** Envia a planilha e abre a prévia. Nada é gravado no catálogo até confirmar. */
export function UploadPanel({ profiles }: { profiles: string[] }) {
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [profile, setProfile] = useState("padrao");
  const [sheet, setSheet] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [duplicate, setDuplicate] = useState(false);
  const [dragging, setDragging] = useState(false);
  const id = useId();

  function pick(f: File | undefined | null) {
    setError(null);
    setDuplicate(false);
    if (!f) return;
    const ext = f.name.slice(f.name.lastIndexOf(".")).toLowerCase();
    if (!ACCEPT.split(",").includes(ext)) {
      setError("Envie um arquivo CSV, XLSX, XLS ou ODS.");
      return;
    }
    if (f.size > MAX_MB * 1024 * 1024) {
      setError(`O arquivo passa de ${MAX_MB} MB.`);
      return;
    }
    setFile(f);
  }

  async function send(force: boolean) {
    if (!file) return;
    setBusy(true);
    setError(null);
    const body = new FormData();
    body.set("file", file);
    body.set("profile", profile);
    if (sheet.trim()) body.set("sheet", sheet.trim());
    if (force) body.set("force", "true");
    try {
      const res = await fetch("/api/backend/admin/imports", {
        method: "POST",
        body,
      });
      const data = (await res.json().catch(() => null)) as {
        id?: number;
        detail?: unknown;
      } | null;
      if (res.ok && data?.id) {
        router.push(`/admin/importacao/${data.id}`);
        return;
      }
      if (res.status === 409) setDuplicate(true);
      const detail = typeof data?.detail === "string" ? data.detail : null;
      setError(
        detail ??
          "Não foi possível ler a planilha. Confira o arquivo e tente de novo.",
      );
    } catch {
      setError(
        "Não foi possível enviar agora. Verifique a conexão e tente de novo.",
      );
    }
    setBusy(false);
  }

  return (
    <section
      aria-labelledby={`${id}-title`}
      className="flex flex-col gap-gutter-md rounded-lg border border-outline-variant bg-surface-container-lowest p-gutter-lg"
    >
      <div className="flex flex-col gap-1">
        <h2
          id={`${id}-title`}
          className="font-headline text-title-lg text-on-surface"
        >
          Enviar planilha
        </h2>
        <p className="font-body text-body-sm text-on-surface-variant">
          Serve para cadastrar peças novas e para atualizar preço, estoque ou
          qualquer outra coluna. Só as colunas que existirem na planilha são
          alteradas. Antes de gravar, você confere a prévia.
        </p>
      </div>

      <label
        htmlFor={`${id}-file`}
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragging(false);
          pick(e.dataTransfer.files[0]);
        }}
        className={`flex cursor-pointer flex-col items-center gap-gutter-xs rounded-lg border-2 border-dashed p-gutter-lg text-center transition-colors ${
          dragging
            ? "border-primary bg-primary-container/30"
            : "border-outline-variant hover:bg-surface-container-low"
        }`}
      >
        <Icon
          name={file ? "description" : "upload_file"}
          className="text-[36px] text-primary"
        />
        {file ? (
          <>
            <span className="font-label text-label-lg text-on-surface">
              {file.name}
            </span>
            <span className="font-body text-body-sm text-on-surface-variant">
              {(file.size / 1024).toFixed(0)} KB · clique para trocar
            </span>
          </>
        ) : (
          <>
            <span className="font-label text-label-lg text-on-surface">
              Arraste o arquivo aqui ou clique para escolher
            </span>
            <span className="font-body text-body-sm text-on-surface-variant">
              CSV, XLSX, XLS ou ODS · até {MAX_MB} MB
            </span>
          </>
        )}
        <input
          ref={inputRef}
          id={`${id}-file`}
          type="file"
          accept={ACCEPT}
          className="sr-only"
          onChange={(e) => pick(e.target.files?.[0])}
        />
      </label>

      <div className="grid grid-cols-1 gap-gutter-sm sm:grid-cols-2">
        <label className="flex flex-col gap-1">
          <span className="font-label text-label-md text-on-surface">
            Perfil de colunas
          </span>
          <select
            value={profile}
            onChange={(e) => setProfile(e.target.value)}
            className={field}
          >
            {["padrao", ...profiles.filter((p) => p !== "padrao")].map((p) => (
              <option key={p} value={p}>
                {p === "padrao" ? "Padrão (reconhece as colunas pelo nome)" : p}
              </option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1">
          <span className="font-label text-label-md text-on-surface">
            Aba da planilha (opcional)
          </span>
          <input
            value={sheet}
            onChange={(e) => setSheet(e.target.value)}
            placeholder="Primeira aba"
            className={field}
          />
        </label>
      </div>

      {error && (
        <div
          role="alert"
          className="flex flex-col gap-gutter-xs rounded bg-error-container p-gutter-sm text-on-error-container"
        >
          <span className="flex items-start gap-gutter-xs font-body text-body-md">
            <Icon name="error" className="text-[20px]" />
            {error}
          </span>
          {duplicate && (
            <button
              type="button"
              onClick={() => send(true)}
              disabled={busy}
              className="self-start font-label text-label-md underline"
            >
              Analisar mesmo assim
            </button>
          )}
        </div>
      )}

      <button
        type="button"
        disabled={!file || busy}
        onClick={() => send(false)}
        className={`${adminButton.primary} justify-center`}
      >
        <Icon
          name={busy ? "progress_activity" : "playlist_add_check"}
          className={`text-[18px] ${busy ? "animate-spin" : ""}`}
        />
        {busy ? "Analisando a planilha…" : "Analisar e ver a prévia"}
      </button>
    </section>
  );
}
