import React, { createContext, useContext, useState, useEffect, useRef } from 'react';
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
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  // Keep a ref to the latest setUser so the handler closure always has it
  const setUserRef = useRef(setUser);
  useEffect(() => { setUserRef.current = setUser; }, [setUser]);

  useEffect(() => {
    // When both access token and refresh token are expired/invalid,
    // immediately wipe local session and return to login screen.
    setSessionExpiredHandler(async () => {
      await clearTokens();
      setUserRef.current(null);
    });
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
      // ignore — will stay on login screen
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

    const payload = data?.data ?? data;
    const token = payload?.token ?? payload?.accessToken ?? payload?.jwtToken;
    const refreshToken = payload?.refreshToken ?? payload?.refresh_token ?? null;

    if (!token) {
      throw new Error(`Login succeeded but no token found.\nResponse: ${JSON.stringify(data).slice(0, 300)}`);
    }

    await setTokens(token, refreshToken ?? token);
    await setUsername(username);
    setUser({ username, authenticated: true });
    // Re-register handler so sessionExpiredFired guard resets for this new session
    setSessionExpiredHandler(async () => {
      await clearTokens();
      setUserRef.current(null);
    });
  };

  const logout = async () => {
    try {
      await fetch(API_LOGOUT_URL, { method: 'POST' });
    } catch { /* ignore */ }
    await clearTokens();
    setUser(null);
  };

  return (
    <AuthContext.Provider value={{ user, loading, login, logout }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
};
