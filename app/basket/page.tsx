"use client";
import * as React from "react";
import useSWR from "swr";
import { TopBar } from "@/components/TopBar";
import { StateSelector } from "@/components/StateSelector";
import { MarketPicker } from "@/components/MarketPicker";
import { CommoditySwatch } from "@/components/CommoditySwatch";
import { RequireAuth, useAuth } from "@/components/AuthProvider";
import { BasketResponse, MarketSummary } from "@/types/domain";
import { formatDate } from "@/lib/utils";
import { doc, getDoc, setDoc } from "firebase/firestore";
import { clientDb } from "@/lib/firebase-client";

const fetcher = async (url: string) => {
  const res = await fetch(url);
  if (!res.ok) throw new Error(await res.text());
  return res.json();
};

function BasketInner() {
  const { user } = useAuth();
  const [state, setState] = React.useState("Karnataka");
  const [marketId, setMarketId] = React.useState<string | null>(null);
  const [hydrated, setHydrated] = React.useState(false);

  React.useEffect(() => {
    if (!user || hydrated) return;
    (async () => {
      try {
        const snap = await getDoc(doc(clientDb(), "users", user.uid));
        const d = snap.data();
        if (d?.default_state) setState(d.default_state);
        if (d?.basket_market) setMarketId(d.basket_market);
      } catch {}
      setHydrated(true);
    })();
  }, [user, hydrated]);

  React.useEffect(() => {
    if (!user || !hydrated) return;
    setDoc(
      doc(clientDb(), "users", user.uid),
      { default_state: state, basket_market: marketId },
      { merge: true },
    ).catch(() => {});
  }, [user, hydrated, state, marketId]);

  const { data: marketsData } = useSWR<{ markets: MarketSummary[] }>(
    `/api/markets?state=${encodeURIComponent(state)}`,
    fetcher,
  );
  const markets = React.useMemo(() => marketsData?.markets ?? [], [marketsData]);

  // If the currently-picked market isn't in this state, clear it.
  React.useEffect(() => {
    if (!marketId || !markets.length) return;
    if (!markets.find((m) => m.id === marketId)) setMarketId(null);
  }, [marketId, markets]);

  const { data: basket, error, isLoading } = useSWR<BasketResponse>(
    marketId ? `/api/basket?marketId=${encodeURIComponent(marketId)}` : null,
    fetcher,
    { revalidateOnFocus: false },
  );

  return (
    <>
      <TopBar>
        <StateSelector value={state} onChange={setState} />
        <MarketPicker markets={markets} value={marketId} onChange={setMarketId} />
      </TopBar>
      <main className="mx-auto max-w-7xl px-6 py-8">
        {!marketId ? (
          <div className="rounded-lg border border-neutral-200 bg-white p-8 text-center">
            <h1 className="text-xl font-semibold tracking-tight">Pick a market</h1>
            <p className="text-sm text-neutral-500 mt-2 max-w-md mx-auto">
              See the most recent prices of every commodity reporting at one APMC. Markets
              appear in the picker once they&apos;ve loaded under Market Comp at least once.
            </p>
          </div>
        ) : (
          <>
            <div className="mb-6">
              <h1 className="text-2xl font-semibold tracking-tight">
                {basket?.market.name ?? "Loading…"}
              </h1>
              <p className="text-sm text-neutral-500 mt-1">
                {basket
                  ? `${basket.rows.length} commodities reporting in the last 30 days · ${basket.market.district}, ${basket.market.state}`
                  : "Pulling latest prices…"}
              </p>
              {basket?.stale ? (
                <p className="text-xs text-amber-700 mt-2">
                  Couldn&apos;t reach Agmarknet. Showing cached basket from{" "}
                  {formatDate(new Date(basket.generatedAt).toISOString().slice(0, 10))}.
                </p>
              ) : null}
            </div>

            {isLoading ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3">
                {Array.from({ length: 8 }).map((_, i) => (
                  <div key={i} className="rounded-lg border border-neutral-200 bg-white p-4">
                    <div className="h-5 w-1/2 bg-neutral-100 rounded animate-pulse" />
                    <div className="h-7 w-2/3 bg-neutral-100 rounded animate-pulse mt-3" />
                  </div>
                ))}
              </div>
            ) : error ? (
              <div className="rounded-lg border border-red-200 bg-red-50 p-6 text-sm text-red-700">
                Couldn&apos;t load basket data for this market.
              </div>
            ) : basket && basket.rows.length === 0 ? (
              <div className="rounded-lg border border-neutral-200 bg-white p-6 text-sm text-neutral-600">
                No commodities reporting at this market in the last 30 days.
              </div>
            ) : basket ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3">
                {basket.rows.map((r) => (
                  <CommoditySwatch key={r.commodityId} row={r} />
                ))}
              </div>
            ) : null}

            <footer className="mt-12 pt-6 border-t border-neutral-200 text-xs text-neutral-500 flex flex-col sm:flex-row gap-2 justify-between">
              <span>
                Data sourced from Agmarknet (Govt. of India).{" "}
                {basket
                  ? `Last refreshed: ${formatDate(new Date(basket.generatedAt).toISOString().slice(0, 10))}`
                  : ""}
              </span>
              <span className="italic">Don&apos;t compromise with your data. ComPrice it.</span>
            </footer>
          </>
        )}
      </main>
    </>
  );
}

export default function BasketPage() {
  return (
    <RequireAuth>
      <BasketInner />
    </RequireAuth>
  );
}
