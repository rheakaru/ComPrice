"use client";
import * as React from "react";
import { cn } from "@/lib/utils";

type Variant = "default" | "ghost" | "outline";

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
}

const styles: Record<Variant, string> = {
  default: "bg-neutral-900 text-white hover:bg-neutral-800",
  ghost: "bg-transparent hover:bg-neutral-100 text-neutral-900",
  outline: "border border-neutral-300 bg-white hover:bg-neutral-50 text-neutral-900",
};

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant = "default", ...props }, ref) => (
    <button
      ref={ref}
      className={cn(
        "inline-flex items-center justify-center rounded-md px-3 py-2 text-sm font-medium transition-colors focus:outline-none focus:ring-2 focus:ring-neutral-400 disabled:opacity-50",
        styles[variant],
        className,
      )}
      {...props}
    />
  ),
);
Button.displayName = "Button";
