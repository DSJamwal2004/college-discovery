import { route, requireUser, limit } from "@/server/http";
import { exportUserData } from "@/server/services/students";

export const GET = route("me.export", async () => {
  const user = await requireUser();
  await limit(`export:${user.id}`, 5, 3600);
  const data = await exportUserData(user.id);
  return new Response(JSON.stringify(data, null, 2), {
    headers: { "content-type": "application/json", "content-disposition": `attachment; filename="admitiq-export.json"`, "cache-control": "no-store" },
  });
});
