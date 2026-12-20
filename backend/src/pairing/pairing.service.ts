import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { networkInterfaces } from 'node:os';
import { randomInt } from 'node:crypto';
import { PrismaService } from '../prisma/prisma.service';

export type PairingStatus = 'valid' | 'expired' | 'unknown';

const CODE_ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
const CODE_LENGTH = 6;
const CODE_TTL_MS = 10 * 60 * 1000; // 10 minutes
const MOBILE_TOKEN_TTL = '2h';
const FRONTEND_PORT = 5173;

export interface ConnectedDeviceView {
  id: string;
  sessionCode: string;
  name: string;
  role: string;
  ip: string;
  payloadCount: number;
  connectedAt: string;
  lastSeenAt: string;
  online: boolean;
}

/** Best-effort human label from a User-Agent string. */
export function deviceNameFromUserAgent(userAgent: string): string {
  const ua = userAgent || '';
  if (/iPhone/i.test(ua)) return 'iPhone';
  if (/iPad/i.test(ua)) return 'iPad';
  if (/Android/i.test(ua)) return 'Android';
  if (/Windows/i.test(ua)) return 'Windows';
  if (/Macintosh|Mac OS X/i.test(ua)) return 'Mac';
  if (/Linux/i.test(ua)) return 'Linux';
  return 'Mobile Device';
}

@Injectable()
export class PairingService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jwtService: JwtService,
  ) {}

  /** Generate a 6 character uppercase alphanumeric code unique among sessions. */
  private async generateCode(): Promise<string> {
    for (let attempt = 0; attempt < 20; attempt += 1) {
      let code = '';
      for (let i = 0; i < CODE_LENGTH; i += 1) {
        code += CODE_ALPHABET[randomInt(CODE_ALPHABET.length)];
      }
      const existing = await this.prisma.pairingSession.findUnique({
        where: { code },
      });
      if (!existing) return code;
    }
    throw new Error('Unable to generate a unique pairing code');
  }

  /** Create a short-lived pairing session for the desktop dashboard. */
  async createSession(): Promise<{ code: string; expiresAt: string }> {
    const code = await this.generateCode();
    const expiresAt = new Date(Date.now() + CODE_TTL_MS);
    await this.prisma.pairingSession.create({
      data: { code, expiresAt },
    });
    return { code, expiresAt: expiresAt.toISOString() };
  }

  /** Public lookup for the phone before it exchanges the code for a token. */
  async getStatus(code: string): Promise<{
    status: PairingStatus;
    expiresAt?: string;
  }> {
    const session = await this.prisma.pairingSession.findUnique({
      where: { code: code.trim().toUpperCase() },
    });
    if (!session) return { status: 'unknown' };
    if (session.expiresAt.getTime() <= Date.now()) {
      return { status: 'expired', expiresAt: session.expiresAt.toISOString() };
    }
    return { status: 'valid', expiresAt: session.expiresAt.toISOString() };
  }

  /** LAN address and frontend port shown on the Connect page. */
  getInfo(): { lanIp: string; frontendPort: number } {
    let lanIp = '127.0.0.1';
    const interfaces = networkInterfaces();
    outer: for (const addresses of Object.values(interfaces)) {
      for (const address of addresses ?? []) {
        if (address.family === 'IPv4' && !address.internal) {
          lanIp = address.address;
          break outer;
        }
      }
    }
    return { lanIp, frontendPort: FRONTEND_PORT };
  }

  /**
   * Exchange a valid pairing code for a 2 hour mobile token and record the
   * device. A reconnect on the same code replaces the existing device row.
   */
  async exchangeToken(
    code: string,
    meta: { userAgent?: string; ip?: string },
  ): Promise<{
    accessToken: string;
    scope: 'mobile';
    session: { code: string; expiresAt: string; connectedAt: string };
    device: ConnectedDeviceView;
  }> {
    const normalized = code.trim().toUpperCase();
    const session = await this.prisma.pairingSession.findUnique({
      where: { code: normalized },
    });
    if (!session) {
      throw new BadRequestException('Kode pairing tidak dikenal.');
    }
    if (session.expiresAt.getTime() <= Date.now()) {
      throw new BadRequestException('Kode pairing sudah kedaluwarsa.');
    }

    const userAgent = meta.userAgent?.trim() || 'Unknown';
    const ip = meta.ip?.trim() || 'unknown';
    const name = deviceNameFromUserAgent(userAgent);
    const now = new Date();

    const existing = await this.prisma.connectedDevice.findFirst({
      where: { sessionCode: normalized },
    });
    const device = existing
      ? await this.prisma.connectedDevice.update({
          where: { id: existing.id },
          data: { name, ip, userAgent, lastSeenAt: now },
        })
      : await this.prisma.connectedDevice.create({
          data: { sessionCode: normalized, name, ip, userAgent, connectedAt: now, lastSeenAt: now },
        });

    const updatedSession = await this.prisma.pairingSession.update({
      where: { code: normalized },
      data: { connectedAt: now, deviceName: name, deviceIp: ip, userAgent },
    });

    const accessToken = await this.jwtService.signAsync(
      {
        sub: device.id,
        scope: 'mobile',
        pairing: true,
        sessionCode: normalized,
      },
      { expiresIn: MOBILE_TOKEN_TTL },
    );

    return {
      accessToken,
      scope: 'mobile',
      session: {
        code: updatedSession.code,
        expiresAt: updatedSession.expiresAt.toISOString(),
        connectedAt: updatedSession.connectedAt!.toISOString(),
      },
      device: this.toDeviceView(device),
    };
  }

  /** Validate a pairing session exists and is usable by a phone token. */
  async requireActiveSession(code: string) {
    const session = await this.prisma.pairingSession.findUnique({
      where: { code },
    });
    if (!session) {
      throw new NotFoundException('Pairing session not found');
    }
    if (!session.connectedAt && session.expiresAt.getTime() <= Date.now()) {
      throw new BadRequestException('Pairing session expired');
    }
    return session;
  }

  async listDevices(onlineCodes: Set<string> = new Set()): Promise<ConnectedDeviceView[]> {
    const rows = await this.prisma.connectedDevice.findMany({
      orderBy: { connectedAt: 'desc' },
    });
    return rows.map((row) => this.toDeviceView(row, onlineCodes));
  }

  async upsertDeviceFromSocket(
    sessionCode: string,
    meta: { userAgent?: string; ip?: string },
  ): Promise<ConnectedDeviceView> {
    const userAgent = meta.userAgent?.trim() || 'Unknown';
    const ip = meta.ip?.trim() || 'unknown';
    const name = deviceNameFromUserAgent(userAgent);
    const now = new Date();
    const existing = await this.prisma.connectedDevice.findFirst({
      where: { sessionCode },
    });
    const device = existing
      ? await this.prisma.connectedDevice.update({
          where: { id: existing.id },
          data: { name, ip, userAgent, lastSeenAt: now },
        })
      : await this.prisma.connectedDevice.create({
          data: { sessionCode, name, ip, userAgent, connectedAt: now, lastSeenAt: now },
        });
    await this.prisma.pairingSession.updateMany({
      where: { code: sessionCode },
      data: { connectedAt: now, deviceName: name, deviceIp: ip, userAgent },
    });
    return this.toDeviceView(device);
  }

  async incrementPayloadCount(sessionCode: string): Promise<ConnectedDeviceView | null> {
    const existing = await this.prisma.connectedDevice.findFirst({
      where: { sessionCode },
    });
    if (!existing) return null;
    const device = await this.prisma.connectedDevice.update({
      where: { id: existing.id },
      data: { payloadCount: { increment: 1 }, lastSeenAt: new Date() },
    });
    return this.toDeviceView(device);
  }

  async removeDeviceBySession(sessionCode: string): Promise<void> {
    // Keep the row so /devices can show the last known device with online=false.
    const existing = await this.prisma.connectedDevice.findFirst({
      where: { sessionCode },
    });
    if (existing) {
      await this.prisma.connectedDevice.update({
        where: { id: existing.id },
        data: { lastSeenAt: new Date() },
      });
    }
  }

  private toDeviceView(
    row: {
      id: string;
      sessionCode: string;
      name: string;
      ip: string;
      payloadCount: number;
      connectedAt: Date;
      lastSeenAt: Date;
    },
    onlineCodes: Set<string> = new Set(),
  ): ConnectedDeviceView {
    return {
      id: row.id,
      sessionCode: row.sessionCode,
      name: row.name,
      role: 'Mobile Client',
      ip: row.ip,
      payloadCount: row.payloadCount,
      connectedAt: row.connectedAt.toISOString(),
      lastSeenAt: row.lastSeenAt.toISOString(),
      online: onlineCodes.has(row.sessionCode),
    };
  }
}
