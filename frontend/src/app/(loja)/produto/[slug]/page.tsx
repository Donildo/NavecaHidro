import type { Metadata } from "next";

import { ComingSoon } from "@/components/layout/ComingSoon";

export const metadata: Metadata = { title: "Ficha técnica" };

export default function ProdutoPage() {
  return <ComingSoon title="Ficha técnica da peça" phase="fase F2" />;
}
