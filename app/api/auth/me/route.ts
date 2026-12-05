import { getSessionUser } from "@/lib/auth";
import { handler } from "@/lib/api";

export const GET = handler(async () => {
  const user = await getSessionUser();
  return Response.json({ user }, { headers: { "Cache-Control": "no-store" } });
});
