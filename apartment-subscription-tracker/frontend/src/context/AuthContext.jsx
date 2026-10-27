/* eslint-disable react-refresh/only-export-components */
import { createContext, useState } from "react";
import api, {
  setAccessToken as updateApiAccessToken,
  setRefreshToken as updateApiRefreshToken,
  setAuthenticationFailureHandler,
} from "../services/api";

export const AuthContext = createContext();

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [accessToken, setAccessToken] = useState(null);
  const [refreshToken, setRefreshToken] = useState(null);

  const clearAuthentication = () => {
    updateApiAccessToken(null);
    updateApiRefreshToken(null);
    setAccessToken(null);
    setRefreshToken(null);
    setUser(null);
  };

  const login = async (email, password) => {
    const response = await api.post("/auth/login", {
      email,
      password,
    });

    updateApiAccessToken(response.data.accessToken);
    updateApiRefreshToken(response.data.refreshToken);

    setAccessToken(response.data.accessToken);
    setRefreshToken(response.data.refreshToken);
    setUser(response.data.user);

    return response.data;
  };

  const logout = async () => {
    try {
      if (refreshToken) {
        await api.post("/auth/logout", { refreshToken });
      }
    } finally {
      clearAuthentication();
    }
  };

  // Let Axios clear the React authentication state if refreshing fails.
  setAuthenticationFailureHandler(clearAuthentication);

  return (
    <AuthContext.Provider
      value={{
        user,
        accessToken,
        refreshToken,
        login,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}
