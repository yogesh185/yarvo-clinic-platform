import type { ApiEnvelope } from "@yarvo/validation";

export async function apiFetch<T>(input: string, init?: RequestInit): Promise<ApiEnvelope<T>> {
  const response = await fetch(input, {
    ...init,
    headers: {
      "Content-Type": "application/json",
      ...init?.headers,
    },
  });
  return (await response.json()) as ApiEnvelope<T>;
}
