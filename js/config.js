export const DEFAULT_BASE_URL = 'http://localhost:4010';
const KEY = 'monitor.baseUrl';
export function getBaseUrl() {
    let saved = null;
    try {
        saved = localStorage.getItem(KEY);
    }
    catch { }
    return (saved || DEFAULT_BASE_URL).replace(/\/+$/, '');
}
export function setBaseUrl(value) {
    try {
        if (value)
            localStorage.setItem(KEY, value);
        else
            localStorage.removeItem(KEY);
    }
    catch { }
}
