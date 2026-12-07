import { db } from "@/lib/db";

// Serves uploaded files (listing photos, official disclosure PDFs) stored in the database.
export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) return new Response("Not found", { status: 404 });
  const [f] = await db()<{ filename: string; content_type: string; data: Buffer }[]>`select filename, content_type, data from files where id = ${id}`;
  if (!f) return new Response("Not found", { status: 404 });
  const inline = f.content_type.startsWith("image/");
  return new Response(new Uint8Array(f.data), {
    headers: {
      "Content-Type": f.content_type,
      "Content-Disposition": `${inline ? "inline" : "attachment"}; filename="${f.filename.replace(/[^\w.\- ]/g, "_")}"`,
      "Cache-Control": "public, max-age=31536000, immutable",
      "X-Content-Type-Options": "nosniff",
      "Content-Security-Policy": "default-src 'none'; img-src 'self'; style-src 'unsafe-inline'",
    },
  });
}
