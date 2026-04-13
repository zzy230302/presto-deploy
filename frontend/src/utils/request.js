import { getToken } from "./storage";
import backendConfig from "../../backend.config.json";

const BACKEND_PORT =
  typeof backendConfig?.BACKEND_PORT === "number" ? backendConfig.BACKEND_PORT : 5005;
const BASE_URL = `http://localhost:${BACKEND_PORT}`;

export async function apiRequest(path, options = {}) {
  const token = getToken();

  const config = {
    method: options.method || "GET",
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(options.headers || {}),
    },
  };

  if (options.body !== undefined) {
    config.body = JSON.stringify(options.body);
  }

  const response = await fetch(`${BASE_URL}${path}`, config);
  const data = await response.json();

  if (!response.ok) {
    throw new Error(data.error || "Something went wrong");
  }

  return data;
}
