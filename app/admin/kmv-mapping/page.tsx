"use client";
import * as React from "react";
import { TopBar } from "@/components/TopBar";
import { RequireAuth, useAuth } from "@/components/AuthProvider";
import { useMe } from "@/components/useMe";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { KARNATAKA_DISTRICTS } from "@/lib/karnataka-districts";
import { cn, formatDate } from "@/lib/utils";

interface UnmappedMarket {
  observed_name: string;
  kmv_key: string;
  records: number;
  latest_date: string | null;
}

interface KnownMapping {
  kmv_key: string;
  market_name: string;
  district: string;
  source: "static" | "override";
  updated_at?: number;
  updated_by_email?: string;
}

interface MappingResponse {
  known: KnownMapping[];
  unmapped: UnmappedMarket[];
}

function MappingPage() {
  const { isAdmin, loading: meLoading, email } = useMe();
  const { getIdToken } = useAuth();
  const [data, setData] = React.useState<MappingResponse | null>(null);
  const [loadError, setLoadError] = React.useState<string | null>(null);
  const [refreshNonce, setRefreshNonce] = React.useState(0);

  React.useEffect(() => {
    if (meLoading || !isAdmin) return;
    let cancelled = false;
    (async () => {
      const token = await getIdToken();
      if (!token) return;
      try {
        const res = await fetch("/api/admin/kmv-mapping", {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (!res.ok) throw new Error(await res.text());
        const json = (await res.json()) as MappingResponse;
        if (!cancelled) setData(json);
      } catch (err) {
        if (!cancelled) setLoadError((err as Error).message);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [meLoading, isAdmin, getIdToken, refreshNonce]);

  if (!meLoading && !isAdmin) {
    return (
      <>
        <TopBar />
        <main className="mx-auto max-w-3xl px-6 py-12">
          <h1 className="text-xl font-semibold">Admin only</h1>
          <p className="text-sm text-neutral-500 mt-2">
            {email ? `Signed in as ${email}, but that account isn't on the admin list.` : "Please sign in."}
          </p>
        </main>
      </>
    );
  }

  return (
    <>
      <TopBar />
      <main className="mx-auto max-w-5xl px-6 py-8">
        <header className="mb-6">
          <h1 className="text-2xl font-semibold tracking-tight">KMV APMC mapping</h1>
          <p className="text-sm text-neutral-500 mt-1 max-w-3xl">
            Karnataka Krishi Marata Vahini reports markets by short name (e.g. <code>BANTWALA</code>).
            Map each unmapped name to the correct (Display Name, District) so KMV records merge
            cleanly with their Agmarknet twins. Saving updates existing /prices records too.
          </p>
        </header>

        {loadError ? (
          <div className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700 mb-6">
            {loadError}
          </div>
        ) : null}

        {data == null ? (
          <div className="text-sm text-neutral-500">Loading…</div>
        ) : (
          <>
            <Section title={`Unmapped (${data.unmapped.length})`}
              hint="These appeared in /prices with district='Unknown'. Map them and click Save to retag.">
              {data.unmapped.length === 0 ? (
                <p className="text-sm text-neutral-500 italic">All KMV markets are mapped. 🎯</p>
              ) : (
                <div className="rounded-lg border border-neutral-200 bg-white overflow-hidden">
                  <div className="grid grid-cols-12 px-4 py-2 text-[11px] uppercase tracking-wider text-neutral-500 bg-neutral-50 border-b border-neutral-200">
                    <div className="col-span-3">KMV name</div>
                    <div className="col-span-3">Display name</div>
                    <div className="col-span-3">District</div>
                    <div className="col-span-1 text-right">Records</div>
                    <div className="col-span-2 text-right">Latest</div>
                  </div>
                  {data.unmapped.map((u) => (
                    <UnmappedRow
                      key={u.kmv_key}
                      market={u}
                      onSaved={() => setRefreshNonce((n) => n + 1)}
                      getIdToken={getIdToken}
                    />
                  ))}
                </div>
              )}
            </Section>

            <Section title={`Mapped (${data.known.length})`} hint="Static defaults plus your overrides.">
              <div className="rounded-lg border border-neutral-200 bg-white overflow-hidden">
                <div className="grid grid-cols-12 px-4 py-2 text-[11px] uppercase tracking-wider text-neutral-500 bg-neutral-50 border-b border-neutral-200">
                  <div className="col-span-3">KMV key</div>
                  <div className="col-span-3">Display name</div>
                  <div className="col-span-3">District</div>
                  <div className="col-span-3">Source</div>
                </div>
                {data.known.map((k) => (
                  <div key={k.kmv_key} className="grid grid-cols-12 px-4 py-2 text-sm border-b border-neutral-100 last:border-b-0">
                    <div className="col-span-3 font-mono text-xs">{k.kmv_key}</div>
                    <div className="col-span-3">{k.market_name}</div>
                    <div className="col-span-3">{k.district}</div>
                    <div className="col-span-3 text-xs text-neutral-500">
                      {k.source === "override"
                        ? `override · ${k.updated_by_email ?? ""}${k.updated_at ? ` · ${formatDate(new Date(k.updated_at).toISOString().slice(0, 10))}` : ""}`
                        : "static"}
                    </div>
                  </div>
                ))}
              </div>
            </Section>
          </>
        )}
      </main>
    </>
  );
}

function Section({ title, hint, children }: { title: string; hint?: string; children: React.ReactNode }) {
  return (
    <section className="mb-10">
      <h2 className="text-base font-semibold text-neutral-800 mb-1">{title}</h2>
      {hint ? <p className="text-xs text-neutral-500 mb-3">{hint}</p> : null}
      {children}
    </section>
  );
}

function UnmappedRow({
  market,
  onSaved,
  getIdToken,
}: {
  market: UnmappedMarket;
  onSaved: () => void;
  getIdToken: () => Promise<string | null>;
}) {
  const [marketName, setMarketName] = React.useState(market.observed_name);
  const [district, setDistrict] = React.useState<string>("");
  const [saving, setSaving] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [savedAt, setSavedAt] = React.useState<number | null>(null);

  async function save() {
    setError(null);
    if (!district) {
      setError("Pick a district");
      return;
    }
    if (!marketName.trim()) {
      setError("Display name required");
      return;
    }
    setSaving(true);
    try {
      const token = await getIdToken();
      if (!token) throw new Error("Not signed in");
      const res = await fetch("/api/admin/kmv-mapping", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({ kmvKey: market.kmv_key, marketName, district }),
      });
      if (!res.ok) throw new Error(await res.text());
      setSavedAt(Date.now());
      // Give the user a beat to see the success indicator before refresh.
      setTimeout(onSaved, 600);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="grid grid-cols-12 px-4 py-2 items-center text-sm border-b border-neutral-100 last:border-b-0">
      <div className="col-span-3 font-mono text-xs">{market.kmv_key}</div>
      <div className="col-span-3 pr-2">
        <input
          value={marketName}
          onChange={(e) => setMarketName(e.target.value)}
          className="w-full rounded border border-neutral-300 px-2 py-1 text-sm focus:outline-none focus:ring-2 focus:ring-neutral-400"
        />
      </div>
      <div className="col-span-3 pr-2">
        <Select value={district} onValueChange={setDistrict}>
          <SelectTrigger className="w-full">
            <SelectValue placeholder="Pick district…" />
          </SelectTrigger>
          <SelectContent>
            {KARNATAKA_DISTRICTS.map((d) => (
              <SelectItem key={d} value={d}>{d}</SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      <div className="col-span-1 text-right text-xs text-neutral-500">{market.records}</div>
      <div className="col-span-1 text-right text-xs text-neutral-500">
        {market.latest_date ? formatDate(market.latest_date) : "—"}
      </div>
      <div className="col-span-1 text-right">
        <Button
          onClick={save}
          disabled={saving}
          className={cn("text-xs px-2 py-1", savedAt && Date.now() - savedAt < 2000 ? "bg-green-600 hover:bg-green-600" : "")}
        >
          {saving ? "…" : savedAt ? "Saved" : "Save"}
        </Button>
        {error ? <p className="text-[10px] text-red-600 mt-1">{error}</p> : null}
      </div>
    </div>
  );
}

export default function Page() {
  return (
    <RequireAuth>
      <MappingPage />
    </RequireAuth>
  );
}
