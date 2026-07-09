import { io, Socket } from 'socket.io-client';

const SOCKET_URL = process.env.NEXT_PUBLIC_SOCKET_URL || 'http://localhost:5000';

let socket: Socket | null = null;

/**
 * Get or create the Socket.IO client connection.
 * Connects directly to the Render backend with credentials for cookie auth.
 */
export function getSocket(): Socket {
  if (!socket) {
    socket = io(SOCKET_URL, {
      withCredentials: true, // Send cookies cross-domain (Vercel → Render)
      autoConnect: false,
      reconnection: true,
      reconnectionAttempts: 10,
      reconnectionDelay: 1000,
      reconnectionDelayMax: 5000,
      transports: ['websocket', 'polling'],
    });
  }
  return socket;
}

/**
 * Connect the socket and join the account room.
 */
export function connectSocket(waAccountId?: string): Socket {
  const s = getSocket();

  if (!s.connected) {
    s.connect();
  }

  if (waAccountId) {
    s.emit('join-account', waAccountId);
  }

  return s;
}

/**
 * Disconnect the socket.
 */
export function disconnectSocket(): void {
  if (socket) {
    socket.disconnect();
    socket = null;
  }
}
