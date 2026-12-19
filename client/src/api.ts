/** An error from the Axon API, with a message that is safe to show to the user. */
export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
  ) {
    super(message);
  }
}

const NETWORK_ERROR_MESSAGE = 'Cannot reach Axon. Check your connection and try again.';

export async function api<Result>(
  path: string,
  options: { method?: string; body?: unknown } = {},
): Promise<Result> {
  const response = await sendRequest(path, options);
  if (response.status === 204 || response.status === 202) return undefined as Result;

  const payload: unknown = await response.json().catch(() => null);
  if (!response.ok) throw toApiError(response.status, payload);
  return payload as Result;
}

async function sendRequest(path: string, options: { method?: string; body?: unknown }) {
  const hasBody = options.body !== undefined;
  try {
    return await fetch(`/api${path}`, {
      method: options.method ?? (hasBody ? 'POST' : 'GET'),
      headers: hasBody ? { 'Content-Type': 'application/json' } : undefined,
      body: hasBody ? JSON.stringify(options.body) : undefined,
      credentials: 'same-origin',
    });
  } catch {
    throw new ApiError(0, 'NETWORK', NETWORK_ERROR_MESSAGE);
  }
}

function toApiError(status: number, payload: unknown): ApiError {
  const error = (payload as { error?: { code?: string; message?: string } } | null)?.error;
  return new ApiError(
    status,
    error?.code ?? 'UNKNOWN',
    error?.message ?? 'Something went wrong. Please try again.',
  );
}

export const errorMessage = (error: unknown) =>
  error instanceof Error ? error.message : 'Something went wrong. Please try again.';
