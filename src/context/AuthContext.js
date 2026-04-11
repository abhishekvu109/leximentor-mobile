import React, { createContext, useContext, useState, useEffect } from 'react';
import {
  getAuthToken,
  getUsername,
  setTokens,
  setUsername,
  clearTokens,
  setSessionExpiredHandler,
} from '../services/dataService';
import { API_LOGIN_URL, API_LOGOUT_URL } from '../constants/api';

const AuthContext = createContext(null);

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);      // { username, roles }
  const [loading, setLoading] = useState(true);
  const [sessionExpired, setSessionExpired] = useState(false);

  useEffect(() => {
    // Register session-expired handler
    setSessionExpiredHandler(() => setSessionExpired(true));
    // Restore session
    restoreSession();
  }, []);

  const restoreSession = async () => {
    try {
      const token = await getAuthToken();
      const username = await getUsername();
      if (token && username) {
        setUser({ username, authenticated: true });
      }
    } catch {
      // ignore
    } finally {
      setLoading(false);
    }
  };

  const login = async (username, password) => {
    let res;
    try {
      res = await fetch(API_LOGIN_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, password }),
      });
    } catch (networkErr) {
      throw new Error(`Network error — check your server IP/port.\n${networkErr.message}`);
    }

    const text = await res.text();
    let data;
    try {
      data = JSON.parse(text);
    } catch {
      throw new Error(`Server returned unexpected response (status ${res.status}):\n${text.slice(0, 200)}`);
    }

    if (!res.ok) {
      throw new Error(data?.message || data?.error || text || `Login failed (${res.status})`);
    }

    // Handle both flat { token } and wrapped { data: { token } } response shapes
    const payload = data?.data ?? data;
    const token = payload?.token ?? payload?.accessToken ?? payload?.jwtToken;
    const refreshToken = payload?.refreshToken ?? payload?.refresh_token ?? null;

    if (!token) {
      // Show the full response so we can see the real field names
      throw new Error(`Login succeeded but no token found.\nResponse: ${JSON.stringify(data).slice(0, 300)}`);
    }

    await setTokens(token, refreshToken ?? token);
    await setUsername(username);
    setUser({ username, authenticated: true });
  };

  const logout = async () => {
    try {
      await fetch(API_LOGOUT_URL, { method: 'POST' });
    } catch { /* ignore */ }
    await clearTokens();
    setUser(null);
    setSessionExpired(false);
  };

  const dismissSessionExpired = () => {
    setSessionExpired(false);
    logout();
  };

  return (
    <AuthContext.Provider value={{ user, loading, sessionExpired, login, logout, dismissSessionExpired }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
};
