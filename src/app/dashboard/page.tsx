import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { currentUser } from "@/server/http";
import { listShortlist, listComparisons, recentSearches, recentViews, getProfile } from "@/server/services/students";
import { listConversations } from "@/server/ai/assistant";
import { Dashboard } from "./Dashboard";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "My dashboard" };

export default async function DashboardPage() {
  const user = await currentUser();
  if (!user) redirect("/login?next=/dashboard");
  const [shortlist, comparisons, searches, views, profile, conversations] = await Promise.all([
    listShortlist(user.id),
    listComparisons(user.id),
    recentSearches(user.id, 15),
    recentViews(user.id, 12),
    getProfile(user.id),
    listConversations(user.id),
  ]);
  return <Dashboard user={{ name: user.name, email: user.email }} initial={JSON.parse(JSON.stringify({ shortlist, comparisons, searches, views, profile, conversations }))} />;
}
