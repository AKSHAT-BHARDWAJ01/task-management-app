import assert from "node:assert/strict";
import test from "node:test";

import { createSessionGuard, SESSION_EXPIRED_MESSAGE, SessionExpiredError } from "./sessionGuard.js";

function setup(initialToken = "token-a") {
  const state = { token: initialToken, clears: 0, notifications: 0 };
  const guard = createSessionGuard({
    getToken: () => state.token,
    clearSession: () => { state.clears += 1; state.token = null; },
  });
  guard.subscribe(() => { state.notifications += 1; });
  return { guard, state };
}

test("401 for the stored token clears the session and notifies once", () => {
  const { guard, state } = setup();
  assert.equal(guard.handleResponse(401, "token-a"), true);
  assert.deepEqual([state.token, state.clears, state.notifications], [null, 1, 1]);
});

test("several simultaneous 401s for the same token end the session only once", () => {
  const { guard, state } = setup();
  const results = Array.from({ length: 13 }, () => guard.handleResponse(401, "token-a"));
  assert.ok(results.every(Boolean), "every request is reported as rejected");
  assert.deepEqual([state.clears, state.notifications], [1, 1]);
});

test("403 permission errors never end the session", () => {
  const { guard, state } = setup();
  assert.equal(guard.handleResponse(403, "token-a"), false);
  assert.deepEqual([state.token, state.clears, state.notifications], ["token-a", 0, 0]);
});

test("5xx and other non-401 statuses never end the session", () => {
  const { guard, state } = setup();
  for (const status of [400, 404, 409, 422, 429, 500, 502, 503, 504]) {
    assert.equal(guard.handleResponse(status, "token-a"), false, `status ${status}`);
  }
  assert.deepEqual([state.token, state.clears, state.notifications], ["token-a", 0, 0]);
});

test("401 on a request sent without a token (public or logged-out call) is ignored", () => {
  const { guard, state } = setup(null);
  assert.equal(guard.handleResponse(401, null), false);
  assert.deepEqual([state.clears, state.notifications], [0, 0]);
});

test("a late 401 from an old token does not log out a newer session", () => {
  const { guard, state } = setup("token-new");
  assert.equal(guard.handleResponse(401, "token-old"), true);
  assert.deepEqual([state.token, state.clears, state.notifications], ["token-new", 0, 0]);
});

test("after re-login, a new rejection ends the new session again", () => {
  const { guard, state } = setup();
  guard.handleResponse(401, "token-a");
  state.token = "token-b";
  guard.handleResponse(401, "token-b");
  assert.deepEqual([state.token, state.clears, state.notifications], [null, 2, 2]);
});

test("unsubscribe stops notifications", () => {
  const { guard, state } = setup();
  let extra = 0;
  const unsubscribe = guard.subscribe(() => { extra += 1; });
  unsubscribe();
  guard.handleResponse(401, "token-a");
  assert.deepEqual([extra, state.notifications], [0, 1]);
});

test("SessionExpiredError carries the friendly message", () => {
  const error = new SessionExpiredError();
  assert.equal(error.message, SESSION_EXPIRED_MESSAGE);
  assert.equal(error.message, "Your session has expired. Please sign in again.");
  assert.equal(error.sessionExpired, true);
});
