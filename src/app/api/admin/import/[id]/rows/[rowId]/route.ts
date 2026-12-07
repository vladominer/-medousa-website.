import { requireAdminApi } from "@/lib/auth";
import { updateRow } from "@/lib/import/service";

export async function PATCH(req: Request, { params }: { params: Promise<{ id: string; rowId: string }> }) {
  const admin = await requireAdminApi(req);
  if (admin instanceof Response) return admin;
  const { id, rowId } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(rowId)) return Response.json({ error: "Invalid row" }, { status: 400 });
  const body = (await req.json().catch(() => null)) as { edited?: Record<string, string>; excluded?: boolean } | null;
  if (!body) return Response.json({ error: "Invalid request" }, { status: 400 });
  const res = await updateRow(id, rowId, { edited: body.edited, excluded: typeof body.excluded === "boolean" ? body.excluded : undefined }, admin.email);
  return Response.json(res, { status: "error" in res ? 422 : 200 });
}
