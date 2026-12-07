import { requireAdminApi } from "@/lib/auth";
import { createBatch } from "@/lib/import/service";
import { MAX_IMPORT_BYTES } from "@/lib/import/parse";

export async function POST(req: Request) {
  const admin = await requireAdminApi(req);
  if (admin instanceof Response) return admin;
  const len = Number(req.headers.get("content-length") || 0);
  if (len > MAX_IMPORT_BYTES + 64 * 1024) return Response.json({ error: "The file is larger than 10 MB." }, { status: 413 });
  const fd = await req.formData();
  const file = fd.get("file");
  if (!(file instanceof File)) return Response.json({ error: "No file received." }, { status: 400 });
  if (file.size > MAX_IMPORT_BYTES) return Response.json({ error: "The file is larger than 10 MB." }, { status: 413 });
  const res = await createBatch(file.name, Buffer.from(await file.arrayBuffer()), admin.email);
  return Response.json(res, { status: "error" in res ? 422 : 200 });
}
