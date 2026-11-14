import { useEffect, useState } from 'react';
import AuthContext from './authContextInstance';
import * as authService from '../services/authService';
import {
  clearAuthSession,
  readStoredToken,
  readStoredUser,
  writeAuthSession,
} from '../utils/authSession';

const getTokenExpiration = (token) => {
  try {
    const encodedPayload = token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
    const payload = encodedPayload.padEnd(Math.ceil(encodedPayload.length / 4) * 4, '=');
    const decoded = JSON.parse(window.atob(payload));
    return Number.isFinite(decoded.exp) ? decoded.exp * 1000 : null;
  } catch {
    return null;
  }
};

export function AuthProvider({ children }) {
  const [token, setToken] = useState(() => readStoredToken(window.localStorage));
  const [user, setUser] = useState(() => readStoredUser(window.localStorage));
  const [isLoading, setIsLoading] = useState(() => Boolean(readStoredToken(window.localStorage)));

  useEffect(() => {
    if (!token) return undefined;

    let isCurrent = true;
    authService.getProfile()
      .then((profile) => {
        if (!isCurrent) return;
        const verifiedUser = { ...profile, role: profile.role || 'USER' };
        setUser(verifiedUser);
        writeAuthSession(window.localStorage, {
          token,
          username: verifiedUser.username,
          role: verifiedUser.role,
        });
      })
      .catch((error) => {
        if (!isCurrent) return;
        if (error.response?.status === 401) {
          clearAuthSession(window.localStorage);
          setToken(null);
          setUser(null);
        }
      })
      .finally(() => {
        if (isCurrent) setIsLoading(false);
      });

    return () => { isCurrent = false; };
  }, [token]);

  useEffect(() => {
    if (!token) return undefined;
    const expiresAt = getTokenExpiration(token);
    if (!expiresAt) return undefined;

    const timeoutId = window.setTimeout(() => {
      clearAuthSession(window.localStorage);
      setToken(null);
      setUser(null);
      setIsLoading(false);
    }, Math.max(0, expiresAt - Date.now()));

    return () => window.clearTimeout(timeoutId);
  }, [token]);

  useEffect(() => {
    const handleUnauthorized = () => {
      clearAuthSession(window.localStorage);
      setToken(null);
      setUser(null);
      setIsLoading(false);
    };

    window.addEventListener('sonix:unauthorized', handleUnauthorized);
    return () => window.removeEventListener('sonix:unauthorized', handleUnauthorized);
  }, []);

  const authenticate = async (mode, credentials) => {
    const result = mode === 'register'
      ? await authService.register(credentials)
      : await authService.login(credentials);

    if (!result?.token || !result?.username) {
      throw new Error('The server returned an incomplete authentication response.');
    }

    const role = result.role || 'USER';
    writeAuthSession(window.localStorage, { token: result.token, username: result.username, role });
    setToken(result.token);
    setUser({ username: result.username, role });
    setIsLoading(true);
    return result;
  };

  const logout = async () => {
    try {
      await authService.logout();
    } catch (error) {
      console.warn('Server logout request failed; local session was cleared.', error);
    } finally {
      clearAuthSession(window.localStorage);
      setToken(null);
      setUser(null);
      setIsLoading(false);
    }
  };

  const updateProfile = async (profileChanges) => {
    const updatedProfile = await authService.updateProfile(profileChanges);
    const updatedUser = { ...updatedProfile, role: updatedProfile.role || 'USER' };
    setUser(updatedUser);
    if (token) {
      writeAuthSession(window.localStorage, {
        token,
        username: updatedUser.username,
        role: updatedUser.role,
      });
    }
    return updatedUser;
  };

  return (
    <AuthContext.Provider value={{
      user,
      isAuthenticated: Boolean(user),
      isLoading,
      authenticate,
      logout,
      updateProfile,
    }}>
      {children}
    </AuthContext.Provider>
  );
}
