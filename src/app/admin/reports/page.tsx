import { listReports } from "@/server/services/admin";
import { ReportsDesk } from "./ReportsDesk";

export default async function AdminReports({ searchParams }: { searchParams: Promise<{ status?: string }> }) {
  const s = (await searchParams).status;
  const status = s === "RESOLVED" || s === "REJECTED" ? s : s === "ALL" ? undefined : "OPEN";
  const reports = await listReports(status);
  return <ReportsDesk reports={JSON.parse(JSON.stringify(reports))} status={status ?? "ALL"} />;
}
