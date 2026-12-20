import { BadRequestException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { PairingService, deviceNameFromUserAgent } from './pairing.service';

function makePrisma() {
  const sessions: any[] = [];
  const devices: any[] = [];
  return {
    sessions,
    devices,
    pairingSession: {
      findUnique: jest.fn(async ({ where }: any) =>
        sessions.find((s) => s.code === where.code) ?? null,
      ),
      create: jest.fn(async ({ data }: any) => {
        const row = { id: `ps-${sessions.length + 1}`, createdAt: new Date(), ...data };
        sessions.push(row);
        return row;
      }),
      update: jest.fn(async ({ where, data }: any) => {
        const row = sessions.find((s) => s.code === where.code);
        Object.assign(row, data);
        return row;
      }),
      updateMany: jest.fn(async ({ where, data }: any) => {
        const row = sessions.find((s) => s.code === where.code);
        if (row) Object.assign(row, data);
        return { count: row ? 1 : 0 };
      }),
    },
    connectedDevice: {
      findFirst: jest.fn(async ({ where }: any) =>
        devices.find((d) => d.sessionCode === where.sessionCode) ?? null,
      ),
      findMany: jest.fn(async () => [...devices]),
      create: jest.fn(async ({ data }: any) => {
        const row = { id: `cd-${devices.length + 1}`, ...data };
        devices.push(row);
        return row;
      }),
      update: jest.fn(async ({ where, data }: any) => {
        const row = devices.find((d) => d.id === where.id);
        for (const [key, value] of Object.entries(data)) {
          if (value && typeof value === 'object' && 'increment' in (value as any)) {
            row[key] = (row[key] ?? 0) + (value as any).increment;
          } else {
            row[key] = value;
          }
        }
        return row;
      }),
    },
  };
}

describe('PairingService', () => {
  let prisma: ReturnType<typeof makePrisma>;
  let service: PairingService;
  let jwt: JwtService;

  beforeEach(() => {
    prisma = makePrisma();
    jwt = new JwtService({ secret: 'test-secret-abc' });
    service = new PairingService(prisma as any, jwt);
  });

  it('creates a 6 character uppercase alphanumeric code with a 10 minute expiry', async () => {
    const before = Date.now();
    const result = await service.createSession();
    expect(result.code).toMatch(/^[A-Z0-9]{6}$/);
    const delta = new Date(result.expiresAt).getTime() - before;
    expect(delta).toBeGreaterThan(9 * 60 * 1000);
    expect(delta).toBeLessThanOrEqual(10 * 60 * 1000 + 1000);
  });

  it('reports valid, expired and unknown codes', async () => {
    await expect(service.getStatus('ZZZZZZ')).resolves.toEqual({ status: 'unknown' });
    const { code } = await service.createSession();
    await expect(service.getStatus(code.toLowerCase())).resolves.toMatchObject({ status: 'valid' });
    prisma.sessions[0].expiresAt = new Date(Date.now() - 1000);
    await expect(service.getStatus(code)).resolves.toMatchObject({ status: 'expired' });
  });

  it('exchanges a valid code for a mobile pairing token and upserts the device', async () => {
    const { code } = await service.createSession();
    const first = await service.exchangeToken(code, {
      userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X)',
      ip: '192.168.1.50',
    });
    expect(first.scope).toBe('mobile');
    expect(first.device.name).toBe('iPhone');
    const decoded = jwt.verify(first.accessToken) as any;
    expect(decoded).toMatchObject({
      scope: 'mobile',
      pairing: true,
      sessionCode: code,
    });
    expect(prisma.devices).toHaveLength(1);

    // A reconnect on the same code replaces the device row rather than adding another.
    await service.exchangeToken(code, {
      userAgent: 'Mozilla/5.0 (Android 14)',
      ip: '192.168.1.51',
    });
    expect(prisma.devices).toHaveLength(1);
    expect(prisma.devices[0].name).toBe('Android');
  });

  it('rejects unknown and expired codes', async () => {
    await expect(
      service.exchangeToken('NOPE00', { userAgent: 'x', ip: '1.1.1.1' }),
    ).rejects.toBeInstanceOf(BadRequestException);
    const { code } = await service.createSession();
    prisma.sessions[0].expiresAt = new Date(Date.now() - 1000);
    await expect(
      service.exchangeToken(code, { userAgent: 'x', ip: '1.1.1.1' }),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('returns lanIp and frontendPort 5173', () => {
    const info = service.getInfo();
    expect(info.frontendPort).toBe(5173);
    expect(typeof info.lanIp).toBe('string');
    expect(info.lanIp.length).toBeGreaterThan(0);
  });

  it('derives a readable device name from the user agent', () => {
    expect(deviceNameFromUserAgent('Mozilla/5.0 (Linux; Android 14)')).toBe('Android');
    expect(deviceNameFromUserAgent('')).toBe('Mobile Device');
  });

  it('increments payloadCount for the session device', async () => {
    const { code } = await service.createSession();
    await service.exchangeToken(code, { userAgent: 'Android', ip: '1.1.1.1' });
    const updated = await service.incrementPayloadCount(code);
    expect(updated?.payloadCount).toBe(1);
  });
});
