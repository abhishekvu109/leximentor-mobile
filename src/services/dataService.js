import AsyncStorage from '@react-native-async-storage/async-storage';
import { API_REFRESH_URL } from '../constants/api';

const KEYS = {
  TOKEN: 'token',
  REFRESH_TOKEN: 'refreshToken',
  USERNAME: 'username',
};

// ---------- Token helpers ----------
export const getAuthToken = async () => AsyncStorage.getItem(KEYS.TOKEN);
export const getRefreshToken = async () => AsyncStorage.getItem(KEYS.REFRESH_TOKEN);
export const getUsername = async () => AsyncStorage.getItem(KEYS.USERNAME);

export const setTokens = async (token, refreshToken) => {
  await AsyncStorage.multiSet([
    [KEYS.TOKEN, token],
    [KEYS.REFRESH_TOKEN, refreshToken],
  ]);
};

export const setUsername = async (username) => AsyncStorage.setItem(KEYS.USERNAME, username);

export const clearTokens = async () => {
  await AsyncStorage.multiRemove([KEYS.TOKEN, KEYS.REFRESH_TOKEN, KEYS.USERNAME]);
};

// ---------- Core fetch with auth ----------
let onSessionExpired = null;
let sessionExpiredFired = false;   // guard against duplicate calls from parallel requests
let refreshPromise = null;         // deduplicate concurrent refresh attempts

export const setSessionExpiredHandler = (handler) => {
  onSessionExpired = handler;
  sessionExpiredFired = false;     // reset on new handler registration (login)
};

const refreshAuthToken = async () => {
  // If a refresh is already in flight, reuse its promise
  if (refreshPromise) return refreshPromise;

  refreshPromise = (async () => {
    const refreshToken = await getRefreshToken();
    if (!refreshToken) return null;
    try {
      const res = await fetch(API_REFRESH_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ refreshToken }),
      });
      if (!res.ok) return null;
      const data = await res.json();
      const newToken = data?.token ?? data?.data?.token;
      if (newToken) {
        await setTokens(newToken, data.refreshToken || refreshToken);
        return newToken;
      }
      return null;
    } catch {
      return null;
    } finally {
      refreshPromise = null;
    }
  })();

  return refreshPromise;
};

const triggerSessionExpired = () => {
  if (sessionExpiredFired) return;   // only fire once even if many requests fail together
  sessionExpiredFired = true;
  if (onSessionExpired) onSessionExpired();
};

const fetchWithAuth = async (url, options = {}) => {
  const token = await getAuthToken();
  const headers = {
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...options.headers,
  };

  const method = options.method || 'GET';
  console.log(`[API] ${method} ${url}`, options.body ? JSON.parse(options.body) : '');

  let res = await fetch(url, { ...options, headers });

  console.log(`[API] ${method} ${url} → ${res.status}`);

  if (res.status === 401) {
    const newToken = await refreshAuthToken();
    if (newToken) {
      res = await fetch(url, {
        ...options,
        headers: { ...headers, Authorization: `Bearer ${newToken}` },
      });
      // If still 401 after a fresh token, session is genuinely dead
      if (res.status === 401) {
        triggerSessionExpired();
        throw new Error('Session expired');
      }
    } else {
      triggerSessionExpired();
      throw new Error('Session expired');
    }
  }

  return res;
};

// ---------- API methods ----------
export const fetchData = async (url) => {
  const res = await fetchWithAuth(url);
  if (!res.ok) throw new Error(`GET ${url} failed: ${res.status}`);
  return res.json();
};

export const postData = async (url, body) => {
  const res = await fetchWithAuth(url, {
    method: 'POST',
    body: JSON.stringify(body),
  });
  if (!res.ok) {
    const err = await res.text();
    throw new Error(err || `POST ${url} failed: ${res.status}`);
  }
  return res.json();
};

export const putData = async (url, body) => {
  const res = await fetchWithAuth(url, {
    method: 'PUT',
    body: JSON.stringify(body),
  });
  if (!res.ok) {
    const err = await res.text();
    throw new Error(err || `PUT ${url} failed: ${res.status}`);
  }
  return res.json();
};

export const deleteData = async (url, body) => {
  const res = await fetchWithAuth(url, {
    method: 'DELETE',
    ...(body ? { body: JSON.stringify(body) } : {}),
  });
  if (!res.ok) throw new Error(`DELETE ${url} failed: ${res.status}`);
  return res.ok;
};
