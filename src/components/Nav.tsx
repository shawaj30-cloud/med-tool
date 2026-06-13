"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const links = [
  { href: "/", label: "Dashboard" },
  { href: "/content", label: "Content Library" },
  { href: "/rotations", label: "Rotations" },
  { href: "/check-in", label: "Check-in" },
  { href: "/mistakes", label: "Mistake Log" },
  { href: "/analytics", label: "Analytics" },
  { href: "/study-aids", label: "Study Aids" },
  { href: "/anki", label: "Anki" },
  { href: "/rubrics", label: "Rubrics" },
  { href: "/osce", label: "OSCE" },
  { href: "/settings", label: "Settings" },
];

export function Nav() {
  const pathname = usePathname();
  return (
    <header className="border-b border-[var(--border)] bg-white sticky top-0 z-50">
      <div className="max-w-6xl mx-auto px-4 flex items-center gap-6 h-14 overflow-x-auto">
        <Link href="/" className="font-bold text-[var(--primary)] whitespace-nowrap">
          Med Study
        </Link>
        <nav className="flex gap-1">
          {links.map((l) => (
            <Link
              key={l.href}
              href={l.href}
              className={`px-3 py-1.5 rounded-md text-sm whitespace-nowrap ${
                pathname === l.href || (l.href !== "/" && pathname.startsWith(l.href))
                  ? "bg-[var(--accent)] text-[var(--primary-dark)] font-medium"
                  : "text-[var(--muted)] hover:text-[var(--foreground)]"
              }`}
            >
              {l.label}
            </Link>
          ))}
        </nav>
      </div>
    </header>
  );
}
