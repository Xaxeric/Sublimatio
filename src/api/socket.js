import { io } from "socket.io-client";

import { API_BASE } from "./payloads.js";

/**
 * Open a Socket.IO connection to the pairing gateway authenticated with the
 * stored bearer token. Callers own the returned socket and must disconnect it.
 */
export function connectSocket(token) {
  return io(API_BASE, {
    auth: { token },
    transports: ["websocket", "polling"],
    reconnection: true,
  });
}
