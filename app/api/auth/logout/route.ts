import { clearSession } from "@/lib/auth";
import { handler } from "@/lib/api";

export const POST = handler(async () => {
  await clearSession();
  return Response.json({ ok: true });
});
