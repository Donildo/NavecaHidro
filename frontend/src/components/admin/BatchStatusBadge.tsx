import { Icon } from "@/components/ui/Icon";
import { BATCH_STATUS } from "@/lib/admin-labels";

export function BatchStatusBadge({ status }: { status: string }) {
  const s = BATCH_STATUS[status] ?? {
    label: status,
    badge: "bg-surface-container-high",
    icon: "help",
  };
  return (
    <span
      className={`inline-flex items-center gap-1 whitespace-nowrap rounded-full px-gutter-sm py-0.5 font-label text-label-sm ${s.badge}`}
    >
      <Icon
        name={s.icon}
        className={`text-[14px] ${status === "processando" ? "animate-spin" : ""}`}
      />
      {s.label}
    </span>
  );
}
