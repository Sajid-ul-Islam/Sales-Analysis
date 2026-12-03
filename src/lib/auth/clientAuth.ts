/**
 * Client-Side Authentication Helper
 * Supplies optional Bearer authorization headers for internal frontend requests
 * to Next.js API endpoints. In browser sessions, HttpOnly `deen_session` cookies
 * are sent automatically on same-origin requests without exposing secrets to JS.
 */

export function getClientAuthToken(): string {
  if (typeof window === 'undefined') {
    return process.env.API_BEARER_TOKEN || '';
  }

  try {
    // 1. Direct local storage token (explicitly entered by operator)
    const direct = localStorage.getItem('deen_api_token');
    if (direct && direct.trim()) return direct.trim();

    // 2. Settings store token
    const settingsStr = localStorage.getItem('deen_app_settings');
    if (settingsStr) {
      const parsed = JSON.parse(settingsStr);
      if (parsed.apiToken && typeof parsed.apiToken === 'string') {
        return parsed.apiToken.trim();
      }
    }
  } catch {}

  // Browser sessions authenticate via HttpOnly session cookie; never embed secrets in client bundle
  return '';
}

export function getClientAuthHeaders(customHeaders?: Record<string, string>): Record<string, string> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...customHeaders,
  };

  const token = getClientAuthToken();
  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }

  return headers;
}
