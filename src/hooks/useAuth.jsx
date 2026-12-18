import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { UserController } from '../controllers/UserController';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => UserController.getCurrentUser());
  const [favouriteIds, setFavouriteIds] = useState(() => UserController.getFavouriteIds());

  useEffect(() => {
    return UserController.subscribe(() => {
      setUser(UserController.getCurrentUser());
      setFavouriteIds(UserController.getFavouriteIds());
    });
  }, []);

  const login = useCallback(async (credentials) => {
    return UserController.login(credentials);
  }, []);

  const register = useCallback(async (payload) => {
    return UserController.register(payload);
  }, []);

  const switchRole = useCallback(async (role) => {
    return UserController.switchRole(role);
  }, []);

  const logout = useCallback(() => {
    UserController.logout();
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

  return (
    <AuthContext.Provider
      value={{
        user,
        favouriteIds,
        isFavourite,
        toggleFavourite,
        login,
        register,
        switchRole,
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
