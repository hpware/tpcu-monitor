import { authorized } from '../../../lib/session.ts';
import { catalog } from '../../../lib/devices.ts';
import { overridden, setOverride, setEnabled } from '../../../lib/store.ts';
import type { Override } from '../../../lib/types';

export const runtime = 'nodejs';

const MAX_REASON_LENGTH = 500;
const MAX_SOURCE_LENGTH = 2048;

function json(status: number, body: Record<string, unknown>, headers?: Record<string, string>): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json', ...headers },
  });
}


function isKnownServiceId(value: unknown): value is string {
  return typeof value === 'string' && catalog().some((service) => service.id === value);
}

function isValidSource(value: unknown): value is string {
  if (typeof value !== 'string') return false;
  const trimmed = value.trim();
  if (!trimmed || trimmed.length > MAX_SOURCE_LENGTH) return false;
  let url: URL;
  try {
    url = new URL(trimmed);
  } catch {
    return false;
  }
  if (url.protocol !== 'https:') return false;
  if (url.username !== '' || url.password !== '') return false;
  if (url.port !== '') return false;
  const host = url.hostname.toLowerCase();
  if (host !== 'tpcu.edu.tw' && !host.endsWith('.tpcu.edu.tw')) return false;
  if (host.startsWith('.')) return false;
  if (url.pathname === '' || url.pathname === '/') return false;
  return true;
}

function parseReason(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  if (!trimmed || trimmed.length > MAX_REASON_LENGTH) return null;
  return trimmed;
}

async function readJsonObject(request: Request): Promise<Record<string, unknown> | null> {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return null;
  }
  if (typeof body !== 'object' || body === null || Array.isArray(body)) return null;
  return body as Record<string, unknown>;
}

export async function PUT(request: Request): Promise<Response> {
  if (!authorized(request)) return json(401, { error: 'Unauthorized' });

  const body = await readJsonObject(request);
  if (!body) return json(400, { error: 'Invalid JSON body' });

  if (!isKnownServiceId(body.id)) return json(400, { error: 'Unknown service id' });

  const reason = parseReason(body.reason);
  if (reason === null) return json(400, { error: `Reason must be nonblank and at most ${MAX_REASON_LENGTH} characters` });

  if (!isValidSource(body.source)) {
    return json(400, { error: 'Source must be an https tpcu.edu.tw announcement URL with a path and no credentials' });
  }

  if(body.kind!==undefined && body.kind!=='offline' && body.kind!=='blocked') return json(400,{error:'Invalid notice type'})
  // Editing a notice keeps its start, so history and feed IDs stay intact.
  const since = overridden(body.id)?.since ?? Date.now()
  const override: Override = { kind:body.kind==='blocked'?'blocked':'offline', reason, source: body.source.trim(), since };
  setOverride(body.id, override);
  return json(200, { id: body.id, override });
}

export async function DELETE(request: Request): Promise<Response> {
  if (!authorized(request)) return json(401, { error: 'Unauthorized' });

  const body = await readJsonObject(request);
  if (!body) return json(400, { error: 'Invalid JSON body' });

  if (!isKnownServiceId(body.id)) return json(400, { error: 'Unknown service id' });

  setOverride(body.id, null);
  return json(200, { id: body.id, override: null });
}

export async function GET(): Promise<Response> {
  return json(405, { error: 'Method Not Allowed' }, { allow: 'PUT, DELETE, PATCH' });
}

export async function POST(): Promise<Response> {
  return json(405, { error: 'Method Not Allowed' }, { allow: 'PUT, DELETE, PATCH' });
}

export async function PATCH(request:Request) {
  if(!authorized(request)) return json(401,{error:'Unauthorized'})
  const body=await readJsonObject(request)
  if(!body || !isKnownServiceId(body.id) || typeof body.enabled!=='boolean') return json(400,{error:'Invalid service'})
  setEnabled(body.id,body.enabled)
  return json(200,{id:body.id,enabled:body.enabled})
}
