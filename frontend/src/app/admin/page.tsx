import type { Metadata } from "next";

import { ComingSoon } from "@/components/layout/ComingSoon";

export const metadata: Metadata = { title: "Início" };

export default function AdminHome() {
  return <ComingSoon title="Painel administrativo" phase="fase F5" />;
}
