"use client";
import Link from "next/link";
import { GridCard } from "@/types/domain";
import { Card } from "./ui/card";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "./ui/tooltip";
import { cn, formatINR, freshnessTone, relativeDays } from "@/lib/utils";

const toneClasses: Record<"fresh" | "ok" | "stale", string> = {
  fresh: "bg-neutral-100 text-neutral-600",
  ok: "bg-amber-100 text-amber-700",
  stale: "bg-red-100 text-red-700",
};

export function MarketCard({
  card,
  commodityId,
}: {
  card: GridCard;
  commodityId: string;
}) {
  const rel = relativeDays(card.arrivalDate);
  const tone = freshnessTone(rel.days);
  const pct = card.pctChange;

  return (
    <Link href={`/market/${card.marketId}/commodity/${commodityId}`}>
      <Card className="cursor-pointer h-full">
        <div className="aspect-video bg-neutral-100 relative">
          {card.satelliteImageUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={card.satelliteImageUrl}
              alt={`${card.market} satellite view`}
              className="w-full h-full object-cover"
              loading="lazy"
            />
          ) : (
            <div className="w-full h-full flex items-center justify-center text-xs text-neutral-400">
              Satellite view coming soon
            </div>
          )}
        </div>
        <div className="p-4">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <div className="font-semibold text-neutral-900 truncate">{card.market}</div>
              <div className="text-xs text-neutral-500 truncate">
                {card.district}, {card.state}
              </div>
            </div>
            <span className={cn("text-[11px] px-2 py-0.5 rounded-full whitespace-nowrap", toneClasses[tone])}>
              {rel.label}
            </span>
          </div>
          <div className="mt-3 flex items-baseline justify-between">
            <div className="font-mono text-2xl text-neutral-900">
              {formatINR(card.modalPrice)}
              <span className="text-xs text-neutral-500 ml-1">/qtl</span>
            </div>
            <div className={cn(
              "font-mono text-sm",
              pct == null ? "text-neutral-400" : pct > 0 ? "text-green-600" : pct < 0 ? "text-red-600" : "text-neutral-500",
            )}>
              {pct == null
                ? "—"
                : `${pct > 0 ? "▲" : pct < 0 ? "▼" : ""} ${pct > 0 ? "+" : ""}${pct.toFixed(1)}%`}
            </div>
          </div>
          <div className="mt-2 text-xs text-neutral-500 flex items-center gap-1">
            <span>Volume: N/A</span>
            <TooltipProvider delayDuration={200}>
              <Tooltip>
                <TooltipTrigger asChild>
                  <span className="cursor-help text-neutral-400">(?)</span>
                </TooltipTrigger>
                <TooltipContent>
                  Arrival volumes aren&apos;t in the data.gov.in resource. We&apos;re working on
                  pulling them from agmarknet.gov.in.
                </TooltipContent>
              </Tooltip>
            </TooltipProvider>
          </div>
        </div>
      </Card>
    </Link>
  );
}
