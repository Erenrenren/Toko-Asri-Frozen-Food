import { OrderStatusBadge } from "@/components/crm/crm-badges";
import { formatDateTime } from "@/lib/format";
import type { OrderStatusHistoryDTO } from "@/types/domain";

/** Riwayat perubahan status pesanan (dipakai dashboard & portal). */
export function OrderTimeline({
  history,
  showActor = true,
}: {
  history: OrderStatusHistoryDTO[];
  showActor?: boolean;
}) {
  return (
    <ol className="relative space-y-4 border-l border-slate-200 pl-5">
      {history.map((entry) => (
        <li key={entry.id} className="relative">
          <span className="absolute -left-[25px] top-1 h-2.5 w-2.5 rounded-full bg-brand-500 ring-4 ring-brand-50" />
          <div className="flex flex-wrap items-center gap-2">
            <OrderStatusBadge status={entry.toStatus} />
            <span className="text-[11px] text-slate-400">{formatDateTime(entry.createdAt)}</span>
          </div>
          {entry.note && <p className="mt-1 text-sm text-slate-600">{entry.note}</p>}
          {showActor && (
            <p className="mt-0.5 text-[11px] text-slate-400">
              {entry.changedBy ? `oleh ${entry.changedBy.name}` : "oleh pelanggan / sistem"}
            </p>
          )}
        </li>
      ))}
    </ol>
  );
}
