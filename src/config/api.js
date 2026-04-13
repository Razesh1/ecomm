export const API_BASE_URL = (process.env.REACT_APP_API_URL || "http://localhost:5000")
  .replace(/\/+$/, "");

export const apiUrl = (path) => {
  if (!path) return API_BASE_URL;
  if (/^https?:\/\//i.test(path)) return path;
  return `${API_BASE_URL}${path.startsWith("/") ? "" : "/"}${path}`;
};

export const apiFetch = (path, options = {}) => {
  const { headers, credentials, ...rest } = options;
  return fetch(apiUrl(path), {
    credentials: credentials ?? "include",
    headers,
    ...rest,
  });
};

export const assetUrl = (path) => {
  if (!path) return "";
  return apiUrl(path);
};

