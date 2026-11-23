/* eslint-disable no-unused-vars */
/* eslint-disable react-refresh/only-export-components */
import { createContext, useEffect, useState } from "react";
import api, {
  setAccessToken as updateApiAccessToken,
  setAuthenticationFailureHandler,
} from "../services/api";

export const AuthContext = createContext();

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [accessToken, setAccessToken] = useState(null);
  const [isLoading, setIsLoading] = useState(true);

  const clearAuthentication = () => {
    updateApiAccessToken(null);
    setAccessToken(null);
    setUser(null);
  };

  const login = async (email, password) => {
    const response = await api.post("/auth/login", {
      email,
      password,
    });

    updateApiAccessToken(response.data.accessToken);
    setAccessToken(response.data.accessToken);
    setUser(response.data.user);

    return response.data;
  };

  const logout = async () => {
    try {
      await api.post("/auth/logout");
    } finally {
      clearAuthentication();
    }
  };

  // Restore the user's session when the application starts.
  useEffect(() => {
    const restoreSession = async () => {
      try {
        const response = await api.post("/auth/refresh");

        updateApiAccessToken(response.data.accessToken);
        setAccessToken(response.data.accessToken);

        // Fetch the current user's information.
        const userResponse = await api.get("/auth/me");
        setUser(userResponse.data.user);
      } catch (error) {
        clearAuthentication();
      } finally {
        setIsLoading(false);
      }
    };

    restoreSession();
  }, []);

  // Let Axios clear React authentication state if refreshing fails.
  useEffect(() => {
    setAuthenticationFailureHandler(clearAuthentication);
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        accessToken,
        isLoading,
        login,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}
