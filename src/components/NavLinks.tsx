"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

export type NavIconName =
  | "overview"
  | "clients"
  | "subscriptions"
  | "payments"
  | "collections"
  | "vehicles"
  | "expenses"
  | "recycling"
  | "complaints"
  | "users";

const ICON_PATHS: Record<NavIconName, string> = {
  overview: "M3 3h8v8H3zM13 3h8v5h-8zM13 10h8v11h-8zM3 13h8v8H3z",
  clients: "M16 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2M10 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8ZM20 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75",
  subscriptions: "M4 5h16v14H4zM8 9h8M8 13h5M8 17h3",
  payments: "M12 2v20M17 5H9.5a3.5 3.5 0 0 0 0 7H14a3 3 0 0 1 0 6H6",
  collections: "M3 7h11v10H3zM14 10h4l3 3v4h-7zM7 20a2 2 0 1 0 0-4 2 2 0 0 0 0 4ZM18 20a2 2 0 1 0 0-4 2 2 0 0 0 0 4Z",
  vehicles: "M12 3v3M5 6l2 2M3 12h3M19 12h2M17 8l2-2M7 17l-2 2M17 17l2 2M12 13l-5 5M12 13l5 5M12 13V7",
  expenses: "M4 19V5M4 19h17M8 15l3-4 3 2 5-7",
  recycling: "M20 7h-5l2.5-3M4 17h5l-2.5 3M19.5 7A8 8 0 0 0 5 5M4.5 17A8 8 0 0 0 19 19",
  complaints: "M4 5h16v12H8l-4 4zM8 9h8M8 13h5",
  users: "M16 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2M10 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8ZM19 8v6M22 11h-6",
};

export function NavLinks({
  items,
}: {
  items: { href: string; label: string; icon: NavIconName }[];
}) {
  const pathname = usePathname();
  return (
    <nav aria-label="Navigation" className="flex gap-2 overflow-x-auto pb-1 md:flex-col md:overflow-visible">
      {items.map((item) => {
        const root = items[0]?.href;
        const active = item.href === root ? pathname === root : pathname.startsWith(item.href);
        return (
          <Link
            key={item.href}
            href={item.href}
            aria-current={active ? "page" : undefined}
            className={`press flex items-center gap-2 whitespace-nowrap rounded-full px-4 py-2 text-sm font-medium md:rounded-2xl ${
              active ? "bg-brand text-black" : "text-white/70 hover:bg-white/10"
            }`}
          >
            <svg
              viewBox="0 0 24 24"
              className="h-4 w-4 shrink-0"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.8"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d={ICON_PATHS[item.icon]} />
            </svg>
            {item.label}
          </Link>
        );
      })}
    </nav>
  );
}
