import type { PGlite } from "@electric-sql/pglite";
import { beforeEach, describe, expect, it } from "vitest";
import { createLocalDb, localRpc } from "@/lib/db/local";
import type { Achievement, AdminDonation, AdminProject, PaidDonation, ProjectDetail, Rpc, Settings } from "@/lib/db/types";

let pg: PGlite;
let rpc: Rpc;
const slug = "rehabilitace-vojaku";

beforeEach(async () => {
  pg = await createLocalDb();
  rpc = localRpc(pg);
});

const project = () => rpc<ProjectDetail>("public_project", { p_slug: slug });
const donate = async (over = {}) =>
  (
    await rpc<{ id: string }>("create_donation", {
      p: { slug, email: "Dana@Example.com", name: "Dana", locale: "cs", amount: 30000, currency: "CZK", provider: "demo", ...over },
    })
  ).id;
const pay = (id: string, ref = "ref_1", czk = 30000) =>
  rpc<PaidDonation | null>("mark_donation_paid", { p_id: id, p_ref: ref, p_amount_czk: czk });

describe("dary", () => {
  it("nezaplacený dar částku sbírky nezmění", async () => {
    const before = await project();
    await donate();
    expect(await project()).toEqual(before);
  });

  it("zaplacený dar se přičte přesně jednou, i když zpráva o platbě přijde dvakrát", async () => {
    const before = await project();
    const id = await donate();
    expect((await pay(id))?.email).toBe("dana@example.com");
    expect(await pay(id)).toBeNull();
    const after = await project();
    expect(after.raised - before.raised).toBe(30000);
    expect(after.donors - before.donors).toBe(1);
  });

  it("u eur se přičte skutečná částka v Kč", async () => {
    const before = await project();
    await pay(await donate({ amount: 1000, currency: "EUR" }), "ref_eur", 24731);
    expect((await project()).raised - before.raised).toBe(24731);
  });

  it("druhý dar stejného dárce zvýší počet darů a jednou daný souhlas zůstane", async () => {
    await pay(await donate({ consent: true }), "a");
    expect((await pay(await donate({ email: "dana@example.com" }), "b"))?.donationCount).toBe(2);
    const { rows } = await pg.query("select email_consent, total_donated_czk::int as t from donors where email = 'dana@example.com'");
    expect(rows).toEqual([{ email_consent: true, t: 60000 }]);
  });

  it("částečné i úplné vrácení částku zase odečte", async () => {
    const before = await project();
    await pay(await donate(), "r");
    await rpc("mark_donation_refunded", { p_ref: "r", p_refunded: 10000, p_total: 30000 });
    expect((await project()).raised - before.raised).toBe(20000);
    await rpc("mark_donation_refunded", { p_ref: "r", p_refunded: 30000, p_total: 30000 });
    expect((await project()).raised).toBe(before.raised);
    expect((await project()).donors).toBe(before.donors);
  });

  it("na koncept ani dokončenou sbírku nejde přispět", async () => {
    await expect(donate({ slug: "ukazka-koncept" })).rejects.toThrow("project_not_active");
    await expect(donate({ slug: "ukazka-dokoncena" })).rejects.toThrow("project_not_active");
  });
});

describe("soukromí a oprávnění", () => {
  it("veřejný detail neobsahuje e-mail a anonymního dárce nejmenuje", async () => {
    await pay(await donate({ anonymous: true, name: "Tajná Osoba" }));
    const text = JSON.stringify(await project());
    expect(text).not.toContain("@");
    expect(text).not.toContain("Tajná Osoba");
  });

  it("koncept není veřejně vidět", async () => {
    expect(await rpc("public_project", { p_slug: "ukazka-koncept" })).toBeNull();
    expect(JSON.stringify(await rpc("public_projects"))).not.toContain("ukazka-koncept");
  });

  it.each(["anon", "authenticated"])("role %s smí jen veřejné čtení", async (role) => {
    await pg.exec(`set role ${role}`);
    expect(await rpc<unknown[]>("public_projects")).toHaveLength(5);
    for (const table of ["projects", "donors", "donations", "admins", "project_updates", "exchange_rates", "settings", "achievements", "products", "orders"]) {
      await expect(pg.query(`select * from ${table}`)).rejects.toThrow("permission denied");
    }
    const { rows } = await pg.query<{ proname: string }>(
      `select proname from pg_proc where pronamespace = 'public'::regnamespace
       and has_function_privilege('${role}', oid, 'execute') order by 1`,
    );
    expect(rows.map((r) => r.proname)).toEqual(["current_rate", "public_achievements", "public_product", "public_products", "public_project", "public_projects", "public_settings", "public_stats"]);
  });

  it("server (service_role) projde celým tokem", async () => {
    await pg.exec("set role service_role");
    await pay(await donate());
    expect((await rpc<AdminDonation[]>("admin_donations"))[0].status).toBe("paid");
  });
});

describe("obsah z administrace", () => {
  const projectId = async (s: string) => (await pg.query<{ id: string }>("select id from projects where slug = $1", [s])).rows[0].id;

  it("uložené údaje fondu se hned ukážou veřejně", async () => {
    const before = await rpc<Settings>("public_settings");
    expect(before.companyId).toBe("17764343");
    await rpc("admin_save_settings", { p: { ...before, phone: "+420 777 000 111" } });
    expect((await rpc<Settings>("public_settings")).phone).toBe("+420 777 000 111");
  });

  it("novinku jde upravit i s fotkou a novější je první", async () => {
    const pid = await projectId(slug);
    const { id } = await rpc<{ id: string }>("admin_save_update", { p: { id: null, projectId: pid, date: "2026-01-01", title: { cs: "Stará" }, body: {} } });
    await rpc("admin_save_update", { p: { id: null, projectId: pid, date: "2026-02-01", title: { cs: "Nová" }, body: {} } });
    await rpc("admin_save_update", { p: { id, projectId: pid, date: "2026-01-01", title: { cs: "Opravená" }, body: { cs: "Text" }, image: "https://x/y.jpg" } });
    const updates = (await project()).updates;
    expect(updates.map((u) => u.title.cs)).toEqual(["Nová", "Opravená"]);
    expect(updates[1]).toMatchObject({ body: { cs: "Text" }, image: "https://x/y.jpg" });
  });

  it("novinku cizí sbírky přes jinou sbírku přepsat nejde", async () => {
    const other = await projectId("odminovani");
    const { id } = await rpc<{ id: string }>("admin_save_update", { p: { id: null, projectId: other, date: "2026-01-01", title: { cs: "A" }, body: {} } });
    await expect(rpc("admin_save_update", { p: { id, projectId: await projectId(slug), date: "2026-01-01", title: { cs: "B" }, body: {} } })).rejects.toThrow("update_not_found");
  });

  it("veřejně jsou jen zveřejněné úspěchy a odkaz jen na zveřejněnou sbírku", async () => {
    const list = await rpc<Achievement[]>("public_achievements");
    expect(list.map((a) => a.title.cs)).not.toContain("Rozepsaný úspěch (skrytý)");
    expect(list[0].project?.slug).toBe("ukazka-dokoncena");
    const { id } = await rpc<{ id: string }>("admin_save_achievement", {
      p: { id: null, date: "2030-01-01", title: { cs: "Tajný odkaz" }, body: {}, projectId: await projectId("ukazka-koncept"), published: true },
    });
    const first = (await rpc<Achievement[]>("public_achievements", { p_limit: 1 }))[0];
    expect(first.title.cs).toBe("Tajný odkaz");
    expect(first.project).toBeNull();
    expect((await rpc<Achievement>("admin_achievement", { p_id: id })).project?.slug).toBe("ukazka-koncept");
  });

  it("sbírku s dary smazat nejde, bez darů ano", async () => {
    await expect(rpc("admin_delete_project", { p_id: await projectId("rehabilitace-deti") })).rejects.toThrow("project_has_donations");
    const draft = await projectId("ukazka-koncept");
    expect((await rpc<AdminProject>("admin_project", { p_id: draft })).hasDonations).toBe(false);
    expect(await rpc("admin_delete_project", { p_id: draft })).toBe(true);
    expect(await rpc("admin_project", { p_id: draft })).toBeNull();
  });
});
