export const API_BASE_URL = import.meta.env.VITE_API_BASE_URL ?? 'http://localhost:8081';

export class ApiError extends Error {
  constructor(message: string, public readonly status: number) {
    super(message);
    this.name = 'ApiError';
  }
}

export async function apiRequest<T>(
  path: string,
  token: string | null,
  workspaceId: string | null,
  options: RequestInit = {},
): Promise<T> {
  const headers = new Headers(options.headers);
  if (token) headers.set('Authorization', `Bearer ${token}`);
  if (workspaceId) {
    headers.set('X-Workspace-Id', workspaceId);
    headers.set('X-Tenant-ID', workspaceId);
  }
  if (options.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  const response = await fetch(`${API_BASE_URL}${path}`, { ...options, headers });
  const responseText = await response.text();
  if (!response.ok) {
    let message = responseText || `Request failed (${response.status})`;
    try {
      const body = JSON.parse(responseText) as { detail?: string; message?: string; error?: string };
      message = body.detail ?? body.message ?? body.error ?? message;
    } catch {
      // Keep the response body as the error when the API did not return JSON.
    }
    throw new ApiError(message, response.status);
  }

  if (!responseText) return undefined as T;
  const contentType = response.headers.get('content-type') ?? '';
  return contentType.includes('application/json')
    ? JSON.parse(responseText) as T
    : responseText as T;
}

export async function downloadFile(
  path: string,
  token: string,
  workspaceId: string,
): Promise<void> {
  const response = await fetch(`${API_BASE_URL}${path}`, {
    headers: {
      Authorization: `Bearer ${token}`,
      'X-Workspace-Id': workspaceId,
    },
  });
  if (!response.ok) {
    throw new ApiError((await response.text()) || `Export failed (${response.status})`, response.status);
  }

  const blob = await response.blob();
  const contentDisposition = response.headers.get('content-disposition') ?? '';
  const filename = contentDisposition.match(/filename="?([^";]+)"?/i)?.[1] ?? 'rational-ai-export';
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}
