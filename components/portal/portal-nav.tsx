"use client";

import { Home, Receipt, ShoppingCart } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";

import { cn } from "@/lib/format";

const ITEMS = [
  { label: "Beranda", href: "/portal", exact: true, icon: Home },
  { label: "Belanja", href: "/portal/catalog", exact: false, icon: ShoppingCart },
  { label: "Pesanan saya", href: "/portal/orders", exact: false, icon: Receipt },
] as const;

/** Navigasi portal pelanggan (Tahap 3). */
export function PortalNav() {
  const pathname = usePathname();

  return (
    <nav className="flex gap-1 overflow-x-auto">
      {ITEMS.map((item) => {
        const active = item.exact ? pathname === item.href : pathname.startsWith(item.href);
        const Icon = item.icon;
        return (
          <Link
            key={item.href}
            href={item.href}
            className={cn(
              "inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg px-3 py-1.5 text-xs font-semibold transition",
              active ? "bg-white text-brand-800 shadow-sm" : "text-brand-800/80 hover:bg-white/70",
            )}
          >
            <Icon className="h-3.5 w-3.5" /> {item.label}
          </Link>
        );
      })}
    </nav>
  );
}
