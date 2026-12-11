import type { Server as SocketIOServer } from 'socket.io';

let ioInstance: SocketIOServer | null = null;

export function setSocketServer(io: SocketIOServer): void {
  ioInstance = io;
}

export function emitSyncEvent(
  event: 'catalog:updated' | 'booking:updated' | 'location:updated',
  payload: Record<string, unknown>,
): void {
  if (!ioInstance) return;
  ioInstance.emit(event, { ...payload, timestamp: new Date().toISOString() });
}
