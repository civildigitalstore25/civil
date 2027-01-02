import { API_BASE_URL } from '../constants/auth';

/** Pauses between tries while the server is starting again. */
const RETRY_AFTER_MS = [1500, 3000, 6000];
const SERVER_DOWN = 'The store server is not answering right now. Please try again in a minute.';

const isJson = (response: Response): boolean => (response.headers.get('content-type') || '').includes('json');

export const apiRequest = async <T>(
  path: string,
  options: RequestInit = {},
): Promise<{ response: Response; data: T }> => {
  const send = () =>
    fetch(`${API_BASE_URL}${path}`, {
      ...options,
      credentials: 'include',
      headers: {
        'Content-Type': 'application/json',
        ...options.headers,
      },
    });

  let response = await send();
  // While the server restarts, the web server answers with an HTML error page. Only reading is safe to repeat.
  if ((options.method || 'GET').toUpperCase() === 'GET') {
    for (const pause of RETRY_AFTER_MS) {
      if (response.status < 502 || response.status > 504 || isJson(response)) break;
      await new Promise((resolve) => setTimeout(resolve, pause));
      response = await send();
    }
  }
  if (response.status >= 500 && !isJson(response)) throw new Error(SERVER_DOWN);

  const data = (await response.json()) as T;
  return { response, data };
};
