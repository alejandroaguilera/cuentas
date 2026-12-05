import { ApiError, apiUser, handler } from "@/lib/api";
import { getUsdMxn } from "@/lib/fx";

/** GET /api/fx?date=YYYY-MM-DD → { rate, date, source } (MXN por 1 USD). */
export const GET = handler(async (req) => {
  await apiUser();
  const day = new URL(req.url).searchParams.get("date");
  const quote = await getUsdMxn(day);
  if (!quote) throw new ApiError(503, "No pudimos consultar el tipo de cambio. Escríbelo a mano.");
  return Response.json(quote);
});
