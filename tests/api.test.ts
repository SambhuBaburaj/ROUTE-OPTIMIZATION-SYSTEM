import assert from 'node:assert/strict';
import http from 'node:http';
import { after, before, describe, it } from 'node:test';
import jwt from 'jsonwebtoken';
import { createApp } from '../src/app';
import { env } from '../src/config/env';
import { UserRole } from '../src/types/auth';

interface HttpResponse {
  status: number;
  headers: http.IncomingHttpHeaders;
  text: string;
  json: Record<string, unknown> | null;
}

const request = (
  port: number,
  method: string,
  path: string,
  options: { token?: string; body?: unknown } = {},
): Promise<HttpResponse> => {
  return new Promise((resolve, reject) => {
    const payload = options.body !== undefined ? JSON.stringify(options.body) : undefined;
    const req = http.request(
      {
        host: '127.0.0.1',
        port,
        method,
        path,
        headers: {
          ...(payload ? { 'content-type': 'application/json', 'content-length': Buffer.byteLength(payload) } : {}),
          ...(options.token ? { authorization: `Bearer ${options.token}` } : {}),
        },
      },
      (res) => {
        let text = '';
        res.on('data', (chunk) => {
          text += chunk;
        });
        res.on('end', () => {
          let json: Record<string, unknown> | null = null;
          try {
            json = JSON.parse(text) as Record<string, unknown>;
          } catch {
            json = null;
          }
          resolve({ status: res.statusCode ?? 0, headers: res.headers, text, json });
        });
      },
    );
    req.on('error', reject);
    if (payload) {
      req.write(payload);
    }
    req.end();
  });
};

const signTestToken = (role: UserRole): string =>
  jwt.sign(
    { sub: '507f1f77bcf86cd799439011', email: `${role.toLowerCase()}@test.local`, role },
    env.JWT_SECRET,
    { expiresIn: '1h' },
  );

describe('REST API Middleware, Auth, RBAC, Validation & Docs', () => {
  let server: http.Server;
  let port = 0;

  before(async () => {
    const app = createApp();
    server = app.listen(0);
    await new Promise<void>((resolve) => server.once('listening', () => resolve()));
    const address = server.address();
    if (!address || typeof address === 'string') {
      throw new Error('Failed to resolve ephemeral port');
    }
    port = address.port;
  });

  after(async () => {
    await new Promise<void>((resolve) => server.close(() => resolve()));
  });

  it('serves GET /health with Helmet headers', async () => {
    const res = await request(port, 'GET', '/health');
    assert.ok(res.status === 200 || res.status === 503);
    assert.equal(res.headers['x-content-type-options'], 'nosniff');
    assert.equal(res.json?.success, true);
  });

  it('serves OpenAPI 3.0 spec and HTML docs', async () => {
    const jsonRes = await request(port, 'GET', '/docs/openapi.json');
    assert.equal(jsonRes.status, 200);
    assert.equal(jsonRes.json?.openapi, '3.0.3');

    const htmlRes = await request(port, 'GET', '/docs');
    assert.equal(htmlRes.status, 200);
    assert.ok(htmlRes.text.includes('Logistics Route Optimization System API'));
  });

  it('returns 401 when protected endpoints are called without JWT', async () => {
    const paths = [
      ['POST', '/routes'],
      ['GET', '/optimize?source=507f1f77bcf86cd799439011&destination=507f1f77bcf86cd799439012'],
      ['POST', '/traffic/update'],
      ['GET', '/analytics/top-routes'],
      ['GET', '/api/v1/analytics/cycles'],
    ] as const;

    for (const [method, path] of paths) {
      const res = await request(port, method, path);
      assert.equal(res.status, 401, `${method} ${path} should require auth`);
    }
  });

  it('enforces RBAC (403) when VIEWER attempts ADMIN/DISPATCHER route creation or traffic update', async () => {
    const viewerToken = signTestToken(UserRole.VIEWER);

    const routeRes = await request(port, 'POST', '/routes', {
      token: viewerToken,
      body: {
        sourceHub: '507f1f77bcf86cd799439011',
        destinationHub: '507f1f77bcf86cd799439012',
        distance: 100,
        travelTime: 60,
        fuelCost: 40,
      },
    });
    assert.equal(routeRes.status, 403);

    const trafficRes = await request(port, 'POST', '/traffic/update', {
      token: viewerToken,
      body: { routeId: '507f1f77bcf86cd799439011', trafficMultiplier: 2 },
    });
    assert.equal(trafficRes.status, 403);
  });

  it('returns 400 with Zod validation details for invalid payloads and query params', async () => {
    const adminToken = signTestToken(UserRole.ADMIN);

    const sameHubRes = await request(port, 'POST', '/routes', {
      token: adminToken,
      body: {
        sourceHub: '507f1f77bcf86cd799439011',
        destinationHub: '507f1f77bcf86cd799439011',
        distance: 100,
        travelTime: 60,
        fuelCost: 40,
      },
    });
    assert.equal(sameHubRes.status, 400);
    assert.equal((sameHubRes.json?.error as { code?: string })?.code, 'VALIDATION_ERROR');

    const badOptimizeRes = await request(port, 'GET', '/optimize?source=bad-id&destination=bad-id', {
      token: adminToken,
    });
    assert.equal(badOptimizeRes.status, 400);
    assert.equal((badOptimizeRes.json?.error as { code?: string })?.code, 'VALIDATION_ERROR');

    const badRegisterRes = await request(port, 'POST', '/api/v1/auth/register', {
      body: { name: 'A', email: 'not-an-email', password: '123' },
    });
    assert.equal(badRegisterRes.status, 400);
  });

  it('returns 404 structured JSON for unknown routes and attaches rate-limit headers', async () => {
    const res = await request(port, 'GET', '/api/v1/does-not-exist');
    assert.equal(res.status, 404);
    assert.equal((res.json?.error as { code?: string })?.code, 'ROUTE_NOT_FOUND');
    assert.ok(res.headers['ratelimit-limit']);
  });
});
