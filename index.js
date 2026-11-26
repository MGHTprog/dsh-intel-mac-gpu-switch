import { supportsGpuSwitch } from './hardware.js';
import { InvalidModeFile, isMode, modePath, modes, readMode, writeMode } from './mode-store.js';

export const name = 'dsh-intel-mac-gpu-switch';
export const inject = ['connection', 'tools'];
const routePath = '/api/dsh-intel-mac-gpu-switch.mode';
const noStore = { 'Cache-Control': 'no-store' };
const json = (value, status = 200) => Response.json(value, { status, headers: noStore });
const modeField = { type: 'string', enum: modes };

export async function apply(ctx) {
  const supported = await supportsGpuSwitch();
  const path = modePath();
  ctx.effect(() => ctx.connection.fetch.register({
    path: routePath,
    methods: ['GET', 'POST'],
    requestBody: 'buffered',
    async fetch(request) {
      if (!supported) return json({ error: 'unsupported-platform' }, 404);
      if (request.method === 'GET') {
        try {
          return json({ mode: await readMode(path) });
        } catch (error) {
          if (error instanceof InvalidModeFile) return json({ error: 'invalid-mode-file' }, 409);
          return json({ error: 'read-failed' }, 500);
        }
      }
      if (request.headers.get('content-type')?.split(';')[0].trim().toLowerCase() !== 'application/json') {
        return json({ error: 'invalid-mode' }, 400);
      }
      let body;
      try {
        body = JSON.parse(await request.text());
      } catch {
        return json({ error: 'invalid-mode' }, 400);
      }
      if (!isMode(body?.mode)) return json({ error: 'invalid-mode' }, 400);
      request.signal.throwIfAborted();
      try {
        return json({ mode: await writeMode(path, body.mode) });
      } catch {
        return json({ error: 'write-failed' }, 500);
      }
    },
  }));
  if (!supported) return;
  ctx.effect(() => ctx.tools.register({
    name: 'dsh_intel_mac_gpu_preference',
    description: 'Read or explicitly save the GPU preference for the next manual DSH GPU Launcher run on an Intel Mac. Omit mode to read. Set a mode only when the user asks. This does not switch the live GPU, change system policy, or quit the app.',
    parameters: { type: 'object', properties: { mode: modeField }, additionalProperties: false },
    output: {
      schema: {
        type: 'object',
        properties: { mode: modeField, saved: { type: 'boolean' } },
        required: ['mode', 'saved'],
        additionalProperties: false,
      },
      render(_args, { mode, saved }) {
        return [{ type: 'text', text: saved ? `Saved ${mode} for the next DSH GPU Launcher run. The running app was not changed.` : `Saved launch preference: ${mode}.` }];
      },
    },
    async execute({ mode }) {
      if (mode === undefined) return { mode: await readMode(path), saved: false };
      return { mode: await writeMode(path, mode), saved: true };
    },
  }));
}
