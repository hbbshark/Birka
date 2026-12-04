import { createElement, type ComponentPropsWithoutRef, type CSSProperties, type ElementType } from "react";

type GlassSurfaceProps<T extends ElementType> = {
  as?: T;
  className?: string;
  style?: CSSProperties;
} & Omit<ComponentPropsWithoutRef<T>, "as" | "className" | "style">;

/** Shared glass material; the caller owns shape, layout and semantics. */
export function GlassSurface<T extends ElementType = "div">({
  as,
  className,
  style,
  ...props
}: GlassSurfaceProps<T>) {
  return createElement(as ?? "div", {
    ...props,
    className: ["glass-surface", className].filter(Boolean).join(" "),
    // Keep the token reference through the CSS loader, which drops this
    // declaration from the stylesheet in the current Turbopack setup.
    style: {
      ...style,
      backdropFilter: "var(--glass-filter)",
      WebkitBackdropFilter: "var(--glass-filter)",
    },
  });
}
