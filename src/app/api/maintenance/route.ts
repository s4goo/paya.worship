import { getDbConnection, isMaintenanceEnabled } from "@/lib/db";
import { isAdmin } from "@/lib/admin";
import { changeMaintenance } from "@/lib/maintenance";

const headers = { "Cache-Control": "no-store" };

export function GET() {
  return Response.json({ enabled: isMaintenanceEnabled() }, { headers });
}

export async function POST(request: Request) {
  // JSON requests cannot be sent cross-origin without passing CORS preflight.
  const contentType = request.headers.get("content-type")?.split(";")[0].trim();
  const site = request.headers.get("sec-fetch-site");
  if (contentType !== "application/json" || (site && site !== "same-origin" && site !== "none")) {
    return Response.json({ message: "이 요청을 사용할 수 없습니다." }, { status: 403, headers });
  }

  const data: unknown = await request.json().catch(() => null);
  if (data && typeof data === "object" && "enabled" in data && data.enabled === false && !("code" in data) && await isAdmin()) {
    getDbConnection().prepare("UPDATE meta SET value = '0' WHERE key = 'maintenance'").run();
    return Response.json({ message: "" }, { headers });
  }
  if (!data || typeof data !== "object" || !("enabled" in data) || !("code" in data) ||
      typeof data.enabled !== "boolean" || typeof data.code !== "string") {
    return Response.json({ message: "액세스 코드를 확인해 주세요." }, { status: 400, headers });
  }
  const { status, message } = changeMaintenance(data.enabled, data.code);
  return Response.json({ message }, { status, headers });
}
