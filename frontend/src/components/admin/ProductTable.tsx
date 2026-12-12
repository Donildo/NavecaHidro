import Link from "next/link";

import { StockBadge } from "@/components/catalog/StockBadge";
import { Icon } from "@/components/ui/Icon";
import type { AdminProductRow } from "@/lib/api/types";
import { PRODUCT_STATUS } from "@/lib/admin-labels";
import { deptIcon } from "@/lib/departments";
import { formatBRL, formatQty, unitLabel } from "@/lib/format";
import { ScrollArea } from "@/components/ui/ScrollArea";

function Completeness({ score }: { score: number }) {
  const tone =
    score === 100 ? "bg-success" : score >= 60 ? "bg-warning" : "bg-error";
  return (
    <div
      className="flex items-center gap-gutter-xs"
      title={`Cadastro ${score}% completo`}
    >
      <div
        className="h-1.5 w-16 overflow-hidden rounded-full bg-surface-container-high"
        role="meter"
        aria-valuenow={score}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-label="Cadastro completo"
      >
        <div className={`h-full ${tone}`} style={{ width: `${score}%` }} />
      </div>
      <span className="font-mono text-mono-sm tabular-nums text-on-surface-variant">
        {score}%
      </span>
    </div>
  );
}

/** Tabela de peças do painel (protótipo "Painel administrativo de produtos"). */
export function ProductTable({ rows }: { rows: AdminProductRow[] }) {
  return (
    <ScrollArea label="Tabela de peças">
      <table className="w-full min-w-[960px] border-collapse text-left">
        <thead className="bg-surface-container-low">
          <tr className="font-label text-label-md text-on-surface-variant">
            <th scope="col" className="p-gutter-sm">
              Peça e códigos
            </th>
            <th scope="col" className="p-gutter-sm">
              Atributos
            </th>
            <th scope="col" className="p-gutter-sm">
              Estoque
            </th>
            <th scope="col" className="p-gutter-sm">
              Preços
            </th>
            <th scope="col" className="p-gutter-sm">
              Situação e cadastro
            </th>
            <th scope="col" className="p-gutter-sm">
              <span className="sr-only">Ações</span>
            </th>
          </tr>
        </thead>
        <tbody className="divide-y divide-outline-variant bg-surface-container-lowest align-top">
          {rows.map((p) => {
            const st = PRODUCT_STATUS[p.status] ?? PRODUCT_STATUS.inativo;
            const unit = unitLabel(p.sale_unit);
            const codes = [p.sku, p.manufacturer_code]
              .filter(Boolean)
              .join(" · ");
            const publicPage =
              p.status === "ativo" || p.status === "lancamento";
            return (
              <tr key={p.id}>
                <td className="p-gutter-sm">
                  <div className="flex items-start gap-gutter-sm">
                    <span
                      className="flex h-10 w-10 shrink-0 items-center justify-center rounded border border-outline-variant bg-surface-bright text-on-surface-variant"
                      title={p.has_photo ? undefined : "Sem foto principal"}
                    >
                      <Icon
                        name={
                          p.has_photo
                            ? deptIcon(p.department_slug)
                            : "no_photography"
                        }
                        className="text-[20px]"
                      />
                    </span>
                    <div className="flex min-w-0 flex-col">
                      <span className="font-body text-title-sm text-on-surface">
                        {p.name}
                      </span>
                      <span className="font-mono text-mono-sm tabular-nums text-on-surface-variant">
                        {codes}
                      </span>
                      <span className="font-mono text-mono-sm tabular-nums text-on-surface-variant">
                        {p.ean ? `EAN: ${p.ean}` : "Sem EAN"}
                        {p.equivalents > 0 && ` · ${p.equivalents} equiv.`}
                      </span>
                      {p.substitute_sku && (
                        <span className="font-body text-body-sm text-primary">
                          Substituta: {p.substitute_sku}
                        </span>
                      )}
                    </div>
                  </div>
                </td>
                <td className="max-w-72 p-gutter-sm">
                  <div className="flex flex-col gap-0.5">
                    <span className="font-label text-label-sm text-on-surface-variant">
                      {p.department} · {p.category}
                    </span>
                    <span className="font-mono text-mono-sm text-on-surface">
                      {p.attributes_summary || "—"}
                    </span>
                    {p.missing.length > 0 && (
                      <span className="flex items-start gap-1 font-body text-body-sm text-warning dark:text-warning-container">
                        <Icon name="warning" className="mt-0.5 shrink-0 text-[14px]" />
                        Falta: {p.missing.join(", ")}
                      </span>
                    )}
                  </div>
                </td>
                <td className="p-gutter-sm">
                  <div className="flex flex-col items-start gap-1">
                    <span className="font-mono text-mono-md tabular-nums text-on-surface">
                      {p.stock ? `${formatQty(p.stock.qty)} ${unit}` : "—"}
                    </span>
                    <StockBadge stock={p.stock} />
                    <span className="font-body text-body-sm text-on-surface-variant">
                      {p.fractionable
                        ? `Fraciona (mín. ${formatQty(p.min_fraction)} ${unit})`
                        : p.pack_qty
                          ? `Emb. ${p.pack_qty} ${unit}`
                          : ""}
                    </span>
                  </div>
                </td>
                <td className="p-gutter-sm tabular-nums">
                  <div className="flex flex-col">
                    <span className="font-headline text-title-sm text-on-surface">
                      {p.price_publico != null
                        ? `${formatBRL(p.price_publico)} / ${unit}`
                        : "Sob consulta"}
                    </span>
                    <span className="font-body text-body-sm text-on-surface-variant">
                      CNPJ:{" "}
                      {p.price_cnpj != null ? formatBRL(p.price_cnpj) : "—"}
                    </span>
                  </div>
                </td>
                <td className="p-gutter-sm">
                  <div className="flex flex-col items-start gap-1">
                    <span
                      className={`rounded-full px-gutter-sm py-0.5 font-label text-label-sm ${st.badge}`}
                    >
                      {st.label}
                    </span>
                    <Completeness score={p.completeness_score} />
                  </div>
                </td>
                <td className="p-gutter-sm text-right">
                  {publicPage && (
                    <Link
                      href={`/produto/${p.slug}`}
                      target="_blank"
                      className="inline-flex items-center gap-1 whitespace-nowrap font-label text-label-md text-primary hover:underline"
                    >
                      Ver na loja
                      <Icon name="open_in_new" className="text-[16px]" />
                    </Link>
                  )}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </ScrollArea>
  );
}
