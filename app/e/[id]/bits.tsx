import type { ReactNode } from "react";

export function SectionHeading({
  title,
  count,
  aside,
  className = "",
  id,
}: {
  title: string;
  count?: number;
  aside?: ReactNode;
  className?: string;
  id?: string;
}) {
  return (
    <div className={`mb-3 flex items-end justify-between gap-3 ${className}`}>
      <h2 id={id} className="display text-[22px] leading-none">
        {title}
        {count != null ? <span className="tnum text-muted"> · {count}</span> : null}
      </h2>
      {aside}
    </div>
  );
}

export function Eyebrow({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <div className={`text-[11px] font-bold uppercase tracking-[0.16em] text-muted ${className}`}>{children}</div>;
}
