import { create } from 'zustand';

export const useAuthStore = create((set) => ({
  user: JSON.parse(localStorage.getItem('st_user') || 'null'),
  token: localStorage.getItem('st_token') || null,

  login: (user, token) => {
    localStorage.setItem('st_token', token);
    localStorage.setItem('st_user', JSON.stringify(user));
    set({ user, token });
  },

  logout: () => {
    localStorage.removeItem('st_token');
    localStorage.removeItem('st_user');
    set({ user: null, token: null });
  },

  isAuthenticated: () => !!localStorage.getItem('st_token'),
}));
