"use client";
import * as React from "react";
import Link from "next/link";
import useSWR from "swr";
import { TopBar } from "@/components/TopBar";
import { RequireAuth } from "@/components/AuthProvider";
import { PriceHistoryChart } from "@/components/PriceHistoryChart";
import { AIBrief } from "@/components/AIBrief";
import { ComingSoonCard } from "@/components/ComingSoonCard";
import { DetailResponse } from "@/types/domain";
import { formatDate, formatINR, freshnessTone, relativeDays, cn } from "@/lib/utils";

const fetcher = async (url: string) => {
  const res = await fetch(url);
  if (!res.ok) throw new Error(await res.text());
  return res.json();
};

const toneClasses: Record<"fresh" | "ok" | "stale", string> = {
  fresh: "bg-neutral-100 text-neutral-600",
  ok: "bg-amber-100 text-amber-700",
  stale: "bg-red-100 text-red-700",
};

function StatBlock({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="rounded-lg border border-neutral-200 bg-white p-4">
      <div className="text-[11px] uppercase tracking-wider text-neutral-500">{label}</div>
      <div className="mt-1">{children}</div>
    </div>
  );
}

function Skeleton({ className = "" }: { className?: string }) {
  return <div className={cn("bg-neutral-100 animate-pulse rounded", className)} />;
}

function SatelliteImage({
  url,
  marketName,
  isLoading,
}: {
  url: string | null | undefined;
  marketName: string | undefined;
  isLoading: boolean;
}) {
  const [loaded, setLoaded] = React.useState(false);
  React.useEffect(() => {
    setLoaded(false);
  }, [url]);

  return (
    <div className="rounded-lg overflow-hidden bg-neutral-200 mb-6 relative" style={{ aspectRatio: "21 / 9" }}>
      <div className={cn("absolute inset-0 bg-neutral-200 animate-pulse", loaded && url ? "opacity-0" : "opacity-100", "transition-opacity")} />
      {url ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={url}
          alt={marketName ? `${marketName} satellite view` : "Satellite view"}
          className={cn(
            "absolute inset-0 w-full h-full object-cover transition-opacity",
            loaded ? "opacity-100" : "opacity-0",
          )}
          onLoad={() => setLoaded(true)}
        />
      ) : !isLoading ? (
        <div className="absolute inset-0 flex items-center justify-center text-sm text-neutral-500">
          Satellite view not available
        </div>
      ) : null}
    </div>
  );
}

function DetailInner({
  marketId,
  commodityId,
}: {
  marketId: string;
  commodityId: string;
}) {
  const { data, error, isLoading } = useSWR<DetailResponse>(
    `/api/market/${encodeURIComponent(marketId)}/commodity/${encodeURIComponent(commodityId)}`,
    fetcher,
    { revalidateOnFocus: false },
  );

  // Fetch the brief lazily once we know the page exists. The detail endpoint may already
  // include a cached brief (warm path); only fall back to /api/ai/brief if it doesn't.
  const needsBrief = Boolean(data && data.history.length > 0 && !data.brief);
  const { data: briefData } = useSWR<{ brief: string }>(
    needsBrief ? ["brief", marketId, commodityId] : null,
    async () => {
      const res = await fetch("/api/ai/brief", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ marketId, commodityId }),
      });
      if (!res.ok) throw new Error(await res.text());
      return res.json();
    },
    { revalidateOnFocus: false, revalidateIfStale: false },
  );
  const brief = data?.brief ?? briefData?.brief ?? null;
  const briefLoading = needsBrief && !briefData;

  const latest = data?.history?.length ? data.history[data.history.length - 1] : null;
  const previous = data?.history?.length && data.history.length > 1 ? data.history[data.history.length - 2] : null;
  const pct =
    latest && previous && previous.modalPrice > 0
      ? ((latest.modalPrice - previous.modalPrice) / previous.modalPrice) * 100
      : null;
  const rel = latest ? relativeDays(latest.date) : null;
  const tone = rel ? freshnessTone(rel.days) : "stale";

  return (
    <>
      <TopBar />
      <main className="mx-auto max-w-7xl px-6 py-8">
        <nav className="text-xs text-neutral-500 mb-4 flex items-center gap-1.5">
          <Link href="/" className="hover:text-neutral-900">Home</Link>
          <span>›</span>
          {data ? (
            <>
              <span>{data.market.state}</span>
              <span>›</span>
              <span>{data.market.name}</span>
              <span>›</span>
              <span className="text-neutral-900">{data.commodity.name}</span>
            </>
          ) : (
            <Skeleton className="h-3 w-64" />
          )}
        </nav>

        <SatelliteImage
          url={data?.satelliteImageUrl}
          marketName={data?.market.name}
          isLoading={isLoading}
        />

        {error ? (
          <div className="rounded-lg border border-red-200 bg-red-50 p-6 text-sm text-red-700">
            Couldn&apos;t load price history for this market.
          </div>
        ) : null}

        <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-8">
          <StatBlock label="Modal price">
            {data ? (
              <span className="font-mono text-2xl">
                {latest ? formatINR(latest.modalPrice) : "—"}
                <span className="text-xs text-neutral-500 ml-1">/qtl</span>
              </span>
            ) : (
              <Skeleton className="h-7 w-24" />
            )}
          </StatBlock>
          <StatBlock label="Change">
            {data ? (
              <span
                className={cn(
                  "font-mono text-2xl",
                  pct == null
                    ? "text-neutral-400"
                    : pct > 0
                      ? "text-green-600"
                      : pct < 0
                        ? "text-red-600"
                        : "text-neutral-500",
                )}
              >
                {pct == null ? "—" : `${pct > 0 ? "+" : ""}${pct.toFixed(1)}%`}
              </span>
            ) : (
              <Skeleton className="h-7 w-16" />
            )}
          </StatBlock>
          <StatBlock label="Last updated">
            {data ? (
              <span className="text-sm">
                {latest ? formatDate(latest.date) : "—"}{" "}
                {rel ? (
                  <span className={cn("text-[10px] px-1.5 py-0.5 rounded-full ml-1", toneClasses[tone])}>
                    {rel.label}
                  </span>
                ) : null}
              </span>
            ) : (
              <Skeleton className="h-5 w-32" />
            )}
          </StatBlock>
          <StatBlock label="Varieties">
            {data ? (
              <span className="text-sm">
                {Array.from(new Set(data.history.map((p) => p.variety).filter(Boolean))).join(", ") || "—"}
              </span>
            ) : (
              <Skeleton className="h-5 w-28" />
            )}
          </StatBlock>
        </div>

        <section className="rounded-lg border border-neutral-200 bg-white p-5 mb-6">
          <h2 className="text-sm font-semibold text-neutral-700 mb-3">90-day price history</h2>
          {data ? (
            <PriceHistoryChart points={data.history} />
          ) : (
            <Skeleton className="h-72 w-full" />
          )}
        </section>

        <section className="mb-6">
          <AIBrief brief={brief} loading={briefLoading || (isLoading && !data)} />
        </section>

        <section className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-12">
          <ComingSoonCard
            title="Satellite activity index"
            description="Truck movement and yard fill estimated from satellite imagery — a leading indicator of arrivals."
          />
          <ComingSoonCard
            title="Inter-mandi arbitrage"
            description="Price spread vs nearby mandis, net of estimated transport cost. See where it's worth moving stock."
          />
          <ComingSoonCard
            title="Price prediction (7-day)"
            description="Forecast modal prices using historical patterns and seasonal effects."
          />
        </section>
      </main>
    </>
  );
}

export default function DetailPage({
  params,
}: {
  params: { marketId: string; commodityId: string };
}) {
  return (
    <RequireAuth>
      <DetailInner marketId={params.marketId} commodityId={params.commodityId} />
    </RequireAuth>
  );
}
