import { logout } from "@/actions/auth";
import { NavLinks, type NavIconName } from "@/components/NavLinks";

export function AppShell({
  space,
  userName,
  roleLabel,
  nav,
  children,
}: {
  space: string;
  userName: string;
  roleLabel: string;
  nav: { href: string; label: string; icon: NavIconName }[];
  children: React.ReactNode;
}) {
  return (
    <div className="mx-auto grid min-h-screen max-w-7xl gap-4 p-3 md:grid-cols-[16rem_1fr] md:p-5">
      <aside className="rounded-[28px] glass p-4 md:sticky md:top-5 md:h-[calc(100vh-2.5rem)] md:overflow-y-auto">
        <div className="mb-4 flex items-center gap-3">
          <span className="grid h-10 w-10 place-items-center rounded-full bg-brand font-bold text-black">CE</span>
          <div className="leading-tight">
            <p className="font-semibold">CLEANOL ECO SERVICE</p>
            <p className="text-xs text-white/50">{space}</p>
          </div>
        </div>
        <NavLinks items={nav} />
        <div className="mt-4 border-t border-white/10 pt-4 text-sm md:mt-8">
          <p className="font-medium">{userName || "Utilisateur"}</p>
          <p className="text-white/50">{roleLabel}</p>
          <form action={logout} className="mt-3">
            <button className="press rounded-full bg-white/10 px-4 py-2 text-sm hover:bg-white/15">
              Se déconnecter
            </button>
          </form>
        </div>
      </aside>
      <main className="min-w-0 pb-10">{children}</main>
    </div>
  );
}
