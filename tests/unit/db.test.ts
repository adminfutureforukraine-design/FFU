import type { PGlite } from "@electric-sql/pglite";
import { beforeEach, describe, expect, it } from "vitest";
import { createLocalDb, localRpc } from "@/lib/db/local";
import type { AdminDonation, PaidDonation, ProjectDetail, Rpc } from "@/lib/db/types";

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
    for (const table of ["projects", "donors", "donations", "admins", "project_updates", "exchange_rates"]) {
      await expect(pg.query(`select * from ${table}`)).rejects.toThrow("permission denied");
    }
    const { rows } = await pg.query<{ proname: string }>(
      `select proname from pg_proc where pronamespace = 'public'::regnamespace
       and has_function_privilege('${role}', oid, 'execute') order by 1`,
    );
    expect(rows.map((r) => r.proname)).toEqual(["current_rate", "public_project", "public_projects", "public_stats"]);
  });

  it("server (service_role) projde celým tokem", async () => {
    await pg.exec("set role service_role");
    await pay(await donate());
    expect((await rpc<AdminDonation[]>("admin_donations"))[0].status).toBe("paid");
  });
});
