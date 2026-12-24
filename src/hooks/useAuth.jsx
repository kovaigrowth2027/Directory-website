import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { UserController } from '../controllers/UserController';
import { shouldShowOnboardingForUser } from '../models/UserModel';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => UserController.getCurrentUser());
  const [favouriteIds, setFavouriteIds] = useState(() => UserController.getFavouriteIds());
  const [authLoading, setAuthLoading] = useState(() => UserController.getAuthLoading());
  const [authError, setAuthError] = useState(() => UserController.getAuthError());

  useEffect(() => {
    return UserController.subscribe(() => {
      setUser(UserController.getCurrentUser());
      setFavouriteIds(UserController.getFavouriteIds());
      setAuthLoading(UserController.getAuthLoading());
      setAuthError(UserController.getAuthError());
    });
  }, []);

  const loginWithGoogle = useCallback(async (options) => {
    return UserController.loginWithGoogle(options);
  }, []);

  const loginWithMobilePassword = useCallback(async (credentials) => {
    return UserController.loginWithMobilePassword(credentials);
  }, []);

  const registerWithMobilePassword = useCallback(async (payload) => {
    return UserController.registerWithMobilePassword(payload);
  }, []);

  const checkMobileInDirectory = useCallback(async (mobile) => {
    return UserController.checkMobileInDirectory(mobile);
  }, []);

  const refreshUser = useCallback(async () => {
    return UserController.refreshCurrentUser();
  }, []);

  const logout = useCallback(async () => {
    try {
      await UserController.logout();
    } catch {
      // Session state cleared and error captured in authError
    }
  }, []);

  const clearAuthError = useCallback(() => {
    UserController.clearAuthError();
  }, []);

  const updateProfile = useCallback(async (updates) => {
    return UserController.updateProfile(updates);
  }, []);

  const toggleFavourite = useCallback((companyId) => {
    return UserController.toggleFavourite(companyId);
  }, []);

  const isFavourite = useCallback(
    (companyId) => favouriteIds.includes(companyId),
    [favouriteIds]
  );

  const isLiveBackend = UserController.isLiveBackend();
  const isMockAllowed = UserController.isMockModeAllowed();
  const isPrivilegedRole = Boolean(user && ['admin', 'staff', 'owner'].includes(user.role));
  const needsProfileCompletion = Boolean(user && !isPrivilegedRole && !user.profileCompleted);
  const needsOnboarding = shouldShowOnboardingForUser(user);

  return (
    <AuthContext.Provider
      value={{
        user,
        authLoading,
        authError,
        clearAuthError,
        isLiveBackend,
        isMockAllowed,
        needsProfileCompletion,
        needsOnboarding,
        favouriteIds,
        isFavourite,
        toggleFavourite,
        loginWithGoogle,
        loginWithMobilePassword,
        registerWithMobilePassword,
        checkMobileInDirectory,
        refreshUser,
        logout,
        updateProfile
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return ctx;
}
