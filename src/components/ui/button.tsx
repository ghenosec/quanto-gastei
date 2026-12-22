import { cva, type VariantProps } from "class-variance-authority";
import Link from "next/link";
import type { ComponentProps } from "react";
import { cn } from "@/lib/cn";

export const buttonStyles = cva(
  "inline-flex items-center justify-center gap-3 rounded-control px-5 text-center font-semibold transition-colors select-none disabled:opacity-60 disabled:pointer-events-none [&_svg]:size-6 [&_svg]:shrink-0",
  {
    variants: {
      variant: {
        /** Só para adicionar e salvar. */
        accent: "bg-accent text-on-accent hover:bg-accent-hover active:bg-accent-hover",
        primary: "bg-brand text-on-brand hover:bg-brand-hover active:bg-brand-hover",
        secondary:
          "border-2 border-line-strong bg-surface text-ink hover:bg-surface-soft active:bg-surface-soft",
        danger: "bg-danger text-on-danger hover:bg-danger-hover active:bg-danger-hover",
        dangerOutline:
          "border-2 border-danger bg-surface text-danger hover:bg-danger-soft active:bg-danger-soft",
        quiet: "text-brand-text underline underline-offset-4 hover:bg-surface-soft active:bg-surface-soft",
      },
      size: {
        large: "min-h-16 py-3 text-lead",
        medium: "min-h-14 py-2 text-body",
      },
      full: { true: "w-full" },
    },
    defaultVariants: { variant: "secondary", size: "medium" },
  },
);

type Variants = VariantProps<typeof buttonStyles>;

export function Button({ variant, size, full, className, type = "button", ...props }: ComponentProps<"button"> & Variants) {
  return <button type={type} className={cn(buttonStyles({ variant, size, full }), className)} {...props} />;
}

export function ButtonLink({ variant, size, full, className, ...props }: ComponentProps<typeof Link> & Variants) {
  return <Link className={cn(buttonStyles({ variant, size, full }), className)} {...props} />;
}
