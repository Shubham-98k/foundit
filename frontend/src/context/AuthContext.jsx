import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import api from '../api/axios';

const AuthContext = createContext(null);

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [unreadNotifications, setUnreadNotifications] = useState(0);
  const [loading, setLoading] = useState(true);

  // Check current session from HttpOnly cookie
  const checkAuth = useCallback(async () => {
    try {
      const response = await api.get('/auth/me');
      if (response.data.success) {
        setUser(response.data.user);
        setUnreadNotifications(response.data.unreadNotifications || 0);
      }
    } catch (err) {
      // 401 means not authenticated, which is expected for public guests
      setUser(null);
      setUnreadNotifications(0);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    checkAuth();
  }, [checkAuth]);

  // Login handler
  const login = async ({ email, password, turnstileToken }) => {
    const response = await api.post('/auth/login', {
      email,
      password,
      turnstileToken,
    });
    if (response.data.success) {
      setUser(response.data.user);
      await checkAuth();
    }
    return response.data;
  };

  // Register handler
  const register = async ({ name, email, password, turnstileToken }) => {
    const response = await api.post('/auth/register', {
      name,
      email,
      password,
      turnstileToken,
    });
    if (response.data.success) {
      setUser(response.data.user);
      await checkAuth();
    }
    return response.data;
  };

  // Logout handler
  const logout = async () => {
    try {
      await api.post('/auth/logout');
    } finally {
      setUser(null);
      setUnreadNotifications(0);
    }
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        isAuthenticated: !!user,
        loading,
        unreadNotifications,
        setUnreadNotifications,
        login,
        register,
        logout,
        refreshMe: checkAuth,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
