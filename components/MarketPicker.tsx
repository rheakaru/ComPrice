"use client";
import * as React from "react";
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "cmdk";
import { Popover, PopoverContent, PopoverTrigger } from "./ui/popover";
import { Button } from "./ui/button";
import { ChevronDown } from "lucide-react";
import { MarketSummary } from "@/types/domain";
import { cn } from "@/lib/utils";

export function MarketPicker({
  markets,
  value,
  onChange,
}: {
  markets: MarketSummary[];
  value: string | null;
  onChange: (id: string) => void;
}) {
  const [open, setOpen] = React.useState(false);
  const selected = markets.find((m) => m.id === value);

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button variant="outline" className="min-w-[260px] justify-between">
          {selected ? (
            <span className="truncate">
              {selected.name}{" "}
              <span className="text-neutral-500 text-xs">
                · {selected.district}, {selected.state}
              </span>
            </span>
          ) : (
            <span className="text-neutral-500">Pick a market</span>
          )}
          <ChevronDown className="h-4 w-4 opacity-60 shrink-0" />
        </Button>
      </PopoverTrigger>
      <PopoverContent className="p-0 w-[360px]">
        <Command className="rounded-md">
          <CommandInput
            placeholder="Search markets, districts, states…"
            className="w-full px-3 py-2 text-sm border-b border-neutral-200 outline-none"
          />
          <CommandList className="max-h-80 overflow-y-auto p-1">
            <CommandEmpty className="px-3 py-4 text-sm text-neutral-500">
              No matches. Markets only appear here once they&apos;ve loaded in Market Comp at
              least once.
            </CommandEmpty>
            <CommandGroup>
              {markets.map((m) => (
                <CommandItem
                  key={m.id}
                  value={`${m.name} ${m.district} ${m.state}`}
                  onSelect={() => {
                    onChange(m.id);
                    setOpen(false);
                  }}
                  className={cn(
                    "flex flex-col items-start gap-0.5 px-3 py-2 text-sm rounded cursor-pointer",
                    "data-[selected=true]:bg-neutral-100",
                  )}
                >
                  <span className="font-medium">{m.name}</span>
                  <span className="text-xs text-neutral-500">
                    {m.district}, {m.state}
                  </span>
                </CommandItem>
              ))}
            </CommandGroup>
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
}
