import { create } from 'zustand';
import { api } from '@/lib/api';

interface User {
  id: string;
  name: string;
  email: string;
  role: 'admin' | 'agent';
  businessName: string;
  isVerified: boolean;
}

interface AuthState {
  user: User | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  waAccountId: string | null;

  login: (email: string, password: string) => Promise<void>;
  register: (data: { name: string; email: string; password: string; businessName: string }) => Promise<void>;
  logout: () => Promise<void>;
  checkAuth: () => Promise<void>;
  setWaAccountId: (id: string | null) => void;
}

export const useAuthStore = create<AuthState>((set) => ({
  user: null,
  isAuthenticated: false,
  isLoading: true,
  waAccountId: null,

  login: async (email, password) => {
    const response = await api.post('/auth/login', { email, password }, { skipAuth: true });
    api.setAccessToken(response.data.accessToken);
    set({
      user: response.data.user,
      isAuthenticated: true,
    });
  },

  register: async (data) => {
    await api.post('/auth/register', data, { skipAuth: true });
  },

  logout: async () => {
    try {
      await api.post('/auth/logout');
    } catch {
      // Ignore logout errors
    }
    api.setAccessToken(null);
    set({ user: null, isAuthenticated: false, waAccountId: null });
  },

  checkAuth: async () => {
    // If we already have a token (from login or sessionStorage), we're authenticated
    const token = api.getAccessToken();
    if (token) {
      set({ isAuthenticated: true, isLoading: false });
      return;
    }

    try {
      // Try to refresh the access token using the httpOnly cookie
      const response = await api.post('/auth/refresh', {}, { skipAuth: true });
      if (response.success && response.data?.accessToken) {
        api.setAccessToken(response.data.accessToken);
        // We need to decode the token to get user info, or make a separate /me call
        // For now, mark as authenticated — the dashboard will load user info
        set({ isAuthenticated: true, isLoading: false });
        return;
      }
    } catch {
      // No valid session
    }
    set({ isAuthenticated: false, isLoading: false });
  },

  setWaAccountId: (id) => set({ waAccountId: id }),
}));
