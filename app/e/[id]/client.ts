// Llamadas al API desde la página del evento. Los errores llegan como `{ error }` en español.

export class RequestError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}

export async function request<T>(url: string, method: string, body?: unknown, fallback = "No se pudo guardar. Intenta de nuevo."): Promise<T> {
  let res: Response;
  try {
    res = await fetch(url, {
      method,
      headers: body !== undefined ? { "Content-Type": "application/json" } : undefined,
      body: body !== undefined ? JSON.stringify(body) : undefined,
      cache: "no-store",
    });
  } catch {
    throw new RequestError(0, "Sin conexión. Revisa tu internet e intenta de nuevo.");
  }
  const data = await res.json().catch(() => null);
  if (!res.ok) throw new RequestError(res.status, (data && typeof data.error === "string" && data.error) || fallback);
  return data as T;
}

export const errorText = (e: unknown, fallback = "Algo salió mal. Intenta de nuevo.") => (e instanceof Error && e.message ? e.message : fallback);

/** Copia al portapapeles con respaldo para navegadores sin Clipboard API. */
export async function copyText(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    /* sigue con el respaldo */
  }
  try {
    const ta = document.createElement("textarea");
    ta.value = text;
    ta.setAttribute("readonly", "");
    ta.style.position = "fixed";
    ta.style.opacity = "0";
    document.body.appendChild(ta);
    ta.select();
    const ok = document.execCommand("copy");
    ta.remove();
    return ok;
  } catch {
    return false;
  }
}
