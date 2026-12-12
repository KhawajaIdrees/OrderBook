import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import axios from 'axios';

const TOKEN_KEY = 'orderbook_token';
const AuthContext = createContext(null);

axios.interceptors.request.use((config) => {
  const token = localStorage.getItem(TOKEN_KEY);
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [ready, setReady] = useState(false);

  const saveSession = useCallback((token, nextUser) => {
    localStorage.setItem(TOKEN_KEY, token);
    setUser(nextUser);
  }, []);

  useEffect(() => {
    const token = localStorage.getItem(TOKEN_KEY);
    if (!token) {
      setReady(true);
      return;
    }

    axios.get('/api/auth/me', { headers: { Authorization: `Bearer ${token}` } })
      .then((res) => setUser(res.data))
      .catch(() => localStorage.removeItem(TOKEN_KEY))
      .finally(() => setReady(true));
  }, []);

  const register = useCallback(async (name, username, email, password, store_name) => {
    const res = await axios.post('/api/auth/register', { name, username, email, password, store_name });
    saveSession(res.data.token, res.data.user);
  }, [saveSession]);

  const login = useCallback(async (username, password) => {
    const res = await axios.post('/api/auth/login', { username, password });
    saveSession(res.data.token, res.data.user);
  }, [saveSession]);

  const loginWithGoogle = useCallback(async (credential) => {
    const res = await axios.post('/api/auth/google', { credential });
    saveSession(res.data.token, res.data.user);
  }, [saveSession]);

  const loginWithFacebook = useCallback(async (accessToken) => {
    const res = await axios.post('/api/auth/facebook', { accessToken });
    saveSession(res.data.token, res.data.user);
  }, [saveSession]);

  const logout = useCallback(() => {
    localStorage.removeItem(TOKEN_KEY);
    setUser(null);
  }, []);

  const updateUser = useCallback((nextUser) => {
    setUser(nextUser);
  }, []);

  return (
    <AuthContext.Provider value={{ user, ready, register, login, loginWithGoogle, loginWithFacebook, logout, updateUser }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const value = useContext(AuthContext);
  if (!value) {
    throw new Error('useAuth must be used within AuthProvider');
  }
  return value;
}
