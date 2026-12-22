import { CircleAlert, CircleCheck, Info, TriangleAlert } from "lucide-react";
import type { ReactNode } from "react";
import { cn } from "@/lib/cn";

const TONES = {
  info: { style: "bg-surface-soft text-ink", icon: Info },
  success: { style: "bg-success-soft text-success", icon: CircleCheck },
  warning: { style: "bg-warning-soft text-warning", icon: TriangleAlert },
  error: { style: "bg-danger-soft text-danger", icon: CircleAlert },
};

export function Notice({
  tone = "info",
  title,
  children,
  className,
}: {
  tone?: keyof typeof TONES;
  title?: string;
  children?: ReactNode;
  className?: string;
}) {
  const { style, icon: Icon } = TONES[tone];
  return (
    <div role={tone === "error" ? "alert" : undefined} className={cn("flex gap-3 rounded-control p-4", style, className)}>
      <Icon aria-hidden className="mt-0.5 size-6 shrink-0" />
      <div className="min-w-0 space-y-1">
        {title && <p className="font-bold">{title}</p>}
        {children}
      </div>
    </div>
  );
}
