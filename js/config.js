// Runtime configuration. The base URL can be changed from the page footer
// (stored in localStorage) or by editing DEFAULT_BASE_URL below.
export const DEFAULT_BASE_URL = 'http://localhost:4010';
const KEY = 'monitor.baseUrl';

export function getBaseUrl() {
  let saved = null;
  try { saved = localStorage.getItem(KEY); } catch { /* storage unavailable */ }
  return (saved || DEFAULT_BASE_URL).replace(/\/+$/, '');
}

export function setBaseUrl(value) {
  try {
    if (value) localStorage.setItem(KEY, value);
    else localStorage.removeItem(KEY);
  } catch { /* storage unavailable */ }
}

// Format of the `date` query parameter of GET /urls/{id}/statistics.
// http-monitor.yaml declares `format: date` (YYYY-MM-DD); the assignment text
// mentions DD-MM-YYYY. Switch this constant if the course requires that form.
export const STATS_DATE_FORMAT = 'YYYY-MM-DD'; // or 'DD-MM-YYYY'
