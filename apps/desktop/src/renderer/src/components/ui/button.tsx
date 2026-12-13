import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { Slot } from "radix-ui";
import { cn } from "@/lib/utils";

const buttonVariants = cva(
  "group/btn inline-flex shrink-0 cursor-pointer items-center justify-center gap-2 rounded-xl text-sm font-medium whitespace-nowrap [transition:transform_180ms_cubic-bezier(0.22,1,0.36,1),color_160ms_ease,background_color_180ms_ease,border-color_180ms_ease,box-shadow_220ms_ease,filter_180ms_ease,opacity_160ms_ease] hover:-translate-y-[2px] active:translate-y-0 active:scale-[0.97] outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50 disabled:pointer-events-none disabled:opacity-45 aria-invalid:border-destructive aria-invalid:ring-destructive/20 dark:aria-invalid:ring-destructive/40 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg]:[transition:transform_180ms_cubic-bezier(0.22,1,0.36,1),color_160ms_ease] group-hover/btn:[&_svg]:scale-110 [&_svg:not([class*='size-'])]:size-4",
  {
    variants: {
      variant: {
        default:
          "vaani-btn-sheen border border-white/25 [background:linear-gradient(180deg,var(--accent-light)_0%,var(--accent)_52%,var(--accent-dark)_100%)] text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.35),0_8px_20px_-6px_var(--accent-glow)] hover:brightness-110 hover:shadow-[inset_0_1px_0_rgba(255,255,255,0.48),0_14px_28px_-6px_var(--accent-glow)] disabled:[background:none] disabled:bg-[var(--surface-2)]/70 disabled:text-[var(--text)]/45 disabled:border-[var(--border-subtle)] disabled:shadow-none",
        destructive:
          "vaani-btn-sheen border border-white/20 bg-gradient-to-b from-amber-500 to-rose-600 text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.3),0_6px_18px_-6px_var(--danger-soft)] hover:brightness-110 hover:shadow-[0_12px_26px_-6px_var(--danger-soft)]",
        outline:
          "vaani-btn-sheen border border-[var(--border-subtle)] bg-gradient-to-b from-[var(--surface-2)]/95 to-[var(--surface)]/92 text-[var(--text)] shadow-[inset_0_1px_0_rgba(255,255,255,0.12),0_3px_10px_-4px_rgba(0,0,0,0.42)] hover:border-[var(--accent)]/80 hover:from-[var(--surface-2)] hover:to-[var(--surface-2)]/95 hover:shadow-[inset_0_1px_0_rgba(255,255,255,0.22),0_10px_24px_-6px_var(--accent-soft)] hover:[&_svg]:text-[var(--accent)]",
        secondary:
          "vaani-btn-sheen border border-[var(--border-subtle)] bg-[var(--surface-2)]/90 text-[var(--text)] shadow-[inset_0_1px_0_rgba(255,255,255,0.08)] hover:border-[var(--accent)]/60 hover:bg-[var(--accent-soft)]/70 hover:shadow-[0_8px_20px_-6px_var(--accent-soft)]",
        ghost:
          "vaani-btn-sheen text-[var(--muted)] hover:bg-[var(--surface-2)]/85 hover:text-[var(--text)] hover:shadow-[inset_0_0_0_1px_var(--border-subtle),0_6px_16px_-6px_var(--accent-soft)] hover:[&_svg]:text-[var(--accent)]",
        link: "text-primary underline-offset-4 hover:underline",
      },
      size: {
        default: "h-9 px-4 py-2 has-[>svg]:px-3",
        xs: "h-7 gap-1.5 rounded-md px-2.5 text-xs has-[>svg]:px-2 [&_svg:not([class*='size-'])]:size-3.5",
        sm: "h-8 gap-1.5 rounded-lg px-3 text-xs has-[>svg]:px-2.5",
        lg: "h-10 rounded-lg px-6 has-[>svg]:px-4",
        icon: "size-9",
        "icon-xs": "size-7 rounded-md [&_svg:not([class*='size-'])]:size-3.5",
        "icon-sm": "size-8",
        "icon-lg": "size-10",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  }
);

function Button({
  className,
  variant = "default",
  size = "default",
  asChild = false,
  ...props
}: React.ComponentProps<"button"> &
  VariantProps<typeof buttonVariants> & {
    asChild?: boolean;
  }) {
  const Comp = asChild ? Slot.Root : "button";

  return (
    <Comp
      data-slot="button"
      data-variant={variant}
      data-size={size}
      className={cn(buttonVariants({ variant, size, className }))}
      {...props}
    />
  );
}

export { Button, buttonVariants };
