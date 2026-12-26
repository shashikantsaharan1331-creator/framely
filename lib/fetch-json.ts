export async function fetchJson<T = Record<string, unknown>>(
  input: RequestInfo | URL,
  init?: RequestInit
): Promise<{ ok: boolean; status: number; data: T & { error?: string } }> {
  const res = await fetch(input, init);
  const text = await res.text();
  let data = {} as T & { error?: string };

  if (text) {
    try {
      data = JSON.parse(text) as T & { error?: string };
    } catch {
      data = {
        error: res.ok
          ? "Invalid JSON response from server"
          : `Request failed (${res.status})`,
      } as T & { error?: string };
    }
  } else if (!res.ok) {
    data = { error: `Request failed (${res.status})` } as T & { error?: string };
  }

  return { ok: res.ok, status: res.status, data };
}
