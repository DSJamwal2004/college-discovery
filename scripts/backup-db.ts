// Logical JSON backup of every table, written to backups/<timestamp>/ (git-ignored).
// Works with any schema version because it reads table names from the database.
//   npm run db:backup                      → uses DATABASE_URL
//   BACKUP_DATABASE_URL=... npm run db:backup
import { PrismaClient } from "@prisma/client";
import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";

const url = process.env.BACKUP_DATABASE_URL ?? process.env.DATABASE_URL;
const prisma = new PrismaClient({ datasources: { db: { url } } });

async function main() {
  const tables = await prisma.$queryRaw<{ table_name: string }[]>`
    SELECT table_name FROM information_schema.tables
    WHERE table_schema = 'public' AND table_type = 'BASE TABLE' ORDER BY table_name`;
  const dir = path.join("backups", new Date().toISOString().replace(/[:.]/g, "-"));
  mkdirSync(dir, { recursive: true });
  const summary: Record<string, number> = {};
  for (const { table_name } of tables) {
    const rows = await prisma.$queryRawUnsafe<unknown[]>(`SELECT * FROM "${table_name.replace(/"/g, '""')}"`);
    writeFileSync(path.join(dir, `${table_name}.json`), JSON.stringify(rows, (_k, v) => (typeof v === "bigint" ? v.toString() : v), 1));
    summary[table_name] = rows.length;
  }
  writeFileSync(path.join(dir, "_summary.json"), JSON.stringify({ createdAt: new Date().toISOString(), tables: summary }, null, 2));
  console.log(`Backup written to ${dir}`);
  console.table(summary);
}

main()
  .catch((e) => {
    console.error(e instanceof Error ? e.message : e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
