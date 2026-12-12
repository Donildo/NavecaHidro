import type { Metadata } from "next";

import { ProductsView } from "@/components/admin/ProductsView";

export const metadata: Metadata = { title: "Pendências" };

export default function AdminPendencias({
  searchParams,
}: PageProps<"/admin/pendencias">) {
  return <ProductsView searchParams={searchParams} pendingOnly />;
}
