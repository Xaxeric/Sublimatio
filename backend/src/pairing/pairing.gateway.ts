import { Logger, UseGuards } from '@nestjs/common';
import {
  ConnectedSocket,
  MessageBody,
  OnGatewayConnection,
  OnGatewayDisconnect,
  SubscribeMessage,
  WebSocketGateway,
  WebSocketServer,
} from '@nestjs/websockets';
import { JwtService } from '@nestjs/jwt';
import { Server, Socket } from 'socket.io';
import { PayloadsService } from '../payloads/payloads.service';
import { PairingService } from './pairing.service';
import type { JwtPayload } from '../auth/strategies/jwt.strategy';

const DASHBOARD_ROOM = 'dashboard';
const PHONE_ROOM = 'phones';

interface PhoneSendPayload {
  name?: string;
  type?: string;
  content?: string;
  totalTTL?: number;
}

/**
 * Socket.IO gateway for real phone pairing.
 *
 * - `dashboard:join` (desktop scope) joins the dashboard room and receives
 *   the current device list.
 * - `phone:join` / `phone:send` (mobile pairing scope) register the phone,
 *   persist its payload, and push `payload:new` to the dashboard room.
 * - validation failures are reported back as `phone:error` on the socket.
 */
@WebSocketGateway({
  cors: {
    origin: (process.env.CORS_ORIGIN ?? 'http://localhost:5173')
      .split(',')
      .map((origin) => origin.trim())
      .filter(Boolean),
  },
})
export class PairingGateway implements OnGatewayConnection, OnGatewayDisconnect {
  @WebSocketServer()
  server: Server;

  private readonly logger = new Logger(PairingGateway.name);
  // Session codes with a live phone socket, used to mark devices online.
  private readonly onlineSessions = new Set<string>();

  constructor(
    private readonly pairingService: PairingService,
    private readonly payloadsService: PayloadsService,
    private readonly jwtService: JwtService,
  ) {}

  private parseToken(socket: Socket): JwtPayload | null {
    const raw =
      socket.handshake.auth?.token ||
      socket.handshake.headers.authorization?.replace(/^Bearer\s+/i, '');
    if (!raw) return null;
    try {
      return this.jwtService.verify(raw) as JwtPayload;
    } catch {
      return null;
    }
  }

  handleConnection(socket: Socket) {
    socket.data.jwt = this.parseToken(socket);
  }

  async handleDisconnect(socket: Socket) {
    const payload = socket.data.jwt as JwtPayload | undefined;
    if (payload?.pairing && payload.sessionCode) {
      this.onlineSessions.delete(payload.sessionCode);
      await this.safe(() =>
        this.pairingService.removeDeviceBySession(payload.sessionCode!),
      );
      await this.emitDevices();
    }
  }

  @SubscribeMessage('dashboard:join')
  async onDashboardJoin(@ConnectedSocket() socket: Socket) {
    const payload = this.parseToken(socket) ?? (socket.data.jwt as JwtPayload | undefined);
    if (!payload || payload.scope !== 'desktop') {
      socket.emit('dashboard:error', { message: 'Desktop session required' });
      return;
    }
    await socket.join(DASHBOARD_ROOM);
    const devices = await this.safe(
      () => this.pairingService.listDevices(this.onlineSessions),
      [],
    );
    socket.emit('devices:update', { devices });
  }

  @SubscribeMessage('phone:join')
  async onPhoneJoin(
    @ConnectedSocket() socket: Socket,
    @MessageBody() body: { code?: string },
  ) {
    const payload = this.parseToken(socket) ?? (socket.data.jwt as JwtPayload | undefined);
    const code = (payload?.sessionCode || body?.code || '').trim().toUpperCase();
    if (!payload?.pairing || payload.scope !== 'mobile' || !code) {
      socket.emit('phone:error', { message: 'Mobile pairing token required' });
      return;
    }
    try {
      await this.pairingService.requireActiveSession(code);
    } catch (error) {
      socket.emit('phone:error', {
        message: error instanceof Error ? error.message : 'Invalid session',
      });
      return;
    }
    const device = await this.safe(
      () =>
        this.pairingService.upsertDeviceFromSocket(code, {
          userAgent: socket.handshake.headers['user-agent'],
          ip: socket.handshake.address,
        }),
      null,
    );
    await socket.join(PHONE_ROOM);
    socket.data.sessionCode = code;
    this.onlineSessions.add(code);
    socket.emit('phone:joined', {
      code,
      device,
      message: device
        ? `Connected as ${device.name}`
        : 'Connected',
    });
    await this.emitDevices();
  }

  @SubscribeMessage('phone:send')
  async onPhoneSend(
    @ConnectedSocket() socket: Socket,
    @MessageBody() body: PhoneSendPayload,
  ) {
    const payload = this.parseToken(socket) ?? (socket.data.jwt as JwtPayload | undefined);
    if (!payload?.pairing || payload.scope !== 'mobile' || !payload.sessionCode) {
      socket.emit('phone:error', { message: 'Mobile pairing token required' });
      return;
    }
    const code = payload.sessionCode;
    try {
      await this.pairingService.requireActiveSession(code);
    } catch (error) {
      socket.emit('phone:error', {
        message: error instanceof Error ? error.message : 'Invalid session',
      });
      return;
    }

    const name = body?.name?.trim();
    const type = body?.type?.trim();
    const content = body?.content?.trim();
    if (!name || name.length < 3) {
      socket.emit('phone:error', { message: 'Nama payload minimal 3 karakter.' });
      return;
    }
    if (type !== 'image' && type !== 'text') {
      socket.emit('phone:error', { message: 'Tipe payload harus image atau text.' });
      return;
    }
    if (!content) {
      socket.emit('phone:error', { message: 'Konten payload tidak boleh kosong.' });
      return;
    }

    try {
      const created = await this.payloadsService.create({
        name,
        type: type as 'image' | 'text',
        content,
        device: `Mobile (${code})`,
        totalTTL: typeof body.totalTTL === 'number' ? body.totalTTL : 300,
        remainingTTL: typeof body.totalTTL === 'number' ? body.totalTTL : 300,
      });
      const device = await this.safe(
        () => this.pairingService.incrementPayloadCount(code),
        null,
      );
      this.server.to(DASHBOARD_ROOM).emit('payload:new', { payload: created, device });
      socket.emit('phone:sent', { payload: created });
      await this.emitDevices();
    } catch (error) {
      socket.emit('phone:error', {
        message: error instanceof Error ? error.message : 'Payload failed',
      });
    }
  }

  private async emitDevices() {
    const devices = await this.safe(
      () => this.pairingService.listDevices(this.onlineSessions),
      [],
    );
    this.server.to(DASHBOARD_ROOM).emit('devices:update', { devices });
  }

  private async safe<T>(fn: () => Promise<T>, fallback?: T): Promise<T> {
    try {
      return await fn();
    } catch (error) {
      this.logger.warn(
        `pairing gateway error: ${error instanceof Error ? error.message : String(error)}`,
      );
      return fallback as T;
    }
  }
}
