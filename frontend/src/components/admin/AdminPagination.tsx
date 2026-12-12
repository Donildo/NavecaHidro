import Link from "next/link";

import { Icon } from "@/components/ui/Icon";

type Props = {
  page: number;
  pageSize: number;
  total: number;
  href: (page: number) => string;
};

export function AdminPagination({ page, pageSize, total, href }: Props) {
  const pages = Math.max(1, Math.ceil(total / pageSize));
  if (pages <= 1) return null;
  const link =
    "inline-flex h-9 items-center gap-1 rounded border border-outline-variant px-gutter-sm font-label text-label-md hover:bg-surface-container-low";
  return (
    <nav
      aria-label="Paginação"
      className="flex items-center justify-between gap-gutter-sm"
    >
      {page > 1 ? (
        <Link href={href(page - 1)} className={link}>
          <Icon name="chevron_left" className="text-[18px]" />
          Anterior
        </Link>
      ) : (
        <span />
      )}
      <span className="font-body text-body-sm text-on-surface-variant">
        Página {page} de {pages}
      </span>
      {page < pages ? (
        <Link href={href(page + 1)} className={link}>
          Próxima
          <Icon name="chevron_right" className="text-[18px]" />
        </Link>
      ) : (
        <span />
      )}
    </nav>
  );
}
