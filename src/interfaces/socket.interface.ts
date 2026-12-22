import { Server } from 'socket.io';

export interface SocketServerHandle {
  io: Server;
  close: () => Promise<void>;
}
