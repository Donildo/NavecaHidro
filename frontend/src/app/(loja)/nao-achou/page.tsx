import type { Metadata } from "next";

import { ComingSoon } from "@/components/layout/ComingSoon";

export const metadata: Metadata = { title: "Não achou o que procura?" };

export default function NaoAchouPage() {
  return <ComingSoon title="Não achou o que procura?" phase="depende do módulo do backend" />;
}
