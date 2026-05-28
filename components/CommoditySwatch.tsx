"use client";
import { BasketRow } from "@/types/domain";
import { Card } from "./ui/card";
import { cn, formatINR, formatDate, freshnessTone, relativeDays } from "@/lib/utils";

const toneClasses: Record<"fresh" | "ok" | "stale", string> = {
  fresh: "bg-neutral-100 text-neutral-600",
  ok: "bg-amber-100 text-amber-700",
  stale: "bg-red-100 text-red-700",
};

export function CommoditySwatch({ row }: { row: BasketRow }) {
  const rel = relativeDays(row.arrivalDate);
  const tone = freshnessTone(rel.days);
  const pct = row.pctChange;

  return (
    <Card className="h-full p-4">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <span className="text-2xl shrink-0">{row.emoji}</span>
            <div className="min-w-0">
              <div className="font-semibold text-neutral-900 truncate">{row.commodityName}</div>
              <div className="text-[11px] text-neutral-500 truncate">
                {row.varieties.length ? row.varieties.join(", ") : "—"}
              </div>
            </div>
          </div>
          <span className={cn("text-[10px] px-1.5 py-0.5 rounded-full whitespace-nowrap", toneClasses[tone])}>
            {rel.label}
          </span>
        </div>
        <div className="mt-3 flex items-baseline justify-between">
          <div className="font-mono text-xl text-neutral-900">
            {formatINR(row.modalPrice)}
            <span className="text-[10px] text-neutral-500 ml-1">/qtl</span>
          </div>
          <div
            className={cn(
              "font-mono text-sm",
              pct == null
                ? "text-neutral-400"
                : pct > 0
                  ? "text-green-600"
                  : pct < 0
                    ? "text-red-600"
                    : "text-neutral-500",
            )}
          >
            {pct == null
              ? "—"
              : `${pct > 0 ? "▲" : pct < 0 ? "▼" : ""} ${pct > 0 ? "+" : ""}${pct.toFixed(1)}%`}
          </div>
        </div>
      <div className="mt-1 text-[11px] text-neutral-500">{formatDate(row.arrivalDate)}</div>
    </Card>
  );
}
