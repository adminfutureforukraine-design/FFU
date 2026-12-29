import { readFile, readdir } from "node:fs/promises";
import path from "node:path";
import { PGlite } from "@electric-sql/pglite";
import type { Rpc } from "./types";

/** Skutečný Postgres v paměti. Pouští stejné migrace jako Supabase. */
export async function createLocalDb({ seed = true } = {}) {
  const root = process.cwd();
  const read = (...p: string[]) => readFile(path.join(/* turbopackIgnore: true */ root, ...p), "utf8");
  const db = new PGlite();
  await db.exec(await read("src", "lib", "db", "local-roles.sql"));
  const dir = path.join("supabase", "migrations");
  for (const file of (await readdir(path.join(/* turbopackIgnore: true */ root, dir))).sort()) {
    if (file.endsWith(".sql")) await db.exec(await read(dir, file));
  }
  if (seed) await db.exec(await read("supabase", "seed.sql"));
  return db;
}

export function localRpc(db: PGlite): Rpc {
  return async (fn, args = {}) => {
    const keys = Object.keys(args);
    if (![fn, ...keys].every((k) => /^[a-z_]+$/.test(k))) throw new Error("Neplatný název funkce");
    const list = keys.map((k, i) => `${k} => $${i + 1}`).join(", ");
    const { rows } = await db.query<{ r: unknown }>(`select ${fn}(${list}) as r`, Object.values(args));
    return rows[0]?.r as never;
  };
}
