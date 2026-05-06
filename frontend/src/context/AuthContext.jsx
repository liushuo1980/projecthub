import React, { createContext, useState, useContext, useEffect } from 'react';
import axios from 'axios';

const AuthContext = createContext();

const BASE_PATH = import.meta.env.VITE_APP_BASE_PATH || '/';
// Ensure it doesn't end with double slashes if used for baseURL
const API_BASE = BASE_PATH.endsWith('/') ? BASE_PATH.slice(0, -1) : BASE_PATH;

// Use relative path for Vite proxy
// Set API base URL
axios.defaults.baseURL = API_BASE;
axios.defaults.withCredentials = true;

// Utility for asset URLs
export const getAssetUrl = (path) => {
  if (!path) return null;
  if (path.startsWith('http')) return path;
  if (path.startsWith(BASE_PATH)) return path;
  const cleanPath = path.startsWith('/') ? path.substring(1) : path;
  return `${BASE_PATH}${cleanPath}`;
};

// Response interceptor to fix asset URLs globally
axios.interceptors.response.use(response => {
  const transform = (obj) => {
    if (!obj || typeof obj !== 'object') return;
    if (Array.isArray(obj)) {
      obj.forEach(transform);
    } else {
      for (const key in obj) {
        if (key.endsWith('_url') && typeof obj[key] === 'string' && obj[key].startsWith('uploads/')) {
          obj[key] = getAssetUrl(obj[key]);
        } else if (typeof obj[key] === 'object') {
          transform(obj[key]);
        }
      }
    }
  };
  transform(response.data);
  return response;
});

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  const login = async (username, password) => {
    try {
      const { data } = await axios.post('/api/auth/login', { username, password });
      setUser(data);
      return { success: true };
    } catch (err) {
      return { success: false, message: err.response?.data?.message || 'Login failed' };
    }
  };

  const logout = async () => {
    await axios.post('/api/auth/logout');
    setUser(null);
  };

  const checkUser = async () => {
    try {
      const { data } = await axios.get('/api/auth/me');
      setUser(data);
    } catch (err) {
      setUser(null);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    checkUser();
  }, []);

  return (
    <AuthContext.Provider value={{ user, setUser, login, logout, checkUser, loading }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => useContext(AuthContext);
