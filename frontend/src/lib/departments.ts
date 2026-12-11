/** Ícone Material Symbols usado como imagem provisória de cada departamento. */
const DEPT_ICON: Record<string, string> = {
  hidraulica: "plumbing",
  eletrica: "electrical_services",
};

export function deptIcon(slug: string): string {
  return DEPT_ICON[slug] ?? "inventory_2";
}

/** Cor do rótulo do departamento (azul hidráulica, laranja elétrica). */
export function deptTextClass(slug: string): string {
  return slug === "eletrica" ? "text-secondary" : "text-primary";
}
