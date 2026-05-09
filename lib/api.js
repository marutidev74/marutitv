const API_BASE = "/api-proxy";

export const apiRequest = async (endpoint, method = "GET", body, token) => {
  try {
    const res = await fetch(`${API_BASE}${endpoint}`, {
      method,
      headers: {
        "Content-Type": "application/json",
        ...(token && { Authorization: `Bearer ${token}` }),
      },
      ...(body && { body: JSON.stringify(body) }),
    });

    const data = await res.json();
    return { res, data };
  } catch (err) {
    console.error("API Error:", err);
    throw err;
  }
};