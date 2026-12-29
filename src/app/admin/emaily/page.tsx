import { notFound } from "next/navigation";
import { AdminShell } from "@/components/admin/shell";
import { requireAdmin } from "@/lib/admin";
import { outbox } from "@/lib/email";
import { isDemo } from "@/lib/env";

export default async function TestEmails() {
  await requireAdmin();
  if (!isDemo) notFound();
  const mails = outbox();
  return (
    <AdminShell title="Testovací e-maily">
      <p className="text-body">V testovací verzi se nic neodesílá. Tady vidíte, co by dárci přišlo.</p>
      {mails.length === 0 && <p>Zatím nic. Pošlete na webu zkušební dar.</p>}
      {mails.map((m) => (
        <article key={m.at} className="rounded-card border border-line">
          <div className="border-b border-line bg-soft px-4 py-3 text-sm">
            <p>Komu: {m.to}</p>
            <h2 className="text-base">{m.subject}</h2>
          </div>
          <iframe sandbox="" srcDoc={m.html} title={`E-mail: ${m.subject}`} className="h-[440px] w-full" />
        </article>
      ))}
    </AdminShell>
  );
}
