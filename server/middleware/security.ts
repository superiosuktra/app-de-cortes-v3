import { Request, Response, NextFunction } from 'express';
import path from 'path';
import dns from 'dns';
import net from 'net';

/**
 * 1. HTTP Security Headers Middleware (CSP, Anti-Clickjacking, Nosniff)
 */
export function securityHeadersMiddleware(_req: Request, res: Response, next: NextFunction) {
  res.removeHeader('X-Powered-By');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'SAMEORIGIN');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=(), payment=()');
  res.setHeader('Cross-Origin-Opener-Policy', 'same-origin-allow-popups');
  res.setHeader(
    'Content-Security-Policy',
    "default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com; img-src 'self' data: https: blob:; media-src 'self' blob:; connect-src 'self'; frame-src 'self' https://www.youtube.com https://www.youtube-nocookie.com; frame-ancestors 'self';"
  );
  // P1 — HSTS: obrigatório em produção para garantir transporte seguro por 2 anos
  if (process.env.NODE_ENV === 'production') {
    res.setHeader('Strict-Transport-Security', 'max-age=63072000; includeSubDomains');
  }
  next();
}

/**
 * 2. Prototype Pollution & Input Sanitization Middleware with 413 response on overflow
 */
function inspectAndSanitize(obj: any, depth: number = 0): { data: any; overflow: boolean } {
  if (depth > 12) {
    return { data: null, overflow: true };
  }

  if (obj === null || typeof obj !== 'object') {
    if (typeof obj === 'string') {
      // If single string exceeds 500KB (e.g. accidental base64 dump in json), signal overflow
      if (obj.length > 500000) {
        return { data: null, overflow: true };
      }
      return { data: obj.replace(/\0/g, ''), overflow: false };
    }
    return { data: obj, overflow: false };
  }

  if (Array.isArray(obj)) {
    if (obj.length > 5000) {
      return { data: null, overflow: true };
    }
    const cleanArr: any[] = [];
    for (const item of obj) {
      const res = inspectAndSanitize(item, depth + 1);
      if (res.overflow) return { data: null, overflow: true };
      cleanArr.push(res.data);
    }
    return { data: cleanArr, overflow: false };
  }

  const sanitized: Record<string, any> = {};
  for (const key of Object.keys(obj)) {
    if (key === '__proto__' || key === 'constructor' || key === 'prototype') {
      continue;
    }
    const res = inspectAndSanitize(obj[key], depth + 1);
    if (res.overflow) return { data: null, overflow: true };
    sanitized[key] = res.data;
  }
  return { data: sanitized, overflow: false };
}

export function sanitizeRequestMiddleware(req: Request, res: Response, next: NextFunction) {
  if (req.body && typeof req.body === 'object') {
    const check = inspectAndSanitize(req.body);
    if (check.overflow) {
      return res.status(413).json({ error: 'Payload muito grande (Payload Too Large).' });
    }
    req.body = check.data;
  }
  if (req.query && typeof req.query === 'object') {
    const check = inspectAndSanitize(req.query);
    if (check.overflow) {
      return res.status(413).json({ error: 'Parâmetros de query excederam o limite permitido.' });
    }
    req.query = check.data;
  }
  next();
}

/**
 * 3. Sliding-Window Rate Limiter using req.ip and per-user scope
 */
interface RateBucket {
  count: number;
  resetAt: number;
}

const buckets = new Map<string, RateBucket>();

setInterval(() => {
  const now = Date.now();
  for (const [key, bucket] of buckets.entries()) {
    if (bucket.resetAt <= now) {
      buckets.delete(key);
    }
  }
}, 5 * 60 * 1000).unref();

export function createRateLimiter({
  windowMs = 60 * 1000,
  maxRequests = 60,
  scope = 'global',
  byUser = false,
  message = 'Muitas requisições em sequência. Aguarde alguns segundos antes de tentar novamente.',
}: {
  windowMs?: number;
  maxRequests?: number;
  scope?: string;
  byUser?: boolean;
  message?: string;
}) {
  return (req: Request, res: Response, next: NextFunction) => {
    // req.ip is trusted via app.set('trust proxy', 1)
    const clientIp = req.ip || req.socket.remoteAddress || 'unknown';
    const userScope = byUser && req.userId ? `usr:${req.userId}` : `ip:${clientIp}`;
    const key = `${scope}:${userScope}`;
    const now = Date.now();
    const current = buckets.get(key);

    if (!current || current.resetAt <= now) {
      buckets.set(key, { count: 1, resetAt: now + windowMs });
      res.setHeader('X-RateLimit-Limit', String(maxRequests));
      res.setHeader('X-RateLimit-Remaining', String(maxRequests - 1));
      return next();
    }

    current.count += 1;
    const remaining = Math.max(0, maxRequests - current.count);
    res.setHeader('X-RateLimit-Limit', String(maxRequests));
    res.setHeader('X-RateLimit-Remaining', String(remaining));

    if (current.count > maxRequests) {
      const retryAfterSec = Math.ceil((current.resetAt - now) / 1000);
      res.setHeader('Retry-After', String(retryAfterSec));
      return res.status(429).json({
        error: message,
        retryAfterSeconds: retryAfterSec,
      });
    }

    next();
  };
}

/**
 * 4. Strict SSRF & Argument Injection Guard for YouTube URLs
 */
export function normalizeSafeYouTubeUrl(urlOrId: string): { videoId: string; canonicalUrl: string } | null {
  const raw = (urlOrId || '').trim();
  if (!raw || raw.startsWith('-') || /[;|`$<>\0\r\n]/.test(raw)) {
    return null;
  }

  // Direct 11-character YouTube ID
  if (/^[A-Za-z0-9_-]{11}$/.test(raw)) {
    return {
      videoId: raw,
      canonicalUrl: `https://www.youtube.com/watch?v=${raw}`,
    };
  }

  try {
    const parsed = new URL(raw);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
      return null;
    }

    const allowedHosts = new Set([
      'youtube.com',
      'www.youtube.com',
      'm.youtube.com',
      'music.youtube.com',
      'youtu.be',
      'www.youtu.be',
      'youtube-nocookie.com',
      'www.youtube-nocookie.com',
    ]);

    if (!allowedHosts.has(parsed.hostname.toLowerCase())) {
      return null;
    }

    const match = raw.match(/(?:v=|\/v\/|embed\/|youtu\.be\/|\/shorts\/|\/live\/)([A-Za-z0-9_-]{11})/);
    const videoId = match?.[1] || parsed.searchParams.get('v') || '';
    if (!/^[A-Za-z0-9_-]{11}$/.test(videoId)) {
      return null;
    }

    return {
      videoId,
      canonicalUrl: `https://www.youtube.com/watch?v=${videoId}`,
    };
  } catch {
    return null;
  }
}

/**
 * 5. Parse MM:SS or HH:MM:SS or plain seconds to total seconds with strict range checks (minutes and seconds < 60)
 */
export function parseTimeToSeconds(t: string | number): number {
  if (typeof t === 'number') {
    return Number.isFinite(t) && t >= 0 ? Math.floor(t) : NaN;
  }
  if (!t || typeof t !== 'string') return NaN;
  const clean = t.trim();
  if (!clean) return NaN;

  // Plain seconds e.g. "90"
  if (/^\d+$/.test(clean)) {
    const val = parseInt(clean, 10);
    return Number.isFinite(val) && val >= 0 ? val : NaN;
  }

  const parts = clean.split(':');
  if (parts.length === 2) {
    const [mStr, sStr] = parts;
    if (!/^\d+$/.test(mStr) || !/^\d{2}$/.test(sStr)) return NaN;
    const m = parseInt(mStr, 10);
    const s = parseInt(sStr, 10);
    if (s >= 60) return NaN;
    return m * 60 + s;
  }

  if (parts.length === 3) {
    const [hStr, mStr, sStr] = parts;
    if (!/^\d+$/.test(hStr) || !/^\d{2}$/.test(mStr) || !/^\d{2}$/.test(sStr)) return NaN;
    const h = parseInt(hStr, 10);
    const m = parseInt(mStr, 10);
    const s = parseInt(sStr, 10);
    if (m >= 60 || s >= 60) return NaN;
    return h * 3600 + m * 60 + s;
  }

  return NaN;
}

export function formatSecondsToTimestamp(totalSeconds: number): string {
  const s = Math.max(0, Math.floor(totalSeconds));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const remS = s % 60;
  if (h > 0) {
    return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(remS).padStart(2, '0')}`;
  }
  return `${String(m).padStart(2, '0')}:${String(remS).padStart(2, '0')}`;
}

/**
 * 6. Validates timestamp and returns normalized formatted string without fallback silent substitutions.
 * Throws when invalid and no fallback is specified.
 */
export function sanitizeTimestamp(timeStr: string | number, fallbackDefault?: string): string {
  const sec = parseTimeToSeconds(timeStr);
  if (isNaN(sec)) {
    if (fallbackDefault !== undefined) {
      return fallbackDefault;
    }
    throw new Error('Timestamp inválido.');
  }
  return formatSecondsToTimestamp(sec);
}

/**
 * Parses seconds to MM:SS string. Throws error on invalid numbers (e.g. NaN, negative).
 */
export function formatSecondsToMMSS(seconds: number): string {
  if (typeof seconds !== 'number' || isNaN(seconds) || !Number.isFinite(seconds) || seconds < 0) {
    throw new Error('Valor de segundos inválido.');
  }
  const s = Math.floor(seconds);
  const m = Math.floor(s / 60);
  const remS = s % 60;
  return `${m.toString().padStart(2, '0')}:${remS.toString().padStart(2, '0')}`;
}

/**
 * Cookie Parser with safe percent-decoding (never throws URIError on malformed % sequences)
 */
export function parseCookies(header?: string): Record<string, string> {
  const list: Record<string, string> = {};
  if (!header) return list;
  header.split(';').forEach((cookie) => {
    const parts = cookie.split('=');
    if (parts.length >= 2) {
      const key = parts[0].trim();
      const rawVal = parts.slice(1).join('=').trim();
      try {
        list[key] = decodeURIComponent(rawVal);
      } catch {
        list[key] = rawVal;
      }
    }
  });
  return list;
}

/**
 * Validates HTTP Range headers (RFC 7233). Supports standard, open-ended, and suffix ranges.
 */
export function parseHttpRange(
  rangeHeader: string | undefined,
  fileSize: number
): { valid: boolean; start?: number; end?: number; chunkSize?: number } {
  if (!rangeHeader || typeof rangeHeader !== 'string' || !rangeHeader.startsWith('bytes=')) {
    return { valid: false };
  }
  const raw = rangeHeader.slice(6).trim();
  if (raw.includes(',')) return { valid: false }; // multi-range unsupported

  if (raw.startsWith('-')) {
    // Suffix range: bytes=-500 -> last 500 bytes
    const suffixStr = raw.slice(1);
    if (!/^\d+$/.test(suffixStr)) return { valid: false };
    const suffixLen = parseInt(suffixStr, 10);
    if (suffixLen <= 0 || suffixLen > fileSize) return { valid: false };
    const start = fileSize - suffixLen;
    const end = fileSize - 1;
    return { valid: true, start, end, chunkSize: suffixLen };
  }

  const parts = raw.split('-');
  if (parts.length !== 2) return { valid: false };
  const [startStr, endStr] = parts;
  if (!/^\d+$/.test(startStr)) return { valid: false };
  const start = parseInt(startStr, 10);
  if (start < 0 || start >= fileSize) return { valid: false };

  if (endStr === '') {
    // Open-ended: bytes=1500-
    const end = fileSize - 1;
    return { valid: true, start, end, chunkSize: end - start + 1 };
  }

  if (!/^\d+$/.test(endStr)) return { valid: false };
  const end = parseInt(endStr, 10);
  if (end < start || end >= fileSize) return { valid: false };

  return { valid: true, start, end, chunkSize: end - start + 1 };
}

function normalizeIpLiteral(ip: string): string {
  let clean = ip.toLowerCase().replace(/^\[|\]$/g, '').trim();

  // Handle decimal IP (e.g. 2130706433 -> 127.0.0.1)
  if (/^\d+$/.test(clean)) {
    const n = Number(clean);
    if (Number.isFinite(n) && n >= 0 && n <= 0xffffffff) {
      clean = `${(n >>> 24) & 0xff}.${(n >>> 16) & 0xff}.${(n >>> 8) & 0xff}.${n & 0xff}`;
    }
  } else if (/^0x[0-9a-f]+$/i.test(clean)) {
    // Handle hex IP (e.g. 0x7f000001 -> 127.0.0.1)
    const n = parseInt(clean, 16);
    if (Number.isFinite(n) && n >= 0 && n <= 0xffffffff) {
      clean = `${(n >>> 24) & 0xff}.${(n >>> 16) & 0xff}.${(n >>> 8) & 0xff}.${n & 0xff}`;
    }
  }

  return clean;
}

function expandIpv6ToHextets(ip: string): number[] | null {
  const noZone = ip.split('%')[0];
  if (!net.isIPv6(noZone)) return null;

  let normalized = noZone;
  const lastColon = normalized.lastIndexOf(':');
  const tail = lastColon !== -1 ? normalized.slice(lastColon + 1) : '';
  if (tail.includes('.') && net.isIPv4(tail)) {
    const octets = tail.split('.').map((p) => parseInt(p, 10));
    const h1 = ((octets[0] << 8) | octets[1]).toString(16);
    const h2 = ((octets[2] << 8) | octets[3]).toString(16);
    normalized = `${normalized.slice(0, lastColon + 1)}${h1}:${h2}`;
  }

  const doubleColonParts = normalized.split('::');
  if (doubleColonParts.length > 2) return null;

  const left = doubleColonParts[0] ? doubleColonParts[0].split(':') : [];
  const right = doubleColonParts.length === 2 && doubleColonParts[1] ? doubleColonParts[1].split(':') : [];
  const missing = 8 - (left.length + right.length);
  if (doubleColonParts.length === 1 && missing !== 0) return null;
  if (doubleColonParts.length === 2 && missing < 1) return null;

  const fullParts =
    doubleColonParts.length === 2 ? [...left, ...Array(missing).fill('0'), ...right] : left;

  if (fullParts.length !== 8) return null;
  const hextets = fullParts.map((part) => parseInt(part, 16));
  if (hextets.some((h) => !Number.isFinite(h) || h < 0 || h > 0xffff)) return null;
  return hextets;
}

function isCloudMetadataTarget(ip: string): boolean {
  const clean = normalizeIpLiteral(ip);
  if (clean.includes('meta-data') || clean.includes('metadata')) return true;

  if (net.isIPv4(clean)) {
    const parts = clean.split('.').map((p) => parseInt(p, 10));
    if (parts[0] === 169 && parts[1] === 254) return true; // 169.254.0.0/16 cloud metadata / link-local
    if (clean === '100.100.100.200') return true; // Alibaba Cloud metadata
    return false;
  }

  const hextets = expandIpv6ToHextets(clean);
  if (hextets) {
    // IPv4-mapped (::ffff:a.b.c.d), IPv4-compatible (::a.b.c.d), IPv4-translated (::ffff:0:a.b.c.d)
    if (
      hextets[0] === 0 &&
      hextets[1] === 0 &&
      hextets[2] === 0 &&
      hextets[3] === 0 &&
      ((hextets[4] === 0 && (hextets[5] === 0xffff || hextets[5] === 0)) ||
        (hextets[4] === 0xffff && hextets[5] === 0))
    ) {
      const b0 = (hextets[6] >> 8) & 0xff;
      const b1 = hextets[6] & 0xff;
      const b2 = (hextets[7] >> 8) & 0xff;
      const b3 = hextets[7] & 0xff;
      return isCloudMetadataTarget(`${b0}.${b1}.${b2}.${b3}`);
    }
    // NAT64 well-known prefix 64:ff9b::/96 targeting metadata
    if (
      hextets[0] === 0x0064 &&
      hextets[1] === 0xff9b &&
      hextets[2] === 0 &&
      hextets[3] === 0 &&
      hextets[4] === 0 &&
      hextets[5] === 0
    ) {
      const b0 = (hextets[6] >> 8) & 0xff;
      const b1 = hextets[6] & 0xff;
      const b2 = (hextets[7] >> 8) & 0xff;
      const b3 = hextets[7] & 0xff;
      return isCloudMetadataTarget(`${b0}.${b1}.${b2}.${b3}`);
    }
    // AWS IMDSv2 IPv6 fd00:ec2::254
    if (
      hextets[0] === 0xfd00 &&
      hextets[1] === 0x0ec2 &&
      hextets[2] === 0 &&
      hextets[3] === 0 &&
      hextets[4] === 0 &&
      hextets[5] === 0 &&
      hextets[6] === 0 &&
      hextets[7] === 0x0254
    ) {
      return true;
    }
  }

  return false;
}

export function isPrivateIp(ip: string): boolean {
  const clean = normalizeIpLiteral(ip);

  // Check IPv4
  if (net.isIPv4(clean)) {
    const parts = clean.split('.').map((p) => parseInt(p, 10));
    const [b0, b1] = parts;
    if (b0 === 127) return true; // 127.0.0.0/8 loopback
    if (b0 === 10) return true; // 10.0.0.0/8 private
    if (b0 === 192 && b1 === 168) return true; // 192.168.0.0/16 private
    if (b0 === 172 && b1 >= 16 && b1 <= 31) return true; // 172.16.0.0/12 private
    if (b0 === 169 && b1 === 254) return true; // 169.254.0.0/16 link-local / cloud metadata
    if (b0 === 0) return true; // 0.0.0.0/8 current network
    if (b0 === 100 && b1 >= 64 && b1 <= 127) return true; // Carrier-grade NAT 100.64.0.0/10
    if (b0 >= 224) return true; // Multicast & broadcast
    return false;
  }

  // Check IPv6 (expanded to 8 x 16-bit hextets to eliminate abbreviation bypasses)
  const hextets = expandIpv6ToHextets(clean);
  if (hextets) {
    const [h0, h1, h2, h3, h4, h5, h6, h7] = hextets;

    // Unspecified (::), Loopback (::1), and deprecated IPv4-compatible (::/96)
    if (h0 === 0 && h1 === 0 && h2 === 0 && h3 === 0 && h4 === 0 && h5 === 0) {
      return true;
    }

    // IPv4-mapped IPv6 (::ffff:0:0/96)
    if (h0 === 0 && h1 === 0 && h2 === 0 && h3 === 0 && h4 === 0 && h5 === 0xffff) {
      const b0 = (h6 >> 8) & 0xff;
      const b1 = h6 & 0xff;
      const b2 = (h7 >> 8) & 0xff;
      const b3 = h7 & 0xff;
      return isPrivateIp(`${b0}.${b1}.${b2}.${b3}`);
    }

    // IPv4-translated (::ffff:0:0:0/96)
    if (h0 === 0 && h1 === 0 && h2 === 0 && h3 === 0 && h4 === 0xffff && h5 === 0) {
      const b0 = (h6 >> 8) & 0xff;
      const b1 = h6 & 0xff;
      const b2 = (h7 >> 8) & 0xff;
      const b3 = h7 & 0xff;
      return isPrivateIp(`${b0}.${b1}.${b2}.${b3}`);
    }

    // NAT64 well-known prefix (64:ff9b::/96)
    if (h0 === 0x0064 && h1 === 0xff9b && h2 === 0 && h3 === 0 && h4 === 0 && h5 === 0) {
      return true;
    }

    // Discard-Only Address Block (100::/64)
    if (h0 === 0x0100 && h1 === 0 && h2 === 0 && h3 === 0) {
      return true;
    }

    // Unique Local Address fc00::/7 (fc00..fdff)
    if ((h0 & 0xfe00) === 0xfc00) return true;

    // Link-Local fe80::/10 (fe80..febf, i.e. fe[89ab])
    if ((h0 & 0xffc0) === 0xfe80) return true;

    // Deprecated Site-Local fec0::/10 (fec0..feff)
    if ((h0 & 0xffc0) === 0xfec0) return true;

    // Multicast ff00::/8 (ff00..ffff)
    if ((h0 & 0xff00) === 0xff00) return true;

    return false;
  }

  // Hostnames & domains
  if (
    clean === 'localhost' ||
    clean.includes('meta-data') ||
    clean.includes('metadata') ||
    clean.endsWith('.internal') ||
    clean.endsWith('.local')
  ) {
    return true;
  }

  return false;
}

export async function assertSafeOutboundUrl(
  urlStr: string,
  options?: {
    lookupFn?: (host: string) => Promise<Array<{ address: string; family: number }>>;
    allowLocalNetwork?: boolean;
  }
): Promise<URL> {
  let parsed: URL;
  try {
    parsed = new URL(urlStr);
  } catch {
    throw new Error('URL inválida.');
  }

  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    throw new Error(`Protocolo inseguro: ${parsed.protocol}. Apenas protocolos permitidos (http/https).`);
  }

  const allowLocal = Boolean(options?.allowLocalNetwork) && process.env.NODE_ENV !== 'production';
  const cleanHost = parsed.hostname.toLowerCase().replace(/^\[|\]$/g, '');

  if (isCloudMetadataTarget(cleanHost)) {
    throw new Error(`SSRF bloqueado: acesso a endereço de metadados em nuvem negado (${cleanHost})`);
  }

  if (!allowLocal && isPrivateIp(cleanHost)) {
    throw new Error(`SSRF bloqueado: endereço de rede privada ou local (${cleanHost})`);
  }

  // Resolve DNS to verify all destination IPs
  const lookup = options?.lookupFn || (async (h: string) => {
    try {
      const records = await dns.promises.lookup(h, { all: true });
      if (!records.length) {
        throw new Error(`Nenhum endereço retornado para ${h}`);
      }
      return records;
    } catch (error) {
      const message = error instanceof Error ? error.message : 'falha desconhecida';
      throw new Error(
        `SSRF bloqueado: não foi possível verificar com segurança o destino ${h} (${message})`,
        { cause: error }
      );
    }
  });

  if (!net.isIP(cleanHost)) {
    const resolved = await lookup(cleanHost);
    for (const r of resolved) {
      if (isCloudMetadataTarget(r.address)) {
        throw new Error(`SSRF bloqueado: DNS resolveu para endereço de metadados em nuvem (${r.address})`);
      }
      if (!allowLocal && isPrivateIp(r.address)) {
        throw new Error(`SSRF bloqueado: DNS resolveu para endereço privado (${r.address})`);
      }
    }
  }

  return parsed;
}

/**
 * Safe fetch wrapper that enforces assertSafeOutboundUrl on every redirect hop,
 * applies default request timeout, and prevents oversized responses.
 */
export async function safeFetch(
  urlInput: string | URL,
  init?: RequestInit & { maxResponseBytes?: number; timeoutMs?: number; allowLocalNetwork?: boolean },
  maxRedirects = 3
): Promise<globalThis.Response> {
  let currentUrl = typeof urlInput === 'string' ? urlInput : urlInput.toString();
  let redirectsRemaining = maxRedirects;
  const { maxResponseBytes, timeoutMs: customTimeoutMs, allowLocalNetwork, ...fetchInit } = init || {};
  const timeoutMs = customTimeoutMs || 15000;
  const maxBytes = maxResponseBytes || 10 * 1024 * 1024; // 10MB limit

  while (true) {
    await assertSafeOutboundUrl(currentUrl, { allowLocalNetwork });

    const signal = fetchInit.signal || (AbortSignal.timeout ? AbortSignal.timeout(timeoutMs) : undefined);
    const res = await fetch(currentUrl, {
      ...fetchInit,
      signal,
      redirect: 'manual',
    });

    const contentLength = res.headers.get('content-length');
    if (contentLength && parseInt(contentLength, 10) > maxBytes) {
      throw new Error(`Resposta excede o limite máximo permitido de ${maxBytes} bytes.`);
    }

    if ([301, 302, 303, 307, 308].includes(res.status)) {
      const location = res.headers.get('location');
      if (!location) {
        return res;
      }
      if (redirectsRemaining <= 0) {
        throw new Error('SSRF bloqueado: excesso de redirecionamentos.');
      }
      redirectsRemaining--;
      const nextUrl = new URL(location, currentUrl).toString();
      await assertSafeOutboundUrl(nextUrl, { allowLocalNetwork });
      currentUrl = nextUrl;
      continue;
    }

    return res;
  }
}

/**
 * Tracks uploaded files ownership to enforce strict multi-tenant access control
 */
const uploadedFileOwners = new Map<string, string>();

export function registerUploadedFile(filePath: string, userId: string): void {
  uploadedFileOwners.set(path.resolve(filePath).toLowerCase(), userId);
}

export function getUploadedFileOwner(filePath: string): string | undefined {
  return uploadedFileOwners.get(path.resolve(filePath).toLowerCase());
}

/**
 * 7. Path Traversal Guard
 */
export function isPathInsideDir(filePath: string, allowedDir: string): boolean {
  const resolvedFile = path.resolve(filePath);
  const resolvedDir = path.resolve(allowedDir);
  return resolvedFile.startsWith(resolvedDir + path.sep) || resolvedFile === resolvedDir;
}

export function validateResourceId(value: unknown, maxLength = 128): value is string {
  return typeof value === 'string' &&
    value.length > 0 &&
    value.length <= maxLength &&
    /^[A-Za-z0-9_-]+$/.test(value);
}

/**
 * 8. Strict Cut Interval Validation (No silent fallbacks, minutes & seconds < 60)
 */
export function validateCutInterval(
  startTime: string | number,
  endTime: string | number,
  maxDuration = 300
): { valid: boolean; error?: string; startSec?: number; endSec?: number; formattedStart?: string; formattedEnd?: string } {
  const startSec = parseTimeToSeconds(startTime);
  const endSec = parseTimeToSeconds(endTime);

  if (isNaN(startSec) || isNaN(endSec)) {
    return {
      valid: false,
      error: 'Formato de tempo inválido. Use MM:SS ou HH:MM:SS (minutos e segundos devem ser menores que 60).',
    };
  }
  if (startSec < 0 || endSec <= 0) {
    return { valid: false, error: 'Os tempos de início e término não podem ser negativos.' };
  }
  if (startSec >= endSec) {
    return { valid: false, error: 'O tempo inicial deve ser menor que o tempo final.' };
  }
  const duration = endSec - startSec;
  if (duration < 3) {
    return { valid: false, error: 'O corte deve ter no mínimo 3 segundos de duração.' };
  }
  if (duration > maxDuration) {
    return { valid: false, error: `A duração do corte não pode exceder ${maxDuration}s (${maxDuration} segundos).` };
  }

  return {
    valid: true,
    startSec,
    endSec,
    formattedStart: formatSecondsToTimestamp(startSec),
    formattedEnd: formatSecondsToTimestamp(endSec),
  };
}
