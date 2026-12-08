export const SESSION_EXPIRED_MESSAGE = "Your session has expired. Please sign in again.";

/** Thrown by authenticated requests whose token the API rejected with HTTP 401. */
export class SessionExpiredError extends Error {
  constructor() {
    super(SESSION_EXPIRED_MESSAGE);
    this.name = "SessionExpiredError";
    this.sessionExpired = true;
  }
}

/**
 * Ends the session exactly once when the API rejects the token that is still stored.
 * Only HTTP 401 on a request that carried a token counts: 403 (permissions), 5xx and
 * network failures never end the session. A 401 for a token that has already been
 * cleared or replaced (a parallel request, or one from before a re-login) is treated
 * as rejected, but doesn't clear the session or notify listeners a second time.
 */
export function createSessionGuard({ getToken, clearSession }) {
  const listeners = new Set();

  return {
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    /** @returns {boolean} true when the request was rejected for its session. */
    handleResponse(status, tokenSent) {
      if (status !== 401 || !tokenSent) return false;
      if (getToken() === tokenSent) {
        clearSession();
        listeners.forEach((listener) => listener());
      }
      return true;
    },
  };
}
