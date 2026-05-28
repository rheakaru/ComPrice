"use client";
import * as React from "react";
import useSWR from "swr";
import { TopBar } from "@/components/TopBar";
import { StateSelector } from "@/components/StateSelector";
import { CommodityPicker } from "@/components/CommodityPicker";
import { MarketCard } from "@/components/MarketCard";
import { RequireAuth, useAuth } from "@/components/AuthProvider";
import { CommodityDoc, GridResponse } from "@/types/domain";
import { TOP_30_COMMODITIES, commoditySlug } from "@/lib/commodity-aliases";
import { formatDate } from "@/lib/utils";
import { doc, getDoc, setDoc } from "firebase/firestore";
import { clientDb } from "@/lib/firebase-client";

const fetcher = async (url: string) => {
  const res = await fetch(url);
  if (!res.ok) throw new Error(await res.text());
  return res.json();
};

const FALLBACK_COMMODITIES: CommodityDoc[] = TOP_30_COMMODITIES.map((c, i) => ({
  id: commoditySlug(c.name),
  name: c.name,
  normalized_name: c.name.toLowerCase(),
  aliases: c.aliases,
  icon_emoji: c.emoji,
  rank: i + 1,
}));

function HomeInner() {
  const { user } = useAuth();
  const [state, setState] = React.useState("Karnataka");
  const [commodityId, setCommodityId] = React.useState("tomato");
  const [hydrated, setHydrated] = React.useState(false);

  const { data: cData } = useSWR<{ commodities: CommodityDoc[] }>("/api/commodities", fetcher);
  const commodities = cData?.commodities?.length ? cData.commodities : FALLBACK_COMMODITIES;
  const selected = commodities.find((c) => c.id === commodityId);

  React.useEffect(() => {
    if (!user || hydrated) return;
    (async () => {
      try {
        const snap = await getDoc(doc(clientDb(), "users", user.uid));
        const d = snap.data();
        if (d?.default_state) setState(d.default_state);
        if (d?.default_commodity) setCommodityId(d.default_commodity);
      } catch {}
      setHydrated(true);
    })();
  }, [user, hydrated]);

  React.useEffect(() => {
    if (!user || !hydrated) return;
    setDoc(
      doc(clientDb(), "users", user.uid),
      {
        email: user.email,
        display_name: user.displayName,
        default_state: state,
        default_commodity: commodityId,
      },
      { merge: true },
    ).catch(() => {});
  }, [user, hydrated, state, commodityId]);

  const gridUrl = `/api/grid?commodity=${encodeURIComponent(commodityId)}&state=${encodeURIComponent(state)}`;
  const { data: grid, error, isLoading } = useSWR<GridResponse>(gridUrl, fetcher, {
    revalidateOnFocus: false,
  });

  return (
    <>
      <TopBar>
        <StateSelector value={state} onChange={setState} />
        <CommodityPicker
          commodities={commodities}
          value={commodityId}
          onChange={setCommodityId}
        />
      </TopBar>
      <main className="mx-auto max-w-7xl px-6 py-8">
        <div className="mb-6">
          <h1 className="text-2xl font-semibold tracking-tight">
            {selected?.name ?? commodityId} prices across {state}
          </h1>
          <p className="text-sm text-neutral-500 mt-1">
            {isLoading
              ? "Loading…"
              : grid
                ? `Showing ${grid.cards.length} markets where ${selected?.name ?? commodityId} traded recently`
                : ""}
          </p>
          {grid?.stale ? (
            <p className="text-xs text-amber-700 mt-2">
              Couldn&apos;t reach Agmarknet. Showing cached data from{" "}
              {formatDate(new Date(grid.generatedAt).toISOString().slice(0, 10))}.
            </p>
          ) : null}
        </div>

        {isLoading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
            {Array.from({ length: 8 }).map((_, i) => (
              <div key={i} className="rounded-lg border border-neutral-200 bg-white overflow-hidden">
                <div className="aspect-video bg-neutral-100 animate-pulse" />
                <div className="p-4 space-y-3">
                  <div className="h-4 w-2/3 bg-neutral-100 rounded animate-pulse" />
                  <div className="h-6 w-1/2 bg-neutral-100 rounded animate-pulse" />
                </div>
              </div>
            ))}
          </div>
        ) : error ? (
          <div className="rounded-lg border border-red-200 bg-red-50 p-6 text-sm text-red-700">
            Couldn&apos;t reach Agmarknet and no cached data is available. Try again in a moment.
          </div>
        ) : grid && grid.cards.length === 0 ? (
          <div className="rounded-lg border border-neutral-200 bg-white p-6 text-sm text-neutral-600">
            No markets reporting {selected?.name ?? commodityId} in {state} in the last 30 days.
            Try a different state or commodity.
          </div>
        ) : grid ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
            {grid.cards.map((c) => (
              <MarketCard key={c.marketId} card={c} commodityId={commodityId} />
            ))}
          </div>
        ) : null}

        <footer className="mt-12 pt-6 border-t border-neutral-200 text-xs text-neutral-500 flex flex-col sm:flex-row gap-2 justify-between">
          <span>
            Data sourced from Agmarknet (Govt. of India).{" "}
            {grid ? `Last refreshed: ${formatDate(new Date(grid.generatedAt).toISOString().slice(0, 10))}` : ""}
          </span>
          <span className="italic">Don&apos;t compromise with your data. ComPrice it.</span>
        </footer>
      </main>
    </>
  );
}

export default function HomePage() {
  return (
    <RequireAuth>
      <HomeInner />
    </RequireAuth>
  );
}
