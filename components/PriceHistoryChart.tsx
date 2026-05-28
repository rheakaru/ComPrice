"use client";
import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { PriceHistoryPoint } from "@/types/domain";
import { formatDate, formatINR } from "@/lib/utils";

export function PriceHistoryChart({ points }: { points: PriceHistoryPoint[] }) {
  const sparse = points.length < 10;
  const data = points
    .slice()
    .sort((a, b) => (a.date < b.date ? -1 : 1))
    .map((p) => ({ date: p.date, modal: p.modalPrice }));

  if (data.length === 0) {
    return (
      <div className="h-72 flex items-center justify-center text-sm text-neutral-500">
        No price history available.
      </div>
    );
  }

  return (
    <div className="h-72 w-full">
      <ResponsiveContainer>
        <LineChart data={data} margin={{ top: 8, right: 16, bottom: 8, left: 8 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="#e5e5e5" />
          <XAxis
            dataKey="date"
            tickFormatter={(s: string) => formatDate(s)}
            stroke="#737373"
            fontSize={11}
            minTickGap={32}
          />
          <YAxis
            stroke="#737373"
            fontSize={11}
            tickFormatter={(n: number) => `₹${n.toLocaleString("en-IN")}`}
            width={80}
          />
          <Tooltip
            labelFormatter={(s) => formatDate(String(s))}
            formatter={(v) => [formatINR(Number(v)), "Modal"]}
          />
          <Line
            type={sparse ? "linear" : "monotone"}
            dataKey="modal"
            stroke="#171717"
            strokeWidth={2}
            dot={sparse ? { r: 3, fill: "#171717" } : false}
            activeDot={{ r: 4 }}
            connectNulls={false}
          />
        </LineChart>
      </ResponsiveContainer>
      {sparse ? (
        <p className="text-xs text-neutral-500 mt-1">
          Sparse data — gaps reflect days/weeks the market did not report.
        </p>
      ) : null}
    </div>
  );
}
