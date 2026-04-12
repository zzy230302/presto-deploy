import { apiRequest } from "../utils/request";

export function loginRequest(email, password) {
  return apiRequest("/admin/auth/login", {
    method: "POST",
    body: { email, password },
  });
}

export function registerRequest(email, password, name) {
  return apiRequest("/admin/auth/register", {
    method: "POST",
    body: { email, password, name },
  });
}
