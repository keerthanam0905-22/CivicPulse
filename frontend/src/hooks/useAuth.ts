import { useAuthStore } from '../store/authStore';

export const useAuth = () => {
  const { user, token, login, logout, setUser } = useAuthStore();
  const isAuthenticated = !!token && !!user;

  return {
    user,
    token,
    isAuthenticated,
    login,
    logout,
    setUser,
  };
};
