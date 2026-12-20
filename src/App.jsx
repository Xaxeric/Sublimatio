import { useCallback, useEffect, useRef, useState } from "react";
import { Navigate, Route, Routes, useLocation } from "react-router-dom";
import { toast } from "sonner";

import {
  clearStoredAuth,
  fetchPayloadsApi,
  getStoredAuth,
  storeAuth,
  UNAUTHORIZED_EVENT,
} from "./api/payloads.js";
import { connectSocket } from "./api/socket.js";
import ClientView from "./components/ClientView.jsx";
import ConnectView from "./components/ConnectView.jsx";
import DashboardView from "./components/DashboardView.jsx";
import DevicesPage from "./components/DevicesPage.jsx";
import LoginView from "./components/LoginView.jsx";
import { Toaster } from "@/components/ui/sonner";
import { tickPayloads } from "./utils/payload.js";

function DesktopRoute({ token, scope, children }) {
  if (!token) return <Navigate to="/" replace />;
  if (scope === "mobile") return <Navigate to="/client" replace />;
  return children;
}

function MobileRoute({ token, scope, children }) {
  const location = useLocation();
  const hasPair = new URLSearchParams(location.search).has("pair");
  if (token && scope !== "mobile") return <Navigate to="/dashboard" replace />;
  if (!token && !hasPair) return <Navigate to="/" replace />;
  return children;
}

export default function App() {
  // Auth state is restored from localStorage so a reload keeps the session.
  const [token, setToken] = useState(() => getStoredAuth().token);
  const [user, setUser] = useState(() => getStoredAuth().user);
  const [scope, setScope] = useState(() => getStoredAuth().scope);

  // Shared paired-device list, kept fresh by the desktop Socket.IO gateway.
  const [devices, setDevices] = useState([]);
  const socketRef = useRef(null);

  // LoginView and the pairing exchange hand back { accessToken, user, scope }.
  const login = useCallback((session) => {
    storeAuth(session);
    setToken(session.accessToken);
    setUser(session.user ?? null);
    setScope(session.scope ?? (session.user ? "desktop" : "mobile"));
  }, []);

  // Registration returns only the public user, so LoginView follows up with
  // loginApi and persists the resulting session through the same callback.
  const register = login;

  const logout = useCallback(() => {
    clearStoredAuth();
    setToken(null);
    setUser(null);
    setScope(null);
  }, []);

  // A 401 from any payload endpoint clears localStorage in the API layer;
  // mirror that into React state so protected routes redirect immediately.
  useEffect(() => {
    const handleUnauthorized = () => {
      setToken(null);
      setUser(null);
      setScope(null);
    };
    window.addEventListener(UNAUTHORIZED_EVENT, handleUnauthorized);
    return () => window.removeEventListener(UNAUTHORIZED_EVENT, handleUnauthorized);
  }, []);

  // Main entity state: the list of Payload objects held in the volatile buffer.
  const [payloads, setPayloads] = useState([]);
  // Sublimation history (LOG) records.
  const [logs, setLogs] = useState([]);

  // Mirror of the payload list so callbacks and the 1s timer always read fresh data.
  const payloadsRef = useRef(payloads);
  useEffect(() => {
    payloadsRef.current = payloads;
  }, [payloads]);

  // Sonner owns toast lifecycle. The app keeps the same public pushToast
  // contract (message, type, title) and 4.5s auto-dismiss; "danger" maps to
  // Sonner's "error" type.
  const pushToast = useCallback((message, type = "info", title = "") => {
    const sonnerType = type === "danger" ? "error" : type;
    const options = { type: sonnerType, duration: 4500 };
    if (title) {
      toast(title, { ...options, description: message });
    } else {
      toast(message, options);
    }
  }, []);

  // Fetch payloads from the NestJS backend once a desktop session is active.
  useEffect(() => {
    if (!token || scope !== "desktop") return undefined;
    let mounted = true;
    fetchPayloadsApi()
      .then((data) => {
        if (mounted && Array.isArray(data)) {
          setPayloads(data);
        }
      })
      .catch((err) => {
        if (mounted) {
          pushToast(
            err.message || "Backend tidak dapat dijangkau.",
            "danger",
            "Gagal memuat payload",
          );
        }
      });
    return () => {
      mounted = false;
    };
  }, [token, scope, pushToast]);

  // Desktop dashboard stays connected to the pairing gateway for live payloads
  // and device status updates. Mobile sessions use their own socket in ClientView.
  useEffect(() => {
    if (!token || scope !== "desktop") return undefined;
    const socket = connectSocket(token);
    socketRef.current = socket;
    const join = () => socket.emit("dashboard:join");
    socket.on("connect", join);
    socket.on("payload:new", (message) => {
      const incoming = message?.payload;
      if (!incoming?.id) return;
      setPayloads((prev) =>
        prev.some((item) => item.id === incoming.id)
          ? prev
          : [incoming, ...prev],
      );
      pushToast(
        `Payload baru "${incoming.name}" dari ${incoming.device}.`,
        "success",
        "Payload Received",
      );
    });
    socket.on("devices:update", (message) => {
      if (Array.isArray(message?.devices)) setDevices(message.devices);
    });
    return () => {
      socketRef.current = null;
      socket.disconnect();
    };
  }, [token, scope, pushToast]);

  // Ask the gateway to resend the device list.
  const refreshDevices = useCallback(() => {
    socketRef.current?.emit("dashboard:join");
  }, []);

  // Records a payload into the LOG section and shows the purge notification.
  const recordSublimation = useCallback(
    (payload, reason) => {
      const size =
        payload.size ||
        (payload.content ? payload.content.length + " B" : "N/A");

      setLogs((prev) => [
        {
          name: payload.name,
          type: payload.type,
          size,
          reason,
          timestamp: "Just now",
        },
        ...prev,
      ]);

      pushToast(
        `Ephemeral ${payload.type} "${payload.name}" sublimated from volatile RAM memory.`,
        "danger",
        "Memory Purged",
      );
    },
    [pushToast],
  );

  // 1-second countdown: decrement remaining TTL for unpinned items and purge expired
  useEffect(() => {
    const interval = setInterval(() => {
      const current = payloadsRef.current;
      const next = tickPayloads(current);

      // Anything that was dropped and was not pinned is a TTL purge. Pinned
      // items survive by identity, unpinned ones as new objects, so match on id.
      const survivorIds = new Set(next.map((payload) => payload.id));
      const expired = current.filter(
        (payload) => !payload.isPinned && !survivorIds.has(payload.id),
      );

      setPayloads(next);
      expired.forEach((payload) =>
        recordSublimation({ ...payload, remainingTTL: 0 }, "TTL Expired (0s)"),
      );
    }, 1000);

    return () => clearInterval(interval);
  }, [recordSublimation]);

  const copyToClipboard = useCallback(
    (text, title, message) => {
      if (!navigator.clipboard) {
        pushToast("Clipboard API unavailable", "warning");
        return;
      }
      navigator.clipboard
        .writeText(text)
        .then(() => pushToast(message, "success", title))
        .catch(() => pushToast("Failed to copy to clipboard", "warning"));
    },
    [pushToast],
  );

  const downloadPayload = useCallback(
    (payload) => {
      const blob = new Blob(
        [payload.content || "Sublimatio Ephemeral File Buffer"],
        { type: payload.mime || "application/octet-stream" },
      );
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = payload.name;
      document.body.appendChild(anchor);
      anchor.click();
      document.body.removeChild(anchor);
      URL.revokeObjectURL(url);

      pushToast(
        `Downloaded temporary file: ${payload.name}`,
        "info",
        "File Payload",
      );
    },
    [pushToast],
  );

  return (
    <>
      <Routes>
        <Route
          path="/"
          element={
            <LoginView token={token} scope={scope} login={login} register={register} />
          }
        />
        <Route
          path="/dashboard"
          element={
            <DesktopRoute token={token} scope={scope}>
              <DashboardView
                payloads={payloads}
                logs={logs}
                onCopy={copyToClipboard}
                onDownload={downloadPayload}
                onLogout={logout}
              />
            </DesktopRoute>
          }
        />
        <Route
          path="/devices"
          element={
            <DesktopRoute token={token} scope={scope}>
              <DevicesPage
                devices={devices}
                onRefresh={refreshDevices}
                onLogout={logout}
              />
            </DesktopRoute>
          }
        />
        <Route
          path="/connect"
          element={
            <DesktopRoute token={token} scope={scope}>
              <ConnectView devices={devices} />
            </DesktopRoute>
          }
        />
        <Route
          path="/client"
          element={
            <MobileRoute token={token} scope={scope}>
              <ClientView token={token} scope={scope} login={login} pushToast={pushToast} />
            </MobileRoute>
          }
        />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>

      <Toaster position="bottom-right" duration={4500} />
    </>
  );
}
