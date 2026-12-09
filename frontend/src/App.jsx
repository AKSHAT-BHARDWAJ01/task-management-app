import { useEffect, useState } from "react";

import { AuthPage } from "./components/AuthPage";
import {
  clearAccessToken,
  getAccessToken,
  getCurrentUser,
  onSessionExpired,
  setAuthenticatedSession,
} from "./api/taskApi";
import { SESSION_EXPIRED_MESSAGE } from "./api/sessionGuard";
import { ToastProvider } from "./notifications/ToastProvider";
import { Home } from "./pages/Home";

function readInviteToken() {
  const params = new URLSearchParams(window.location.search);
  const fromUrl = params.get("invite");
  if (fromUrl) {
    sessionStorage.setItem("taskflow-invite-token", fromUrl);
    params.delete("invite");
    const query = params.toString();
    window.history.replaceState({}, "", `${window.location.pathname}${query ? `?${query}` : ""}`);
  }
  return sessionStorage.getItem("taskflow-invite-token") || "";
}

export default function App() {
  const [currentUser, setCurrentUser] = useState(getCurrentUser());
  const [inviteToken, setInviteToken] = useState(readInviteToken);
  const [sessionNotice, setSessionNotice] = useState("");
  const isAuthenticated = Boolean(getAccessToken() && currentUser);

  // The API client has already cleared the rejected session; unmounting Home drops
  // its in-memory data and stops its pollers, so the rejected token isn't retried.
  useEffect(() => onSessionExpired(() => {
    setCurrentUser(null);
    setSessionNotice(SESSION_EXPIRED_MESSAGE);
  }), []);

  function handleAuthenticated(session) {
    setAuthenticatedSession(session.token, session.user);
    setCurrentUser(session.user);
    setSessionNotice("");
  }

  function handleLogout() {
    clearAccessToken();
    setCurrentUser(null);
    setSessionNotice("");
  }

  return (
    <ToastProvider>
      {isAuthenticated
        ? <Home currentUser={currentUser} onLogout={handleLogout} inviteToken={inviteToken} onInviteDone={() => { sessionStorage.removeItem("taskflow-invite-token"); setInviteToken(""); }} />
        : <AuthPage onAuthenticated={handleAuthenticated} sessionNotice={sessionNotice} inviteMessage={inviteToken ? "You have a workspace invitation. Sign in with the invited email address." : ""} />}
    </ToastProvider>
  );
}
