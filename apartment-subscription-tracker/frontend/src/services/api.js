import axios from "axios";

let accessToken = null;
let refreshToken = null;
let onAuthenticationFailure = null;
let refreshPromise = null;

// Allows AuthContext to update the tokens used by Axios.
export function setAccessToken(token) {
  accessToken = token;
}

export function setRefreshToken(token) {
  refreshToken = token;
}

export function setAuthenticationFailureHandler(handler) {
  onAuthenticationFailure = handler;
}

const baseURL = "http://localhost:5000/api";

const api = axios.create({
  baseURL,
  headers: {
    "Content-Type": "application/json",
  },
});

// Attach the current access token to outgoing API requests.
api.interceptors.request.use((config) => {
  if (accessToken) {
    config.headers.Authorization = `Bearer ${accessToken}`;
  }

  return config;
});

// Handle expired access tokens.
api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const originalRequest = error.config;
    const isExpiredAccessToken =
      error.response?.status === 403 &&
      error.response?.data?.error === "Invalid or expired access token";

    // Only refresh for an expired access token, and retry once.
    if (!originalRequest || !isExpiredAccessToken || originalRequest._retry) {
      return Promise.reject(error);
    }

    // We cannot refresh without a refresh token.
    if (!refreshToken) {
      onAuthenticationFailure?.();
      return Promise.reject(error);
    }

    originalRequest._retry = true;

    try {
      // Reuse an in-progress refresh request if another request
      // has already started refreshing the token.
      if (!refreshPromise) {
        refreshPromise = axios
          .post(
            `${baseURL}/auth/refresh`,
            { refreshToken },
            {
              headers: { "Content-Type": "application/json" },
            },
          )
          .then((response) => {
            setAccessToken(response.data.accessToken);
            return response.data.accessToken;
          })
          .finally(() => {
            refreshPromise = null;
          });
      }

      const newAccessToken = await refreshPromise;

      originalRequest.headers = originalRequest.headers || {};
      originalRequest.headers.Authorization = `Bearer ${newAccessToken}`;

      // Retry the original API request with the new token.
      return api(originalRequest);
    } catch (refreshError) {
      // Refresh failed: clear local authentication state.
      setAccessToken(null);
      setRefreshToken(null);
      onAuthenticationFailure?.();

      return Promise.reject(refreshError);
    }
  },
);

export default api;
