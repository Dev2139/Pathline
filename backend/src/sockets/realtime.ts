import type { Server as SocketIOServer, Socket } from 'socket.io';
import { env } from '../config/env.js';
import { verifySessionToken } from '../middleware/sessionToken.js';

let ioInstance: SocketIOServer | null = null;

export function setSocketServer(io: SocketIOServer): void {
  ioInstance = io;
  io.on('connection', (socket: Socket) => {
    const rawAuth =
      (socket.handshake.auth?.token as string | undefined) ||
      socket.handshake.headers.authorization?.replace(/^Bearer\s+/i, '');

    if (rawAuth) {
      try {
        const decoded = verifySessionToken(rawAuth) as {
          userId?: string;
          portalScope?: string;
          laboratoryId?: string;
          agentId?: string;
          collectionAgentId?: string;
        };
        if (decoded.portalScope) {
          void socket.join(`portal:${decoded.portalScope}`);
        }
        if (decoded.userId) {
          void socket.join(`user:${decoded.userId}`);
        }
        if (decoded.laboratoryId) {
          void socket.join(`lab:${decoded.laboratoryId}`);
        }
        const resolvedAgentId = decoded.collectionAgentId ?? decoded.agentId;
        if (resolvedAgentId) {
          void socket.join(`agent:${resolvedAgentId}`);
        }
      } catch {
        // Unauthenticated sockets only receive public catalog/location updates
      }
    }
  });
}

export function emitSyncEvent(
  event: 'catalog:updated' | 'booking:updated' | 'location:updated' | 'notification:new',
  payload: Record<string, unknown>,
  scope?: {
    portalScope?: string;
    userId?: string;
    laboratoryId?: string;
    agentId?: string;
  },
): void {
  if (!ioInstance) return;
  const enriched = { ...payload, timestamp: new Date().toISOString() };

  // Public events broadcast normally; notification:new or scoped operational updates stay targeted when scope is given
  if (scope?.userId) {
    ioInstance.to(`user:${scope.userId}`).emit(event, enriched);
    return;
  }
  if (scope?.portalScope) {
    ioInstance.to(`portal:${scope.portalScope}`).emit(event, enriched);
    return;
  }
  if (scope?.laboratoryId || scope?.agentId) {
    if (scope.laboratoryId) ioInstance.to(`lab:${scope.laboratoryId}`).emit(event, enriched);
    if (scope.agentId) ioInstance.to(`agent:${scope.agentId}`).emit(event, enriched);
    return;
  }

  // Unscoped invalidation never discloses patient booking identifiers or stages.
  if (event === 'booking:updated') {
    ioInstance.to(['portal:customer','portal:agent','portal:laboratory','portal:admin','portal:super-admin','portal:super_admin'])
      .emit(event, {timestamp: enriched.timestamp});
    return;
  }
  ioInstance.emit(event, enriched);
}
