
import axios from "axios";

import { getToken } from "../storage/tokenStorage";

const api = axios.create({
  baseURL: "https://evault-backend-lm13.onrender.com/api/v1",
  timeout: 60000,
});

api.interceptors.request.use(
  async (config) => {
    const token = await getToken();

    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }

    // Let Axios set the correct content type and multipart boundary.
    if (typeof FormData !== "undefined" && config.data instanceof FormData) {
      delete config.headers["Content-Type"];
      delete config.headers["content-type"];
    } else if (!config.headers["Content-Type"] &&
               !config.headers["content-type"]) {
      config.headers["Content-Type"] = "application/json";
    }

    return config;
  },
  (error) => Promise.reject(error)
);

export default api;
