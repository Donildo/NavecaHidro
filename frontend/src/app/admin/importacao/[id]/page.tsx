import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { AdminPagination } from "@/components/admin/AdminPagination";
import { BatchActions } from "@/components/admin/BatchActions";
import { BatchStatusBadge } from "@/components/admin/BatchStatusBadge";
import { adminButton } from "@/components/admin/PageHeader";
import { Icon } from "@/components/ui/Icon";
import { firstParam, pageNumber } from "@/lib/admin";
import { formatDateTime, formatInt, ROW_ACTION } from "@/lib/admin-labels";
import { userApi } from "@/lib/api/server";
import type { RowOut } from "@/lib/api/types";
import { ScrollArea } from "@/components/ui/ScrollArea";

export const metadata: Metadata = { title: "Lote de importação" };

const PAGE_SIZE = 50;
const TABS = [
  ["", "Todas"],
  ["inserir", "Novas"],
  ["atualizar", "Atualizar"],
  ["erro", "Com erro"],
  ["ignorar", "Ignoradas"],
] as const;

type Message = { nivel: string; coluna?: string | null; mensagem: string };

function Counter({
  label,
  value,
  tone,
}: {
  label: string;
  value: number;
  tone?: string;
}) {
  return (
    <div className="flex flex-col rounded-lg border border-outline-variant bg-surface-container-lowest p-gutter-md">
      <span className="font-label text-label-md text-on-surface-variant">
        {label}
      </span>
      <span
        className={`font-headline text-headline-md tabular-nums ${tone ?? "text-on-surface"}`}
      >
        {formatInt(value)}
      </span>
    </div>
  );
}

function rowName(r: RowOut): { sku: string; name: string } {
  const n = r.normalized as Record<string, unknown>;
  return { sku: String(n.sku ?? "—"), name: String(n.name ?? "") };
}

export default async function LotePage({
  params,
  searchParams,
}: PageProps<"/admin/importacao/[id]">) {
  const id = Number((await params).id);
  if (!Number.isInteger(id) || id <= 0) notFound();
  const sp = await searchParams;
  const action = firstParam(sp.acao);
  const page = pageNumber(sp.page);

  const api = await userApi();
  const [{ data: batch, response }, { data: rows }, { data: fields }] =
    await Promise.all([
      api.GET("/admin/imports/{batch_id}", {
        params: { path: { batch_id: id } },
        cache: "no-store",
      }),
      api.GET("/admin/imports/{batch_id}/rows", {
        params: {
          path: { batch_id: id },
          query: {
            action: (action || undefined) as
              "inserir" | "atualizar" | "erro" | "ignorar" | undefined,
            page,
            page_size: PAGE_SIZE,
          },
        },
        cache: "no-store",
      }),
      api.GET("/admin/imports/fields", { cache: "no-store" }),
    ]);
  if (response.status === 404) notFound();
  if (!batch) {
    return (
      <p
        role="alert"
        className="rounded bg-error-container p-gutter-md text-on-error-container"
      >
        Não foi possível carregar o lote.
      </p>
    );
  }

  const valid = batch.to_insert + batch.to_update;
  const href = (p: number, a = action) => {
    const u = new URLSearchParams();
    if (a) u.set("acao", a);
    if (p > 1) u.set("page", String(p));
    const s = u.toString();
    return `/admin/importacao/${id}${s ? `?${s}` : ""}`;
  };
  const fieldLabel = (f: string) =>
    f.startsWith("attr:")
      ? `Atributo: ${f.slice(5)}`
      : ((fields as Record<string, string> | undefined)?.[f] ?? f);
  const counts: Record<string, number> = {
    "": batch.total,
    inserir: batch.to_insert,
    atualizar: batch.to_update,
    erro: batch.errors,
  };

  return (
    <>
      <div className="flex flex-col gap-gutter-sm">
        <Link
          href="/admin/importacao"
          className="inline-flex items-center gap-1 self-start font-label text-label-md text-primary hover:underline"
        >
          <Icon name="arrow_back" className="text-[18px]" />
          Importação
        </Link>
        <div className="flex flex-wrap items-start justify-between gap-gutter-md">
          <div className="flex flex-col gap-1">
            <h1 className="flex flex-wrap items-center gap-gutter-sm font-headline text-headline-lg text-on-surface">
              {batch.file_name}
              <BatchStatusBadge status={batch.status} />
            </h1>
            <p className="font-body text-body-sm text-on-surface-variant">
              Lote {batch.id} · enviado em {formatDateTime(batch.created_at)}
              {batch.user_name ? ` por ${batch.user_name}` : ""} · perfil “
              {batch.profile_name}”
            </p>
          </div>
          <div className="flex flex-wrap items-start gap-gutter-sm">
            {batch.errors > 0 && (
              <a
                href={`/api/backend/admin/imports/${id}/errors.xlsx`}
                download
                className={adminButton.secondary}
              >
                <Icon name="download" className="text-[18px]" />
                Baixar linhas com erro
              </a>
            )}
            <BatchActions
              id={id}
              status={batch.status}
              valid={valid}
              errors={batch.errors}
            />
          </div>
        </div>
      </div>

      {batch.status === "validado" && (
        <p className="flex items-start gap-gutter-xs rounded-lg bg-info-container p-gutter-md font-body text-body-md text-on-info-container">
          <Icon name="info" className="text-[20px]" />
          Esta é só a prévia: nada foi gravado ainda. Confira as linhas e, se
          estiver tudo certo, grave no catálogo.
          {batch.errors > 0 &&
            " As linhas com erro ficam de fora; você pode baixá-las, corrigir e enviar de novo."}
        </p>
      )}
      {batch.status === "concluido" && (
        <p
          role="status"
          className="flex items-start gap-gutter-xs rounded-lg bg-success-container p-gutter-md font-body text-body-md text-on-success-container"
        >
          <Icon name="check_circle" className="text-[20px]" />
          Catálogo atualizado: {batch.to_insert} peça(s) nova(s) e{" "}
          {batch.to_update} atualizada(s).
          <Link
            href="/admin"
            className="ml-auto font-label text-label-md underline"
          >
            Ver peças
          </Link>
        </p>
      )}
      {batch.status === "falhou" && (
        <p
          role="alert"
          className="flex items-start gap-gutter-xs rounded-lg bg-error-container p-gutter-md font-body text-body-md text-on-error-container"
        >
          <Icon name="error" className="text-[20px]" />A gravação falhou e nada
          foi alterado no catálogo. {batch.message}
        </p>
      )}

      <section
        aria-label="Resumo do lote"
        className="grid grid-cols-2 gap-gutter-sm md:grid-cols-5"
      >
        <Counter label="Linhas lidas" value={batch.total} />
        <Counter
          label="Peças novas"
          value={batch.to_insert}
          tone="text-success"
        />
        <Counter
          label="Atualizar"
          value={batch.to_update}
          tone="text-primary"
        />
        <Counter
          label="Com erro"
          value={batch.errors}
          tone={batch.errors ? "text-error" : undefined}
        />
        <Counter
          label="Com aviso"
          value={batch.warnings}
          tone={batch.warnings ? "text-warning" : undefined}
        />
      </section>

      <details className="rounded-lg border border-outline-variant bg-surface-container-lowest">
        <summary className="cursor-pointer p-gutter-md font-label text-label-lg text-on-surface">
          Como as colunas foram entendidas (
          {Object.keys(batch.column_map_used).length})
        </summary>
        <dl className="grid grid-cols-1 gap-x-gutter-lg gap-y-1 px-gutter-md pb-gutter-md sm:grid-cols-2">
          {Object.entries(batch.column_map_used as Record<string, string>).map(
            ([col, f]) => (
              <div
                key={col}
                className="flex items-baseline gap-gutter-xs border-b border-outline-variant py-1"
              >
                <dt className="font-mono text-mono-sm text-on-surface">
                  {col}
                </dt>
                <Icon
                  name="arrow_forward"
                  className="text-[14px] text-on-surface-variant"
                />
                <dd className="font-body text-body-sm text-on-surface-variant">
                  {fieldLabel(f)}
                </dd>
              </div>
            ),
          )}
        </dl>
      </details>

      <section
        aria-labelledby="rows-title"
        className="flex flex-col gap-gutter-sm"
      >
        <h2
          id="rows-title"
          className="font-headline text-title-lg text-on-surface"
        >
          Linhas da planilha
        </h2>
        <nav
          aria-label="Filtrar linhas"
          className="flex flex-wrap gap-gutter-xs"
        >
          {TABS.map(([v, l]) => (
            <Link
              key={v}
              href={href(1, v)}
              aria-current={action === v ? "page" : undefined}
              className={`rounded-full border px-gutter-sm py-1 font-label text-label-md ${
                action === v
                  ? "border-primary bg-primary text-on-primary"
                  : "border-outline-variant text-on-surface hover:bg-surface-container-low"
              }`}
            >
              {l}
              {counts[v] != null && ` (${formatInt(counts[v])})`}
            </Link>
          ))}
        </nav>

        {!rows || rows.items.length === 0 ? (
          <p className="rounded-lg border border-dashed border-outline-variant p-gutter-lg text-center font-body text-body-md text-on-surface-variant">
            Nenhuma linha neste filtro.
          </p>
        ) : (
          <ScrollArea label="Linhas da planilha">
            <table className="w-full min-w-[720px] border-collapse text-left">
              <thead className="bg-surface-container-low font-label text-label-md text-on-surface-variant">
                <tr>
                  <th scope="col" className="w-16 p-gutter-sm">
                    Linha
                  </th>
                  <th scope="col" className="w-28 p-gutter-sm">
                    Ação
                  </th>
                  <th scope="col" className="p-gutter-sm">
                    Peça
                  </th>
                  <th scope="col" className="p-gutter-sm">
                    Erros e avisos
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-outline-variant bg-surface-container-lowest align-top">
                {rows.items.map((r) => {
                  const a = ROW_ACTION[r.action] ?? ROW_ACTION.ignorar;
                  const { sku, name } = rowName(r);
                  const msgs = r.messages as Message[];
                  return (
                    <tr
                      key={r.row_number}
                      className={
                        r.action === "erro"
                          ? "bg-error-container/20"
                          : undefined
                      }
                    >
                      <td className="p-gutter-sm font-mono text-mono-sm tabular-nums">
                        {r.row_number}
                      </td>
                      <td className="p-gutter-sm">
                        <span
                          className={`rounded-full px-gutter-sm py-0.5 font-label text-label-sm ${a.badge}`}
                        >
                          {a.label}
                        </span>
                      </td>
                      <td className="p-gutter-sm">
                        <span className="block font-mono text-mono-sm text-on-surface">
                          {sku}
                        </span>
                        <span className="font-body text-body-sm text-on-surface-variant">
                          {name}
                        </span>
                      </td>
                      <td className="p-gutter-sm">
                        {msgs.length === 0 ? (
                          <span className="font-body text-body-sm text-on-surface-variant">
                            —
                          </span>
                        ) : (
                          <ul className="flex flex-col gap-0.5">
                            {msgs.map((m, i) => (
                              <li
                                key={i}
                                className={`flex items-start gap-1 font-body text-body-sm ${
                                  m.nivel === "erro"
                                    ? "text-error"
                                    : "text-on-surface-variant"
                                }`}
                              >
                                <Icon
                                  name={m.nivel === "erro" ? "error" : "info"}
                                  className="mt-0.5 text-[14px]"
                                />
                                <span>
                                  {m.coluna && (
                                    <strong className="font-label">
                                      [{m.coluna}]{" "}
                                    </strong>
                                  )}
                                  {m.mensagem}
                                </span>
                              </li>
                            ))}
                          </ul>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </ScrollArea>
        )}
        {rows && (
          <AdminPagination
            page={page}
            pageSize={PAGE_SIZE}
            total={rows.total}
            href={(p) => href(p)}
          />
        )}
      </section>
    </>
  );
}
