import { AdminShell } from "@/components/admin/shell";
import { SettingsForm } from "@/components/admin/settings-form";
import { requireAdmin } from "@/lib/admin";
import { getFund } from "@/lib/fund";

export default async function FundDetails() {
  await requireAdmin();
  return (
    <AdminShell title="Údaje fondu">
      <SettingsForm settings={await getFund()} hasEnvAccount={Boolean(process.env.BANK_IBAN)} />
    </AdminShell>
  );
}
