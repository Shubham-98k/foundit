import axios from 'axios';

// Create configured axios instance
const api = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL || '/api',
  withCredentials: true, // Crucial for HttpOnly cookies transmission
  headers: {
    'Content-Type': 'application/json',
  },
});

// Response interceptor to handle unauthenticated/unauthorized responses gracefully
api.interceptors.response.use(
  (response) => response,
  (error) => {
    // If backend returns 401 and we aren't already on login/register/health
    if (error.response?.status === 401) {
      // Handled by AuthContext or calling hooks
    }
    return Promise.reject(error);
  }
);

export default api;
