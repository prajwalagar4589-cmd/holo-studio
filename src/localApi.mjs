const meta = import.meta.env ?? {};
const configuredBase = typeof meta.VITE_HOLO_LOCAL_API === 'string' ? meta.VITE_HOLO_LOCAL_API.trim() : '';
export const LOCAL_API_BASE = configuredBase || (meta.PROD ? 'http://127.0.0.1:8000' : '/api');

export function createLocalApiUrl(base, path) {
  if (typeof base !== 'string' || !base.trim()) throw new TypeError('Local API base must be a non-empty string');
  if (typeof path !== 'string' || !path.trim()) throw new TypeError('Local API path must be a non-empty string');
  return `${base.replace(/\\/+$/, '')}/${path.replace(/^\\/+/, '')}`;
}

export function localApiUrl(path) {
  return createLocalApiUrl(LOCAL_API_BASE, path);
}
