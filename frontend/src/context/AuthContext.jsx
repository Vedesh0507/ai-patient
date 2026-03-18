import { createContext, useContext, useEffect, useMemo, useState } from 'react';
import toast from 'react-hot-toast';
import api from '../utils/api';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [token, setToken] = useState(localStorage.getItem('patient_ai_token'));
  const [user, setUser] = useState(() => {
    const saved = localStorage.getItem('patient_ai_user');
    return saved ? JSON.parse(saved) : null;
  });
  const [loading, setLoading] = useState(true);

  // Sets authenticated session state in memory + localStorage.
  const login = (authToken, authUser) => {
    setToken(authToken);
    setUser(authUser);
    localStorage.setItem('patient_ai_token', authToken);
    localStorage.setItem('patient_ai_user', JSON.stringify(authUser));
  };

  useEffect(() => {
    const loadProfile = async () => {
      if (!token) {
        setLoading(false);
        return;
      }

      try {
        const { data } = await api.get('/auth/profile');
        setUser(data.user);
        localStorage.setItem('patient_ai_user', JSON.stringify(data.user));
      } catch (error) {
        setToken(null);
        setUser(null);
        localStorage.removeItem('patient_ai_token');
        localStorage.removeItem('patient_ai_user');
      } finally {
        setLoading(false);
      }
    };

    loadProfile();
  }, [token]);

  const register = async (payload) => {
    const { data } = await api.post('/auth/register', payload);
    toast.success('Registration successful. Check your email for OTP.');
    return data;
  };

  const verifyOtp = async (email, otp) => {
    const { data } = await api.post('/auth/verify-otp', { email, otp });
    return data;
  };

  const resendOtp = async (email) => {
    const { data } = await api.post('/auth/resend-otp', { email });
    return data;
  };

  const loginWithCredentials = async (email, password, selectedRole) => {
    let data;
    try {
      const res = await api.post('/auth/login', { email, password });
      data = res.data;
    } catch (err) {
      // Handle 403 "email not verified" as a special returnable case
      if (err.response?.status === 403 && err.response?.data?.requiresVerification) {
        return err.response.data;
      }
      throw err;
    }

    if (data.token && selectedRole && data.user?.role !== selectedRole) {
      throw new Error(`Selected role does not match your account role (${data.user?.role || 'unknown'}).`);
    }

    if (data.token) {
      login(data.token, data.user);
      toast.success('Logged in successfully.');
    }
    return data;
  };

  const logout = () => {
    setToken(null);
    setUser(null);
    localStorage.removeItem('patient_ai_token');
    localStorage.removeItem('patient_ai_user');
    toast.success('Logged out.');
  };

  const value = useMemo(
    () => ({
      token,
      user,
      loading,
      register,
      verifyOtp,
      resendOtp,
      login,
      loginWithCredentials,
      logout,
      isAuthenticated: Boolean(token && user),
    }),
    [token, user, loading]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within AuthProvider');
  }
  return context;
}
