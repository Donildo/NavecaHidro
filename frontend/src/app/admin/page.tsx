import type { Metadata } from "next";

import { ProductsView } from "@/components/admin/ProductsView";

export const metadata: Metadata = { title: "Peças e produtos" };

export default function AdminProdutos({ searchParams }: PageProps<"/admin">) {
  return <ProductsView searchParams={searchParams} pendingOnly={false} />;
}
