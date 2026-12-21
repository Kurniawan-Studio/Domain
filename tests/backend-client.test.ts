import { afterEach, describe, expect, it, vi } from 'vitest';
import { checkBackendHealth } from '../src/services/backend-client';

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('backend health client', () => {
  it('reports an online Rust backend', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        new Response(
          JSON.stringify({
            status: 'ok',
            service: 'ai-code-editor-backend',
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        ),
      ),
    );

    await expect(checkBackendHealth()).resolves.toBe('online');
  });

  it('reports an offline backend for failed requests', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('connection refused')));

    await expect(checkBackendHealth()).resolves.toBe('offline');
  });

  it('reports offline (never throws) for a non-JSON 200 response', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        new Response('<html>not json</html>', {
          status: 200,
          headers: { 'Content-Type': 'text/html' },
        }),
      ),
    );

    await expect(checkBackendHealth()).resolves.toBe('offline');
  });

  it('reports an offline backend for unhealthy responses', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        new Response(JSON.stringify({ status: 'degraded' }), {
          status: 503,
          headers: { 'Content-Type': 'application/json' },
        }),
      ),
    );

    await expect(checkBackendHealth()).resolves.toBe('offline');
  });
});
