"use client";
import { Logo } from "./Logo";
import { Nav } from "./Nav";
import { Button } from "./ui/button";
import { useAuth } from "./AuthProvider";
import { formatDate } from "@/lib/utils";

export function TopBar({ children }: { children?: React.ReactNode }) {
  const { user, signOut } = useAuth();
  const todayIso = new Date().toISOString().slice(0, 10);
  const today = new Date(todayIso + "T00:00:00");
  const weekday = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"][today.getDay()];
  return (
    <header className="border-b border-neutral-200 bg-white">
      <div className="mx-auto max-w-7xl px-6 py-4 flex items-center justify-between gap-4">
        <div className="flex items-center gap-6">
          <Logo />
          <Nav />
          <span className="hidden lg:inline text-xs font-mono text-neutral-500">
            {weekday}, {formatDate(todayIso)}
          </span>
        </div>
        <div className="flex items-center gap-3">
          {children}
          {user ? (
            <Button variant="ghost" onClick={signOut} className="text-xs">
              Sign out
            </Button>
          ) : null}
        </div>
      </div>
    </header>
  );
}
