import { type ClassValue, clsx } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatINR(n: number): string {
  return `₹${n.toLocaleString("en-IN")}`;
}

// "26 Apr 2026" — no leading zero, three-letter month, four-digit year.
export function formatDate(iso: string): string {
  if (!iso) return "—";
  const d = new Date(iso + "T00:00:00");
  if (Number.isNaN(d.getTime())) return iso;
  const day = d.getDate();
  const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  return `${day} ${months[d.getMonth()]} ${d.getFullYear()}`;
}

export function relativeDays(iso: string): { label: string; days: number } {
  if (!iso) return { label: "—", days: Infinity };
  const then = new Date(iso + "T00:00:00").getTime();
  const now = Date.now();
  const days = Math.floor((now - then) / (1000 * 60 * 60 * 24));
  if (days <= 0) return { label: "Today", days: 0 };
  if (days === 1) return { label: "Yesterday", days };
  return { label: `${days} days ago`, days };
}

export function freshnessTone(days: number): "fresh" | "ok" | "stale" {
  if (days < 3) return "fresh";
  if (days <= 7) return "ok";
  return "stale";
}
