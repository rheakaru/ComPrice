"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";
import { useMe } from "./useMe";

interface Tab {
  href: string;
  label: string;
  match: (p: string) => boolean;
  adminOnly?: boolean;
}

const tabs: Tab[] = [
  { href: "/", label: "Market Comp", match: (p) => p === "/" || p.startsWith("/market/") },
  { href: "/basket", label: "Basket", match: (p) => p.startsWith("/basket") },
  { href: "/admin/kmv-mapping", label: "Admin", match: (p) => p.startsWith("/admin"), adminOnly: true },
];

export function Nav() {
  const pathname = usePathname() || "/";
  const { isAdmin } = useMe();
  return (
    <nav className="flex items-center gap-1">
      {tabs.filter((t) => !t.adminOnly || isAdmin).map((t) => {
        const active = t.match(pathname);
        return (
          <Link
            key={t.href}
            href={t.href}
            className={cn(
              "px-3 py-1.5 text-sm rounded-md transition-colors",
              active
                ? "bg-neutral-900 text-white"
                : "text-neutral-600 hover:bg-neutral-100 hover:text-neutral-900",
            )}
          >
            {t.label}
          </Link>
        );
      })}
    </nav>
  );
}
