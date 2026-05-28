"use client";
import * as React from "react";
import * as RP from "@radix-ui/react-popover";
import { cn } from "@/lib/utils";

export const Popover = RP.Root;
export const PopoverTrigger = RP.Trigger;

export const PopoverContent = React.forwardRef<
  React.ElementRef<typeof RP.Content>,
  React.ComponentPropsWithoutRef<typeof RP.Content>
>(({ className, align = "start", sideOffset = 4, ...props }, ref) => (
  <RP.Portal>
    <RP.Content
      ref={ref}
      align={align}
      sideOffset={sideOffset}
      className={cn(
        "z-50 w-72 rounded-md border border-neutral-200 bg-white shadow-lg outline-none",
        className,
      )}
      {...props}
    />
  </RP.Portal>
));
PopoverContent.displayName = "PopoverContent";
