/** Solo rutas internas ("/algo"), nunca "//dominio" ni URLs absolutas. */
export function safeNext(v: unknown): string {
  const s = Array.isArray(v) ? v[0] : v;
  return typeof s === "string" && s.startsWith("/") && !s.startsWith("//") && !s.startsWith("/\\") ? s : "/";
}
