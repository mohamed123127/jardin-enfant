import axios from 'axios';

/** Same-origin proxy to the backend, see rewrites in next.config.ts. */
export const apiClient = axios.create({
  baseURL: '/api',
  headers: { 'Content-Type': 'application/json' },
});

// A lost or expired session sends the admin back to the sign-in page.
apiClient.interceptors.response.use(
  (response) => response,
  (error) => {
    const url: string = error.config?.url ?? '';
    if (
      axios.isAxiosError(error) &&
      error.response?.status === 401 &&
      !url.startsWith('/auth/') &&
      typeof window !== 'undefined' &&
      window.location.pathname !== '/login'
    ) {
      window.location.replace('/login');
    }
    return Promise.reject(error);
  },
);

interface ApiErrorBody {
  message?: string;
  errors?: { path: string; message: string }[];
}

/** One readable message from any error the backend (or the network) returns. */
export function errorMessage(error: unknown): string {
  if (axios.isAxiosError<ApiErrorBody>(error)) {
    const body = error.response?.data;
    if (body?.errors?.length) {
      return body.errors.map((e) => `${e.path}: ${e.message}`).join(', ');
    }
    if (body?.message) return body.message;
  }
  return error instanceof Error ? error.message : 'Something went wrong';
}
