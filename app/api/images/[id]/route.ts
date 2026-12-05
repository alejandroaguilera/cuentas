import { prisma } from "@/lib/db";

type Ctx = { params: Promise<{ id: string }> };

const ALLOWED = new Set(["image/jpeg", "image/png", "image/webp"]);

export async function GET(_req: Request, { params }: Ctx) {
  const { id } = await params;
  const notFound = () =>
    Response.json({ error: "Imagen no encontrada." }, { status: 404, headers: { "X-Content-Type-Options": "nosniff" } });
  if (!/^[0-9a-f]{32}$/.test(id)) return notFound();
  const img = await prisma.image.findUnique({ where: { id }, select: { mime: true, data: true } });
  if (!img || !ALLOWED.has(img.mime)) return notFound();
  return new Response(new Uint8Array(img.data), {
    headers: {
      "Content-Type": img.mime,
      "Content-Length": String(img.data.length),
      "Cache-Control": "public, max-age=31536000, immutable",
      "X-Content-Type-Options": "nosniff",
      "Content-Security-Policy": "default-src 'none'; sandbox",
      "Content-Disposition": "inline",
    },
  });
}
