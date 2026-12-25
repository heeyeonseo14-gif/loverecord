'use strict';

// Same-origin, allow-listed NetEase Cloud Music endpoints for LOVE RECORD.
// Cookies are accepted only in POST bodies and are never persisted server-side.
const ncm = require('@mf-creations/neteasecloudmusicapi');

function normalizeCookie(value) {
  if (!value) return '';
  const source = Array.isArray(value)
    ? value.map((part) => String(part).split(';', 1)[0])
    : (typeof value === 'object'
      ? Object.entries(value).map(([key, val]) => `${key}=${val}`)
      : String(value).split(';'));
  const attributes = new Set(['path', 'expires', 'max-age', 'samesite', 'httponly', 'secure', 'domain', 'priority', 'partitioned']);
  return source
    .map((part) => String(part).trim())
    .filter((part) => /^[^=;\s]+=/.test(part) && !attributes.has(part.split('=', 1)[0].trim().toLowerCase()))
    .join('; ');
}

function json(res, status, payload) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store, private, max-age=0');
  res.setHeader('Pragma', 'no-cache');
  res.end(JSON.stringify(payload));
}

const handlers = {
  'qr-key': (body) => ncm.login_qr_key({ timestamp: Date.now() }),
  'qr-create': (body) => ncm.login_qr_create({ key: String(body.key || ''), qrimg: 'true' }),
  'qr-check': (body) => ncm.login_qr_check({
    key: String(body.key || ''),
    cookie: normalizeCookie(body.cookie),
    noCookie: body.noCookie === true || body.noCookie === 'true' ? 'true' : undefined,
  }),
  'login-status': (body) => ncm.login_status({ cookie: normalizeCookie(body.cookie) }),
  'user-account': (body) => ncm.user_account({ cookie: normalizeCookie(body.cookie) }),
  likelist: (body) => ncm.likelist({ uid: String(body.uid || ''), cookie: normalizeCookie(body.cookie) }),
  'song-detail': (body) => ncm.song_detail({ ids: String(body.ids || ''), cookie: normalizeCookie(body.cookie) }),
  'song-url-v1': (body) => ncm.song_url_v1({
    id: String(body.id || ''),
    level: String(body.level || 'exhigh'),
    cookie: normalizeCookie(body.cookie),
  }),
  'song-url': (body) => ncm.song_url({
    id: String(body.id || ''),
    br: Number(body.br || 320000),
    cookie: normalizeCookie(body.cookie),
  }),
};

module.exports = async function neteaseHandler(req, res) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return json(res, 405, { code: 405, message: 'Method Not Allowed' });
  }

  // Reject cross-origin browser calls; the PWA talks to this route on its own origin.
  const origin = req.headers.origin;
  const requestHost = String(req.headers['x-forwarded-host'] || req.headers.host || '').toLowerCase();
  if (origin) {
    try {
      const originHost = new URL(origin).host.toLowerCase();
      if (!requestHost || originHost !== requestHost) {
        return json(res, 403, { code: 403, message: 'Cross-origin request blocked' });
      }
    } catch {
      return json(res, 403, { code: 403, message: 'Invalid request origin' });
    }
  }

  const body = req.body && typeof req.body === 'object' ? req.body : {};
  const action = String(body.action || '');
  const run = handlers[action];
  if (!run) return json(res, 400, { code: 400, message: 'Unsupported NetEase action' });

  // Keep each operation narrow and avoid forwarding arbitrary caller-supplied method names.
  if (action === 'qr-create' && !body.key) return json(res, 400, { code: 400, message: 'Missing QR key' });
  if (action === 'qr-check' && !body.key) return json(res, 400, { code: 400, message: 'Missing QR key' });
  if (action === 'likelist' && !body.uid) return json(res, 400, { code: 400, message: 'Missing user ID' });
  if (action === 'song-detail' && !body.ids) return json(res, 400, { code: 400, message: 'Missing song IDs' });
  if ((action === 'song-url' || action === 'song-url-v1') && !/^\d+$/.test(String(body.id || ''))) {
    return json(res, 400, { code: 400, message: 'Invalid song ID' });
  }

  try {
    const result = await run(body);
    const status = Number(result && result.status) || 200;
    const responseBody = result && result.body && typeof result.body === 'object'
      ? { ...result.body }
      : (result && typeof result === 'object' ? { ...result } : { data: result });
    const cookie = normalizeCookie(result && result.cookie);
    if (cookie) responseBody.__lrCookie = cookie;
    if (responseBody.cookie) responseBody.cookie = normalizeCookie(responseBody.cookie);
    return json(res, status, responseBody);
  } catch (error) {
    // Do not log request bodies: they may contain a live NetEase account cookie.
    return json(res, 502, {
      code: 502,
      message: String(error && error.message || 'NetEase service request failed').slice(0, 240),
    });
  }
};
