import { getAdminAuthState } from "@/lib/admin/auth.server";
import { fetchAdminDashboard, writeAuditLog } from "@/lib/admin/data.server";
import { buildAggregateCsv } from "@/lib/admin/phase2";

export const dynamic = "force-dynamic";

/** Aggregate-only CSV report; Super Admin allowlist required. */
export async function GET() {
  const auth = await getAdminAuthState();
  if (auth.status !== "admin") {
    return new Response("প্রবেশাধিকার নেই।", { status: 403 });
  }
  const data = await fetchAdminDashboard();
  const csv = buildAggregateCsv({
    generatedAtIso: new Date().toISOString(),
    totalPledges: data.stats.totalPledges,
    childPledgeCount: data.childPledgeCount,
    todayCheckinsSelfReported: data.stats.todayCheckins,
    todayVerifiedAttendance: data.todayVerifiedAttendance,
    verifiedMosques: data.stats.verifiedMosques,
    pendingMosques: data.stats.pendingMosques,
    districtStats: data.districtStats,
    mosques: data.allMosques,
  });
  await writeAuditLog(auth.email, "report.csv", "report", "aggregate");
  return new Response(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": 'attachment; filename="rijalul-fajr-aggregate-report.csv"',
      "Cache-Control": "no-store",
    },
  });
}
