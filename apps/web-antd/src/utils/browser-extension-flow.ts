export const BROWSER_EXTENSION_PATH = '/auth/browser-extension';

const EXTENSION_ID = 'dnndejjihjlaeiogpooghoamakbmncmn';
const RESUME_KEY = 'aio-life:browser-extension-login';
const URL_SECRET = /^[A-Za-z0-9_-]{43}$/;

export function readBrowserExtensionFlow(query: Record<string, unknown>) {
  const { challenge, state } = query;
  if (
    typeof challenge !== 'string' ||
    !URL_SECRET.test(challenge) ||
    typeof state !== 'string' ||
    !URL_SECRET.test(state)
  ) {
    return null;
  }
  return { challenge, state };
}

export function browserExtensionCallback(code: string, state: string) {
  const url = new URL(`https://${EXTENSION_ID}.chromiumapp.org/aio-life`);
  url.search = new URLSearchParams({ code, state }).toString();
  return url.href;
}

export function waitForBrowserExtensionLogin(path: string) {
  sessionStorage.setItem(RESUME_KEY, path);
}

export function takeBrowserExtensionLogin() {
  const path = sessionStorage.getItem(RESUME_KEY);
  sessionStorage.removeItem(RESUME_KEY);
  if (!path?.startsWith(`${BROWSER_EXTENSION_PATH}?`)) return null;

  const query = Object.fromEntries(new URLSearchParams(path.split('?')[1]));
  return readBrowserExtensionFlow(query) ? path : null;
}
