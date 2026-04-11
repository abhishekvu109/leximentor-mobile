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
export const setSessionExpiredHandler = (handler) => { onSessionExpired = handler; };

const refreshAuthToken = async () => {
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
    if (data.token) {
      await setTokens(data.token, data.refreshToken || refreshToken);
      return data.token;
    }
    return null;
  } catch {
    return null;
  }
};

const fetchWithAuth = async (url, options = {}) => {
  const token = await getAuthToken();
  const headers = {
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...options.headers,
  };

  let res = await fetch(url, { ...options, headers });

  if (res.status === 401) {
    const newToken = await refreshAuthToken();
    if (newToken) {
      res = await fetch(url, {
        ...options,
        headers: { ...headers, Authorization: `Bearer ${newToken}` },
      });
    } else {
      if (onSessionExpired) onSessionExpired();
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
