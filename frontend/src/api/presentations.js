import { apiRequest } from "../utils/request";

export function getStore() {
  return apiRequest("/store", {
    method: "GET",
  });
}

export function updateStore(store) {
  return apiRequest("/store", {
    method: "PUT",
    body: { store },
  });
}
