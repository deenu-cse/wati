const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000/api';

interface ApiOptions extends RequestInit {
  skipAuth?: boolean;
}

/**
 * Core API client.
 * Handles access token attachment, automatic refresh on 401, and consistent error handling.
 * Credentials: 'include' sends httpOnly cookies cross-domain (Vercel → Render).
 */
class ApiClient {
  private accessToken: string | null = null;

  setAccessToken(token: string | null) {
    this.accessToken = token;
    if (token) {
      // Also persist in sessionStorage for page reloads
      if (typeof window !== 'undefined') {
        sessionStorage.setItem('accessToken', token);
      }
    } else {
      if (typeof window !== 'undefined') {
        sessionStorage.removeItem('accessToken');
      }
    }
  }

  getAccessToken(): string | null {
    if (this.accessToken) return this.accessToken;
    if (typeof window !== 'undefined') {
      return sessionStorage.getItem('accessToken');
    }
    return null;
  }

  async request<T = any>(
    endpoint: string,
    options: ApiOptions = {}
  ): Promise<{ success: boolean; data: T; message: string; pagination?: any }> {
    const { skipAuth, ...fetchOptions } = options;

    const headers: Record<string, string> = {
      ...(fetchOptions.headers as Record<string, string>),
    };

    // Don't set Content-Type for FormData (browser sets multipart boundary)
    if (!(fetchOptions.body instanceof FormData)) {
      headers['Content-Type'] = 'application/json';
    }

    // Attach access token
    if (!skipAuth) {
      const token = this.getAccessToken();
      if (token) {
        headers['Authorization'] = `Bearer ${token}`;
      }
    }

    const response = await fetch(`${API_URL}${endpoint}`, {
      ...fetchOptions,
      headers,
      credentials: 'include', // Send cookies cross-domain (Vercel → Render)
    });

    // Handle 401 — try to refresh token
    if (response.status === 401 && !skipAuth && !endpoint.includes('/auth/refresh')) {
      const refreshed = await this.refreshToken();
      if (refreshed) {
        // Retry the original request with new token
        headers['Authorization'] = `Bearer ${this.getAccessToken()}`;
        const retryResponse = await fetch(`${API_URL}${endpoint}`, {
          ...fetchOptions,
          headers,
          credentials: 'include',
        });
        return retryResponse.json();
      }
    }

    const data = await response.json();

    if (!response.ok) {
      throw new ApiError(data.message || 'Request failed', response.status, data.errors);
    }

    return data;
  }

  /**
   * Attempt to refresh the access token using the httpOnly refresh cookie.
   */
  private async refreshToken(): Promise<boolean> {
    try {
      const response = await fetch(`${API_URL}/auth/refresh`, {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
      });

      if (!response.ok) {
        this.setAccessToken(null);
        return false;
      }

      const data = await response.json();
      if (data.success && data.data?.accessToken) {
        this.setAccessToken(data.data.accessToken);
        return true;
      }
      return false;
    } catch {
      this.setAccessToken(null);
      return false;
    }
  }

  // Convenience methods
  get<T = any>(endpoint: string, options?: ApiOptions) {
    return this.request<T>(endpoint, { ...options, method: 'GET' });
  }

  post<T = any>(endpoint: string, body?: any, options?: ApiOptions) {
    return this.request<T>(endpoint, {
      ...options,
      method: 'POST',
      body: body instanceof FormData ? body : JSON.stringify(body),
    });
  }

  patch<T = any>(endpoint: string, body?: any, options?: ApiOptions) {
    return this.request<T>(endpoint, {
      ...options,
      method: 'PATCH',
      body: JSON.stringify(body),
    });
  }

  delete<T = any>(endpoint: string, body?: any, options?: ApiOptions) {
    return this.request<T>(endpoint, {
      ...options,
      method: 'DELETE',
      body: body ? JSON.stringify(body) : undefined,
    });
  }
}

/**
 * API error class for frontend.
 */
export class ApiError extends Error {
  status: number;
  errors?: Record<string, string[]>;

  constructor(message: string, status: number, errors?: Record<string, string[]>) {
    super(message);
    this.status = status;
    this.errors = errors;
  }
}

// Singleton instance
export const api = new ApiClient();
