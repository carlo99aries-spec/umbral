"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const TABS = [
  { href: "/", label: "Feed" },
  { href: "/cerca", label: "Cerca" },
  { href: "/alertas", label: "Alertas" },
  { href: "/perfil", label: "Perfil" },
];

/** Glass bottom tab bar with a cyan active state. */
export function BottomNav() {
  const pathname = usePathname();

  return (
    <nav className="fixed inset-x-0 bottom-0 z-40 mx-auto w-full max-w-[560px] px-2 pb-2">
      <div className="flex justify-around rounded-t-3xl border border-white/40 bg-white/30 px-2 pb-4 pt-2 shadow-[0_-6px_24px_rgba(20,40,100,.18)] backdrop-blur-2xl">
        {TABS.map((tab) => {
          const active =
            tab.href === "/" ? pathname === "/" : pathname.startsWith(tab.href);
          return (
            <Link
              key={tab.href}
              href={tab.href}
              aria-current={active ? "page" : undefined}
              className={`grid min-h-12 min-w-[72px] place-items-center rounded-2xl text-sm transition ${
                active
                  ? "bg-[#35bdf2]/80 font-extrabold text-[#06263a]"
                  : "font-bold text-[#234967] hover:text-[#06263a]"
              }`}
            >
              {tab.label}
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
