import type { Metadata } from "next";
import Link from "next/link";

import { AdminPagination } from "@/components/admin/AdminPagination";
import { BatchStatusBadge } from "@/components/admin/BatchStatusBadge";
import { adminButton, PageHeader } from "@/components/admin/PageHeader";
import { UploadPanel } from "@/components/admin/UploadPanel";
import { Icon } from "@/components/ui/Icon";
import { pageNumber } from "@/lib/admin";
import { formatDateTime, formatInt } from "@/lib/admin-labels";
import { userApi } from "@/lib/api/server";
import { ScrollArea } from "@/components/ui/ScrollArea";

export const metadata: Metadata = { title: "Importação" };

const PAGE_SIZE = 15;

export default async function ImportacaoPage({
  searchParams,
}: PageProps<"/admin/importacao">) {
  const page = pageNumber((await searchParams).page);
  const api = await userApi();
  const [{ data: batches }, { data: profiles }] = await Promise.all([
    api.GET("/admin/imports", {
      params: { query: { page, page_size: PAGE_SIZE } },
      cache: "no-store",
    }),
    api.GET("/admin/import-profiles", { cache: "no-store" }),
  ]);

  return (
    <>
      <PageHeader
        title="Importação em massa"
        description="Atualize preços e estoque ou cadastre peças novas por planilha (CSV, Excel ou LibreOffice). A planilha baixada em “Peças e produtos” já vem no formato certo para editar e importar de volta."
        actions={
          <a
            href="/api/backend/admin/imports/template.csv"
            download
            className={adminButton.secondary}
          >
            <Icon name="download" className="text-[18px]" />
            Baixar modelo
          </a>
        }
      />

      <div className="grid grid-cols-1 items-start gap-gutter-lg xl:grid-cols-12">
        <div className="xl:col-span-5">
          <UploadPanel profiles={(profiles ?? []).map((p) => p.name)} />
        </div>

        <section
          aria-labelledby="hist-title"
          className="flex flex-col gap-gutter-sm xl:col-span-7"
        >
          <h2
            id="hist-title"
            className="font-headline text-title-lg text-on-surface"
          >
            Histórico de importações
          </h2>
          {!batches ? (
            <p
              role="alert"
              className="rounded bg-error-container p-gutter-md text-on-error-container"
            >
              Não foi possível carregar o histórico.
            </p>
          ) : batches.items.length === 0 ? (
            <p className="rounded-lg border border-dashed border-outline-variant p-gutter-lg text-center font-body text-body-md text-on-surface-variant">
              Nenhuma planilha enviada ainda.
            </p>
          ) : (
            <>
              <ScrollArea label="Histórico de importações">
                <table className="w-full min-w-[560px] border-collapse text-left">
                  <thead className="bg-surface-container-low font-label text-label-md text-on-surface-variant">
                    <tr>
                      <th scope="col" className="p-gutter-sm">
                        Lote e arquivo
                      </th>
                      <th scope="col" className="p-gutter-sm">
                        Linhas
                      </th>
                      <th scope="col" className="p-gutter-sm">
                        Situação
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-outline-variant bg-surface-container-lowest">
                    {batches.items.map((b) => (
                      <tr key={b.id} className="hover:bg-surface-container-low">
                        <td className="p-gutter-sm">
                          <Link
                            href={`/admin/importacao/${b.id}`}
                            className="flex flex-col hover:underline"
                          >
                            <span className="font-body text-title-sm text-on-surface">
                              {b.file_name}
                            </span>
                            <span className="font-body text-body-sm text-on-surface-variant">
                              Lote {b.id} · {formatDateTime(b.created_at)}
                              {b.user_name ? ` · ${b.user_name}` : ""}
                            </span>
                          </Link>
                        </td>
                        <td className="p-gutter-sm font-body text-body-sm tabular-nums text-on-surface">
                          {formatInt(b.total)}
                          <span className="block text-on-surface-variant">
                            {b.to_insert} novas · {b.to_update} atualizar
                          </span>
                        </td>
                        <td className="p-gutter-sm">
                          <div className="flex flex-col items-start gap-1">
                            <BatchStatusBadge status={b.status} />
                            {b.errors > 0 && (
                              <span className="font-body text-body-sm text-error">
                                {b.errors} com erro
                              </span>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </ScrollArea>
              <AdminPagination
                page={page}
                pageSize={PAGE_SIZE}
                total={batches.total}
                href={(p) =>
                  p > 1 ? `/admin/importacao?page=${p}` : "/admin/importacao"
                }
              />
            </>
          )}
        </section>
      </div>
    </>
  );
}
