import Link from "next/link";

import { Icon } from "@/components/ui/Icon";
import { firstParam, getAdminSummary, pageNumber } from "@/lib/admin";
import { formatInt } from "@/lib/admin-labels";
import { publicApi, userApi } from "@/lib/api/server";

import { AdminPagination } from "./AdminPagination";
import { KpiCards } from "./KpiCards";
import { adminButton, PageHeader } from "./PageHeader";
import { ProductTable } from "./ProductTable";

const PAGE_SIZE = 25;
const STATUS_OPTIONS = [
  ["", "Todas"],
  ["ativo", "Ativo"],
  ["lancamento", "Lançamento"],
  ["inativo", "Inativo"],
  ["fora_linha", "Fora de linha"],
] as const;

type SP = Record<string, string | string[] | undefined>;

const field =
  "h-10 rounded border border-outline-variant bg-surface-container-lowest px-gutter-sm font-body text-body-md text-on-surface focus:border-primary focus:outline-none";

/** Lista de peças do painel. Em /admin/pendencias só mostra os cadastros incompletos. */
export async function ProductsView({
  searchParams,
  pendingOnly,
}: {
  searchParams: Promise<SP>;
  pendingOnly: boolean;
}) {
  const sp = await searchParams;
  const q = firstParam(sp.q).trim();
  const department = firstParam(sp.department);
  const status = firstParam(sp.status);
  const page = pageNumber(sp.page);
  const basePath = pendingOnly ? "/admin/pendencias" : "/admin";

  const filters = new URLSearchParams();
  if (q) filters.set("q", q);
  if (department) filters.set("department", department);
  if (status) filters.set("status", status);
  const apiFilters = new URLSearchParams(filters);
  if (pendingOnly) apiFilters.set("only_pending", "true");
  const href = (p: number) => {
    const u = new URLSearchParams(filters);
    if (p > 1) u.set("page", String(p));
    const s = u.toString();
    return s ? `${basePath}?${s}` : basePath;
  };

  const api = await userApi();
  const [{ data, error }, summary, { data: depts }] = await Promise.all([
    api.GET("/admin/products", {
      params: {
        query: {
          q: q || undefined,
          department: department || undefined,
          status: status || undefined,
          only_pending: pendingOnly,
          page,
          page_size: PAGE_SIZE,
        },
      },
      cache: "no-store",
    }),
    getAdminSummary(),
    publicApi.GET("/catalog/departments"),
  ]);
  const filtering = Boolean(q || department || status);

  return (
    <>
      <PageHeader
        title={pendingOnly ? "Pendências de cadastro" : "Catálogo de peças"}
        description={
          pendingOnly
            ? "Peças com cadastro incompleto: sem foto, EAN, preço, ficha em PDF ou atributos obrigatórios. Completar ajuda o cliente a achar e comprar certo."
            : "Todas as peças, inclusive inativas e fora de linha. As com cadastro incompleto aparecem primeiro."
        }
        actions={
          <>
            <a
              href={`/api/backend/admin/products/export.csv?${apiFilters}`}
              download
              className={adminButton.secondary}
            >
              <Icon name="download" className="text-[18px]" />
              Baixar em planilha
            </a>
            <Link href="/admin/importacao" className={adminButton.primary}>
              <Icon name="upload_file" className="text-[18px]" />
              Importar planilha
            </Link>
          </>
        }
      />

      {!pendingOnly && summary && <KpiCards summary={summary} />}

      <form
        action={basePath}
        role="search"
        aria-label="Filtrar peças"
        className="flex flex-wrap items-end gap-gutter-sm rounded-lg border border-outline-variant bg-surface-container-lowest p-gutter-md"
      >
        <label className="flex min-w-60 flex-1 flex-col gap-1">
          <span className="font-label text-label-md text-on-surface">
            Busca
          </span>
          <input
            name="q"
            defaultValue={q}
            placeholder="Nome, SKU, EAN, fabricante ou medida…"
            className={field}
          />
        </label>
        <label className="flex flex-col gap-1">
          <span className="font-label text-label-md text-on-surface">
            Departamento
          </span>
          <select name="department" defaultValue={department} className={field}>
            <option value="">Todos</option>
            {(depts ?? []).map((d) => (
              <option key={String(d.slug)} value={String(d.slug)}>
                {String(d.name)}
              </option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1">
          <span className="font-label text-label-md text-on-surface">
            Situação
          </span>
          <select name="status" defaultValue={status} className={field}>
            {STATUS_OPTIONS.map(([v, l]) => (
              <option key={v} value={v}>
                {l}
              </option>
            ))}
          </select>
        </label>
        <button type="submit" className={adminButton.primary}>
          <Icon name="filter_list" className="text-[18px]" />
          Filtrar
        </button>
        {filtering && (
          <Link href={basePath} className={adminButton.secondary}>
            Limpar
          </Link>
        )}
      </form>

      {error || !data ? (
        <p
          role="alert"
          className="rounded bg-error-container p-gutter-md font-body text-body-md text-on-error-container"
        >
          Não foi possível carregar as peças agora.
        </p>
      ) : (
        <section aria-label="Peças" className="flex flex-col gap-gutter-sm">
          <p
            className="font-body text-body-sm text-on-surface-variant"
            aria-live="polite"
          >
            {formatInt(data.total)} {data.total === 1 ? "peça" : "peças"}
            {pendingOnly ? " com cadastro incompleto" : ""}
            {filtering ? " no filtro" : ""}
          </p>
          {data.items.length ? (
            <ProductTable rows={data.items} />
          ) : (
            <p className="rounded-lg border border-dashed border-outline-variant p-gutter-lg text-center font-body text-body-md text-on-surface-variant">
              {pendingOnly && !filtering
                ? "Nenhuma pendência: todos os cadastros estão completos."
                : "Nenhuma peça neste filtro."}
            </p>
          )}
          <AdminPagination
            page={page}
            pageSize={PAGE_SIZE}
            total={data.total}
            href={href}
          />
        </section>
      )}
    </>
  );
}
