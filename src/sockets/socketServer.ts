import http from 'node:http';
import jwt from 'jsonwebtoken';
import { Server, Socket } from 'socket.io';
import { env } from '../config/env';
import { logger } from '../config/logger';
import { eventBus } from '../events';
import { SocketServerHandle } from '../interfaces';
import { JwtPayload } from '../types/auth';

const extractSocketToken = (socket: Socket): string | null => {
  const authToken = socket.handshake.auth?.token;
  if (typeof authToken === 'string' && authToken.trim()) {
    return authToken.startsWith('Bearer ') ? authToken.slice(7).trim() : authToken.trim();
  }

  const header = socket.handshake.headers.authorization;
  if (typeof header === 'string' && header.startsWith('Bearer ')) {
    return header.slice(7).trim();
  }

  return null;
};

/**
 * Functional Socket.IO server factory with JWT handshake authentication,
 * room subscriptions (traffic, delivery:<id>, hub:<id>), and EventBus bridging.
 */
export const initializeSocketServer = (httpServer: http.Server): SocketServerHandle => {
  const io = new Server(httpServer, {
    cors: {
      origin:
        env.CORS_ORIGIN === '*'
          ? true
          : env.CORS_ORIGIN.split(',').map((origin) => origin.trim()),
      credentials: true,
    },
  });

  // Authenticate every WebSocket connection using the same JWT secret as REST APIs
  io.use((socket, next) => {
    const token = extractSocketToken(socket);
    if (!token) {
      next(new Error('Authentication token required'));
      return;
    }

    try {
      const decoded = jwt.verify(token, env.JWT_SECRET) as JwtPayload;
      socket.data.user = {
        id: decoded.sub,
        email: decoded.email,
        role: decoded.role,
        name: decoded.name,
      };
      next();
    } catch {
      next(new Error('Invalid or expired authentication token'));
    }
  });

  io.on('connection', (socket) => {
    logger.info(
      { socketId: socket.id, userId: socket.data.user?.id },
      'Socket.IO client connected',
    );

    socket.on('subscribe:traffic', () => {
      void socket.join('traffic');
    });

    socket.on('unsubscribe:traffic', () => {
      void socket.leave('traffic');
    });

    socket.on('subscribe:delivery', (deliveryId: string) => {
      if (typeof deliveryId === 'string' && deliveryId.trim()) {
        void socket.join(`delivery:${deliveryId.trim()}`);
      }
    });

    socket.on('unsubscribe:delivery', (deliveryId: string) => {
      if (typeof deliveryId === 'string' && deliveryId.trim()) {
        void socket.leave(`delivery:${deliveryId.trim()}`);
      }
    });

    socket.on('subscribe:hub', (hubId: string) => {
      if (typeof hubId === 'string' && hubId.trim()) {
        void socket.join(`hub:${hubId.trim()}`);
      }
    });

    socket.on('unsubscribe:hub', (hubId: string) => {
      if (typeof hubId === 'string' && hubId.trim()) {
        void socket.leave(`hub:${hubId.trim()}`);
      }
    });

    socket.on('disconnect', (reason) => {
      logger.info({ socketId: socket.id, reason }, 'Socket.IO client disconnected');
    });
  });

  // Bridge internal EventBus domain events to Socket.IO rooms
  const unsubscribers = [
    eventBus.on('route.created', (payload) => {
      io.to('traffic')
        .to(`hub:${payload.sourceHub}`)
        .to(`hub:${payload.destinationHub}`)
        .emit('route:created', payload);
    }),

    eventBus.on('route.blocked', (payload) => {
      io.to('traffic')
        .to(`hub:${payload.sourceHub}`)
        .to(`hub:${payload.destinationHub}`)
        .emit('route:blocked', payload);
    }),

    eventBus.on('traffic.updated', (payload) => {
      io.to('traffic').emit('traffic:updated', payload);
    }),

    eventBus.on('delivery.rerouted', (payload) => {
      io.to('traffic')
        .to(`delivery:${payload.deliveryId}`)
        .emit('delivery:rerouted', payload);
    }),

    eventBus.on('delivery.unroutable', (payload) => {
      io.to('traffic')
        .to(`delivery:${payload.deliveryId}`)
        .to(`hub:${payload.sourceHub}`)
        .to(`hub:${payload.destinationHub}`)
        .emit('delivery:unroutable', payload);
    }),

    eventBus.on('recalculation.completed', (payload) => {
      io.to('traffic').emit('recalculation:completed', payload);
    }),
  ];

  const close = async (): Promise<void> => {
    for (const unsubscribe of unsubscribers) {
      unsubscribe();
    }
    await new Promise<void>((resolve) => {
      io.close(() => resolve());
    });
    logger.info('Socket.IO server closed gracefully');
  };

  return { io, close };
};
