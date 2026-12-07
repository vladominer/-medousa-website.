import { revalidatePath } from "next/cache";
import { requireAdminApi } from "@/lib/auth";
import { rollbackBatch } from "@/lib/import/service";

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const admin = await requireAdminApi(req);
  if (admin instanceof Response) return admin;
  const res = (await rollbackBatch((await params).id, admin.email)) ?? { ok: true };
  revalidatePath("/", "layout");
  return Response.json(res, { status: "error" in res ? 422 : 200 });
}
