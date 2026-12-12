import Link from "next/link";
import { slugPattern } from "@/sanity/editorial";
import type { ServiceLink } from "@/sanity/service-types";

export default function ServiceLinks({ services, className = "mt-6", variant = "default" }: {
  services?: ServiceLink[];
  className?: string;
  variant?: "default" | "portfolio" | "equipment";
}) {
  const links = [...new Map((services ?? []).filter(({ anchor, title }) => slugPattern.test(anchor) && title)
    .map((service) => [service.anchor, service])).values()];
  if (!links.length) return null;
  return <section aria-label="Servicii asociate" className={className}>
    <h2 className="text-sm font-medium text-white">Servicii asociate</h2>
    <ul className="mt-2 flex flex-wrap gap-2">
      {links.map(({ anchor, title }) => <li key={anchor}>
        <Link href={`/servicii#${anchor}`}
          className={`group inline-flex min-h-9 items-center gap-2 border border-white/10 bg-white/5 text-sm transition hover:bg-white/10 active:bg-white/10 focus-visible:bg-white/10 focus-visible:outline-2 focus-visible:outline-offset-2 ${variant === "equipment"
            ? "text-zinc-300 hover:border-brand hover:text-brand active:border-brand active:text-brand focus-visible:border-brand focus-visible:text-brand focus-visible:outline-brand"
            : "text-white/85 hover:border-brand hover:text-brand active:border-brand active:text-brand focus-visible:border-brand focus-visible:text-brand focus-visible:outline-brand"} ${variant === "portfolio"
            ? "rounded-md px-4 py-2"
            : "rounded-full px-3 py-1.5"}`}>
          <span>{title}</span>
          <span aria-hidden="true" className="shrink-0 text-xs text-current transition-transform group-hover:translate-x-0.5 motion-reduce:transition-none">→</span>
        </Link>
      </li>)}
    </ul>
  </section>;
}
