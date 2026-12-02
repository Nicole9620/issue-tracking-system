// Wrapper around fetch for the Express backend (/api). Same endpoints as before the React conversion.

let token: string | null = null;
let onUnauthorized: (() => void) | null = null;

export const setAuthToken = (t: string | null) => { token = t; };
export const setUnauthorizedHandler = (fn: (() => void) | null) => { onUnauthorized = fn; };

export async function api<T = unknown>(method: string, path: string, body?: unknown): Promise<T> {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (token) headers.Authorization = 'Bearer ' + token;

  const res = await fetch('/api' + path, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) });
  if (res.status === 204) return null as T;

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    if (res.status === 401 && token && onUnauthorized) onUnauthorized(); // expired token
    throw new Error((data as { error?: string }).error || 'Request failed');
  }
  return data as T;
}

// Download a protected file (needs the login token, so a plain link will not work)
export async function downloadFile(path: string, filename: string): Promise<void> {
  const res = await fetch('/api' + path, { headers: { Authorization: 'Bearer ' + token } });
  if (!res.ok) throw new Error('Download failed');
  const url = URL.createObjectURL(await res.blob());
  const a = Object.assign(document.createElement('a'), { href: url, download: filename });
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

// Read a File as base64 (without the data: prefix)
const toBase64 = (file: File) => new Promise<string>((resolve, reject) => {
  const r = new FileReader();
  r.onload = () => resolve(String(r.result).split(',')[1] || '');
  r.onerror = () => reject(new Error('Could not read ' + file.name));
  r.readAsDataURL(file);
});

export async function uploadFile(issueId: number, file: File) {
  return api('POST', `/issues/${issueId}/attachments`, {
    filename: file.name, mime: file.type || 'application/octet-stream', data: await toBase64(file),
  });
}

export const errorMessage = (e: unknown) => (e instanceof Error ? e.message : 'Something went wrong');
