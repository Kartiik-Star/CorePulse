// Optional Cloudflare Worker for TRUE server-side secret-link + password moderation.
// Deploy free on Cloudflare Workers with a KV namespace bound as `SKINS_KV`.
//
// Required Environment Variables (set via Cloudflare Dashboard Secrets — NEVER commit to Git!):
//   ADMIN_SECRET_PATH  -> random slug, e.g. "kartiik-approve-8f3k9m"
//   ADMIN_PASSWORD     -> strong private password (verified strictly on the server)
//   ALLOWED_ORIGIN     -> your GitHub Pages origin, e.g. "https://kartiik-star.github.io"
//
// Endpoints:
//   GET  /approved                        -> Public list of owner-approved skins
//   POST /submit                          -> Anyone submits a sanitized .cpskin.json (status: pending)
//   GET  /admin/<ADMIN_SECRET_PATH>/queue -> Owner views pending queue (Bearer ADMIN_PASSWORD)
//   POST /admin/<ADMIN_SECRET_PATH>/decide -> Owner approves or rejects ({ id, action: "approve"|"reject" })

const HEX_RE = /^#[0-9a-fA-F]{6}$/;
const LAYOUTS = ['stacked', 'bar', 'compact', 'graph', 'pill', 'grid', 'ticker'];

function corsHeaders(env, req) {
  const origin = req.headers.get('Origin') || '';
  const allow = env.ALLOWED_ORIGIN && origin === env.ALLOWED_ORIGIN ? origin : env.ALLOWED_ORIGIN || '*';
  return {
    'Access-Control-Allow-Origin': allow,
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization',
  };
}

function json(data, status, env, req) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json', ...corsHeaders(env, req) },
  });
}

function sanitizeSkin(input) {
  if (!input || typeof input !== 'object' || input.format !== 'corepulse-skin') return null;
  const cleanStr = (v, fb, max) =>
    typeof v === 'string' ? v.replace(/[<>"'`]/g, '').trim().slice(0, max) || fb : fb;
  const cleanHex = (v, fb) => (typeof v === 'string' && HEX_RE.test(v) ? v.toUpperCase() : fb);
  return {
    format: 'corepulse-skin',
    schemaVersion: 1,
    id: `sub-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
    name: cleanStr(input.name, 'Untitled Skin', 40),
    author: cleanStr(input.author, 'Community', 40),
    version: cleanStr(input.version, '1.0.0', 16),
    category: cleanStr(input.category, 'Gaming', 24),
    description: cleanStr(input.description, 'Community skin.', 160),
    headerTitle: cleanStr(input.headerTitle, 'COREPULSE', 22),
    layout: LAYOUTS.includes(input.layout) ? input.layout : 'grid',
    fontFamily: ['mono', 'system-mono', 'sans'].includes(input.fontFamily) ? input.fontFamily : 'mono',
    fontScale: ['compact', 'standard', 'large'].includes(input.fontScale) ? input.fontScale : 'standard',
    paddingScale: ['tight', 'normal', 'comfortable'].includes(input.paddingScale) ? input.paddingScale : 'normal',
    bgColor: cleanHex(input.bgColor, '#0A1320'),
    borderColor: cleanHex(input.borderColor, '#2B425E'),
    accentColor: cleanHex(input.accentColor, '#38BDF8'),
    labelColor: cleanHex(input.labelColor, '#94A3B8'),
    valueColor: cleanHex(input.valueColor, '#F1F5F9'),
    opacityPct: Math.max(20, Math.min(100, Math.round(Number(input.opacityPct) || 88))),
    borderRadius: Math.max(0, Math.min(24, Math.round(Number(input.borderRadius) || 10))),
    borderWidth: Math.max(0, Math.min(3, Math.round(Number(input.borderWidth) || 1))),
    borderStyle: ['solid', 'dashed', 'none'].includes(input.borderStyle) ? input.borderStyle : 'solid',
    backdropBlur: Boolean(input.backdropBlur),
    glowStrength: Math.max(0, Math.min(20, Math.round(Number(input.glowStrength) || 0))),
    activeItems: Array.isArray(input.activeItems)
      ? input.activeItems.filter((k) => typeof k === 'string').slice(0, 36)
      : [],
    submittedAt: new Date().toISOString(),
  };
}

function isAuthorized(req, env) {
  const auth = req.headers.get('Authorization') || '';
  const expected = `Bearer ${env.ADMIN_PASSWORD || ''}`;
  return Boolean(env.ADMIN_PASSWORD) && auth === expected;
}

export default {
  async fetch(req, env) {
    if (req.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: corsHeaders(env, req) });
    }
    const url = new URL(req.url);
    const path = url.pathname;

    // 1. Public approved skins
    if (path === '/approved' && req.method === 'GET') {
      const approved = (await env.SKINS_KV.get('approved', { type: 'json' })) || [];
      return json({ skins: approved }, 200, env, req);
    }

    // 2. Public submit -> pending queue ONLY (never auto-published!)
    if (path === '/submit' && req.method === 'POST') {
      const body = await req.json().catch(() => null);
      const skin = sanitizeSkin(body);
      if (!skin) return json({ error: 'Invalid .cpskin.json payload' }, 400, env, req);
      const pending = (await env.SKINS_KV.get('pending', { type: 'json' })) || [];
      pending.unshift(skin);
      await env.SKINS_KV.put('pending', JSON.stringify(pending.slice(0, 200)));
      return json({ ok: true, id: skin.id, status: 'pending_review' }, 201, env, req);
    }

    // 3. Secret owner-only admin routes
    const adminBase = `/admin/${env.ADMIN_SECRET_PATH || '__disabled__'}`;
    if (path === `${adminBase}/queue` && req.method === 'GET') {
      if (!isAuthorized(req, env)) return json({ error: 'Unauthorized' }, 401, env, req);
      const pending = (await env.SKINS_KV.get('pending', { type: 'json' })) || [];
      return json({ pending }, 200, env, req);
    }

    if (path === `${adminBase}/decide` && req.method === 'POST') {
      if (!isAuthorized(req, env)) return json({ error: 'Unauthorized' }, 401, env, req);
      const { id, action } = await req.json().catch(() => ({}));
      const pending = (await env.SKINS_KV.get('pending', { type: 'json' })) || [];
      const target = pending.find((s) => s.id === id);
      if (!target) return json({ error: 'Submission not found' }, 404, env, req);
      const nextPending = pending.filter((s) => s.id !== id);
      await env.SKINS_KV.put('pending', JSON.stringify(nextPending));

      if (action === 'approve') {
        const approved = (await env.SKINS_KV.get('approved', { type: 'json' })) || [];
        approved.unshift(target);
        await env.SKINS_KV.put('approved', JSON.stringify(approved.slice(0, 500)));
      }
      return json({ ok: true, action }, 200, env, req);
    }

    return json({ error: 'Not found' }, 404, env, req);
  },
};
