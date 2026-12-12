import { getBaseUrl } from './config.js';

const TOKEN_KEY = 'monitor.token';
const USER_KEY = 'monitor.username';
let memory = { token: null, username: null };

const read = (k) => { try { return localStorage.getItem(k); } catch { return null; } };
const write = (k, v) => { try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, v); } catch { /* ignore */ } };

export const session = {
  get token() { return memory.token || read(TOKEN_KEY); },
  get username() { return memory.username || read(USER_KEY) || ''; },
  start(token, username) { memory = { token, username }; write(TOKEN_KEY, token); write(USER_KEY, username); },
  end() { memory = { token: null, username: null }; write(TOKEN_KEY, null); write(USER_KEY, null); },
};

export class ApiError extends Error {
  // status 0 means the request never reached the server (network failure).
  constructor(status, code, message) {
    super(message || code || `HTTP ${status}`);
    this.status = status;
    this.code = code;
  }
}

let unauthorizedHandler = () => {};
export const onUnauthorized = (fn) => { unauthorizedHandler = fn; };

async function request(method, path, { body, query, auth = true } = {}) {
  const headers = { Accept: 'application/json' };
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  if (auth && session.token) headers.Authorization = `Bearer ${session.token}`;

  let url = getBaseUrl() + path;
  if (query) url += `?${new URLSearchParams(query)}`;

  let res;
  try {
    res = await fetch(url, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) });
  } catch {
    throw new ApiError(0, 'network_error');
  }

  let data = null;
  try { data = await res.json(); } catch { /* empty or non-JSON body */ }

  if (!res.ok) {
    // A 401 on a protected route means the token is missing/expired.
    if (res.status === 401 && auth) { session.end(); unauthorizedHandler(); }
    throw new ApiError(res.status, data?.code, data?.message);
  }
  return data;
}

export const register = (username, password) => request('POST', '/users', { body: { username, password }, auth: false });
export const login = (username, password) => request('POST', '/login', { body: { username, password }, auth: false });
export const listUrls = () => request('GET', '/urls');
export const createUrl = (body) => request('POST', '/urls', { body });
export const updateUrl = (id, body) => request('PATCH', `/urls/${id}`, { body });
export const getStatistics = (id, date) => request('GET', `/urls/${id}/statistics`, { query: { date } });
export const listAlerts = (id) => request('GET', `/urls/${id}/alerts`);
