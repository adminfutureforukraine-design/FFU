import Link from "next/link";
import { signOut } from "@/app/admin/actions";
import { requireAdmin } from "@/lib/admin";
import { isDemo } from "@/lib/env";

/** Obal každé stránky administrace. Zároveň kontroluje přihlášení. */
export async function AdminShell({ title, action, children }: { title: string; action?: React.ReactNode; children: React.ReactNode }) {
  const admin = await requireAdmin();
  return (
    <>
      <header className="border-b border-line bg-soft">
        {isDemo && <p className="bg-test px-4 py-2 text-center text-sm font-medium">Testovací verze. Změny zmizí, když vypnete server.</p>}
        <div className="wrap flex flex-wrap items-center gap-x-6 gap-y-1 py-3 text-[15px] [&_a]:py-2">
          <Link href="/admin" className="font-bold">Administrace</Link>
          <nav aria-label="Administrace" className="flex flex-1 flex-wrap gap-x-5">
            <Link href="/admin">Sbírky</Link>
            <Link href="/admin/uspechy">Úspěchy</Link>
            <Link href="/admin/udaje">Údaje fondu</Link>
            <Link href="/admin/dary">Dary</Link>
            <Link href="/admin/obchod">E-shop</Link>
            <Link href="/admin/objednavky">Objednávky</Link>
            {isDemo && <Link href="/admin/emaily">Testovací e-maily</Link>}
            <Link href="/cs">Zobrazit web</Link>
          </nav>
          <span className="text-sm text-muted">{admin.email}</span>
          {!isDemo && <form action={signOut}><button className="link text-sm">Odhlásit</button></form>}
        </div>
      </header>
      <main className="wrap flex flex-col gap-6 py-8 pb-20">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <h1 className="text-3xl">{title}</h1>
          {action}
        </div>
        {children}
      </main>
    </>
  );
}
