import { z } from "zod";
import { ok, body, route, requireAdmin } from "@/server/http";
import { importCsv, IMPORT_COLUMNS } from "@/server/services/admin";

const schema = z.object({
  filename: z.string().max(200).nullish(),
  csv: z.string().min(1).max(2_000_000, "Files over 2 MB are not accepted"),
  dryRun: z.boolean().default(true),
});

export const GET = route("admin.import.columns", async () => {
  await requireAdmin();
  return ok({ columns: IMPORT_COLUMNS });
});

export const POST = route("admin.import", async (req) => {
  const admin = await requireAdmin();
  const input = await body(req, schema);
  return ok(await importCsv(admin.id, input.filename ?? null, input.csv, input.dryRun));
});
