import Link from "next/link";
import type { ComponentProps, ReactNode } from "react";

type Variant = "primary" | "secondary" | "ghost" | "danger";
type Size = "sm" | "md" | "lg";

type Common = {
  variant?: Variant;
  size?: Size;
  loading?: boolean;
  /** Ocupa todo el ancho disponible. */
  block?: boolean;
  icon?: ReactNode;
  className?: string;
  children?: ReactNode;
};

/**
 * Botón con relieve. Con `href` se pinta como <Link> (acepta `transitionTypes`).
 *   <Button onClick={...}>Guardar</Button>
 *   <Button variant="secondary" href="/nuevo" icon={<IconPlus />}>Nuevo</Button>
 */
export function Button(
  props: Common &
    (({ href?: undefined } & Omit<ComponentProps<"button">, keyof Common>) |
      ({ href: string } & Omit<ComponentProps<typeof Link>, keyof Common | "href">)),
) {
  const { variant = "primary", size = "md", loading, block, icon, className = "", children, ...rest } = props;
  const cls = `btn ${block ? "w-full" : ""} ${className}`;
  const inner = (
    <>
      <span className="btn-label inline-flex items-center gap-2">
        {icon ? <span className="text-[1.15em] -ml-0.5 inline-flex">{icon}</span> : null}
        {children}
      </span>
      {loading ? <span className="btn-spinner" aria-hidden /> : null}
    </>
  );
  if ("href" in rest && rest.href !== undefined) {
    const { href, ...linkRest } = rest as { href: string } & Omit<ComponentProps<typeof Link>, "href">;
    return (
      <Link href={href} className={cls} data-variant={variant} data-size={size} {...linkRest}>
        {inner}
      </Link>
    );
  }
  const btnRest = rest as ComponentProps<"button">;
  return (
    <button
      type="button"
      className={cls}
      data-variant={variant}
      data-size={size}
      data-loading={loading ? "" : undefined}
      aria-busy={loading || undefined}
      {...btnRest}
      disabled={btnRest.disabled || loading}
    >
      {inner}
    </button>
  );
}
