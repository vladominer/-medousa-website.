import { requireAdminApi } from "@/lib/auth";
import { saveMapping } from "@/lib/import/service";

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const admin = await requireAdminApi(req);
  if (admin instanceof Response) return admin;
  const body = (await req.json().catch(() => null)) as { mapping?: Record<string, string> } | null;
  if (!body?.mapping || typeof body.mapping !== "object") return Response.json({ error: "Invalid mapping" }, { status: 400 });
  const res = await saveMapping((await params).id, body.mapping as never, admin.email);
  return Response.json(res, { status: "error" in res ? 422 : 200 });
}
