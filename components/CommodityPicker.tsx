"use client";
import * as React from "react";
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "cmdk";
import { Popover, PopoverContent, PopoverTrigger } from "./ui/popover";
import { Button } from "./ui/button";
import { ChevronDown } from "lucide-react";
import { CommodityDoc } from "@/types/domain";
import { cn } from "@/lib/utils";

export function CommodityPicker({
  commodities,
  value,
  onChange,
}: {
  commodities: CommodityDoc[];
  value: string;
  onChange: (id: string) => void;
}) {
  const [open, setOpen] = React.useState(false);
  const selected = commodities.find((c) => c.id === value);

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button variant="outline" className="min-w-[200px] justify-between">
          <span className="flex items-center gap-2">
            {selected ? (
              <>
                <span>{selected.icon_emoji}</span>
                <span>{selected.name}</span>
              </>
            ) : (
              <span className="text-neutral-500">Pick a commodity</span>
            )}
          </span>
          <ChevronDown className="h-4 w-4 opacity-60" />
        </Button>
      </PopoverTrigger>
      <PopoverContent className="p-0 w-[280px]">
        <Command className="rounded-md">
          <CommandInput
            placeholder="Search commodities…"
            className="w-full px-3 py-2 text-sm border-b border-neutral-200 outline-none"
          />
          <CommandList className="max-h-72 overflow-y-auto p-1">
            <CommandEmpty className="px-3 py-4 text-sm text-neutral-500">
              No matches.
            </CommandEmpty>
            <CommandGroup>
              {commodities.map((c) => (
                <CommandItem
                  key={c.id}
                  value={`${c.name} ${c.aliases.join(" ")}`}
                  onSelect={() => {
                    onChange(c.id);
                    setOpen(false);
                  }}
                  className={cn(
                    "flex items-center gap-2 px-3 py-1.5 text-sm rounded cursor-pointer",
                    "data-[selected=true]:bg-neutral-100",
                  )}
                >
                  <span>{c.icon_emoji}</span>
                  <span>{c.name}</span>
                </CommandItem>
              ))}
            </CommandGroup>
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
}
