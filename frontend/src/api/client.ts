import type { ApiErrorBody } from './types';

const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || 'http://localhost:8080').replace(/\/$/, '');

export class ApiError extends Error {
  status: number;
  fieldErrors: Record<string, string>;
  constructor(message: string, status: number, fieldErrors: Record<string, string> = {}) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.fieldErrors = fieldErrors;
  }
}

export function apiUrl(path: string): string {
  return `${API_BASE_URL}${path.startsWith('/') ? path : `/${path}`}`;
}

export function photoUrl(path: string | null): string | null {
  if (!path) return null;
  if (/^https?:\/\//i.test(path)) return path;
  return apiUrl(path);
}

export async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const headers = new Headers(options.headers || {});
  headers.set('Accept', 'application/json');

  const token = sessionStorage.getItem('academic_erp_token');
  if (token) headers.set('Authorization', `Bearer ${token}`);

  const isFormData = typeof FormData !== 'undefined' && options.body instanceof FormData;
  if (options.body && !isFormData && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  let response: Response;
  try {
    response = await fetch(apiUrl(path), { ...options, headers });
  } catch {
    throw new ApiError('Could not connect to the backend. Check that Spring Boot is running on port 8080.', 0);
  }

  if (response.status === 204) return undefined as T;

  const contentType = response.headers.get('content-type') || '';
  const payload = contentType.includes('application/json')
    ? (await response.json().catch(() => ({}))) as ApiErrorBody & T
    : ({} as ApiErrorBody & T);

  if (!response.ok) {
    const body = payload as ApiErrorBody;
    if (response.status === 401 && path !== '/api/auth/google' && path !== '/api/auth/dev-login') {
      sessionStorage.removeItem('academic_erp_token');
    }
    throw new ApiError(
      body.message || body.error || `Request failed (${response.status})`,
      response.status,
      body.fieldErrors || {},
    );
  }
  return payload as T;
}
