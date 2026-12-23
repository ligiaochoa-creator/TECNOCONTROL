const API_URL = (import.meta.env.VITE_API_URL || 'http://localhost:3000').replace(
  /\/+$/,
  ''
);

const TOKEN_KEY = 'tecnocontrol_token';
const USER_KEY = 'tecnocontrol_user';

export function getToken() {
  return localStorage.getItem(TOKEN_KEY);
}

export function setToken(token) {
  if (token) {
    localStorage.setItem(TOKEN_KEY, token);
  } else {
    localStorage.removeItem(TOKEN_KEY);
  }
}

export function clearSession() {
  localStorage.removeItem(TOKEN_KEY);
  localStorage.removeItem(USER_KEY);
}

function construirUrl(path) {
  if (/^https?:\/\//i.test(path)) return path;
  const rutaNormalizada = path.startsWith('/') ? path : `/${path}`;
  return `${API_URL}${rutaNormalizada}`;
}

export async function apiFetch(path, options = {}) {
  const token = getToken();
  const esFormData =
    typeof FormData !== 'undefined' && options.body instanceof FormData;

  const headers = {
    ...(esFormData ? {} : { 'Content-Type': 'application/json' }),
    ...(options.headers || {}),
  };

  if (token && !headers.Authorization) {
    headers.Authorization = `Bearer ${token}`;
  }

  const response = await fetch(construirUrl(path), {
    ...options,
    headers,
  });

  const texto = await response.text();
  let data = {};

  if (texto) {
    try {
      data = JSON.parse(texto);
    } catch {
      data = { message: texto };
    }
  }

  if (response.status === 401) {
    const estabaAutenticado = Boolean(token);
    clearSession();

    if (
      estabaAutenticado &&
      options.redirectOn401 !== false &&
      window.location.pathname !== '/login'
    ) {
      window.location.replace('/login');
    }
  }

  if (!response.ok) {
    const error = new Error(
      data?.error || data?.message || `Error HTTP ${response.status}`
    );
    error.status = response.status;
    error.data = data;
    throw error;
  }

  return data;
}