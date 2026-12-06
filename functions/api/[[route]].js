
























const COOKIE = 'salam_owner';
const SESSION_DAYS = 30;




const PBKDF2_ITER = 10000;
const BOOKING_STATUS = ['new', 'confirmed', 'done', 'cancelled'];

const STORY_TTL_MS = 24 * 60 * 60 * 1000;
const STORY_KV_TTL = 86400;
const STORY_PHOTO_MAX = 5 * 1024 * 1024;
const STORY_VIDEO_MAX = 25 * 1024 * 1024;
const STORY_VIDEO_SECONDS = 60;
const STORY_MAX_ITEMS = 5;
const STORY_PHOTO_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
const STORY_VIDEO_TYPES = ['video/mp4', 'video/webm', 'video/quicktime'];


const enc = new TextEncoder();

function json(data, status, extraHeaders) {
  const headers = Object.assign(
    { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' },
    extraHeaders || {}
  );
  return new Response(JSON.stringify(data), { status: status || 200, headers });
}
const bad = (msg, status) => json({ error: msg || 'bad_request' }, status || 400);
const unauthorized = () => json({ error: 'unauthorized' }, 401);

function bytesToHex(bytes) {
  let out = '';
  for (let i = 0; i < bytes.length; i++) out += bytes[i].toString(16).padStart(2, '0');
  return out;
}
function hexToBytes(hex) {
  const out = new Uint8Array(hex.length / 2);
  for (let i = 0; i < out.length; i++) out[i] = parseInt(hex.substr(i * 2, 2), 16);
  return out;
}
function randomHex(nBytes) {
  const b = new Uint8Array(nBytes);
  crypto.getRandomValues(b);
  return bytesToHex(b);
}
function safeEqual(a, b) {
  const x = String(a || '');
  const y = String(b || '');
  if (x.length !== y.length) return false;
  let diff = 0;
  for (let i = 0; i < x.length; i++) diff |= x.charCodeAt(i) ^ y.charCodeAt(i);
  return diff === 0;
}
async function sha256Hex(text) {
  const digest = await crypto.subtle.digest('SHA-256', enc.encode(text));
  return bytesToHex(new Uint8Array(digest));
}
async function pbkdf2(password, saltHex, iterations) {
  const key = await crypto.subtle.importKey('raw', enc.encode(password), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', salt: hexToBytes(saltHex), iterations: iterations, hash: 'SHA-256' },
    key,
    256
  );
  return bytesToHex(new Uint8Array(bits));
}
async function hashPassword(password) {
  const salt = randomHex(16);
  const hash = await pbkdf2(password, salt, PBKDF2_ITER);
  return 'pbkdf2$' + PBKDF2_ITER + '$' + salt + '$' + hash;
}
async function checkPassword(password, stored) {
  const parts = String(stored || '').split('$');
  if (parts.length !== 4 || parts[0] !== 'pbkdf2') return false;
  const iterations = parseInt(parts[1], 10) || PBKDF2_ITER;
  const hash = await pbkdf2(password, parts[2], iterations);
  return safeEqual(hash, parts[3]);
}

function getCookie(request, name) {
  const raw = request.headers.get('Cookie') || '';
  const parts = raw.split(';');
  for (let i = 0; i < parts.length; i++) {
    const idx = parts[i].indexOf('=');
    if (idx < 0) continue;
    if (parts[i].slice(0, idx).trim() === name) return decodeURIComponent(parts[i].slice(idx + 1).trim());
  }
  return null;
}
function sessionCookie(token, url) {
  const secure = url.protocol === 'https:' ? '; Secure' : '';
  const maxAge = SESSION_DAYS * 24 * 60 * 60;
  if (!token) return COOKIE + '=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0' + secure;
  return COOKIE + '=' + token + '; Path=/; HttpOnly; SameSite=Lax; Max-Age=' + maxAge + secure;
}

async function readJson(request) {
  const text = await request.text();
  if (!text) return {};
  try { return JSON.parse(text); } catch (e) { return null; }
}

const str = (v, max) => String(v == null ? '' : v).trim().slice(0, max || 200);
const iso = () => new Date().toISOString();

function clientIp(request) {
  return request.headers.get('CF-Connecting-IP') || request.headers.get('X-Forwarded-For') || 'unknown';
}


async function sessionRow(ctx) {
  const token = getCookie(ctx.request, COOKIE);
  if (!token) return null;
  const hash = await sha256Hex(token);
  const row = await ctx.env.DB.prepare('SELECT token_hash, expires_at FROM sessions WHERE token_hash = ?')
    .bind(hash)
    .first();
  if (!row) return null;
  if (new Date(row.expires_at).getTime() < Date.now()) {
    await ctx.env.DB.prepare('DELETE FROM sessions WHERE token_hash = ?').bind(hash).run();
    return null;
  }
  return row;
}


async function tooMany(ctx, key, windowMinutes, limit) {
  const since = new Date(Date.now() - windowMinutes * 60000).toISOString();
  const row = await ctx.env.DB.prepare('SELECT COUNT(*) AS n FROM attempts WHERE key = ? AND ts >= ?')
    .bind(key, since)
    .first();
  return (row && row.n >= limit) || false;
}
async function noteAttempt(ctx, key) {
  await ctx.env.DB.prepare('INSERT INTO attempts (key, ts) VALUES (?, ?)').bind(key, iso()).run();

  const old = new Date(Date.now() - 24 * 3600 * 1000).toISOString();
  await ctx.env.DB.prepare('DELETE FROM attempts WHERE ts < ?').bind(old).run();
}


async function getContent(ctx) {
  const row = await ctx.env.DB.prepare("SELECT value FROM content WHERE key = 'overrides'").first();
  if (!row) return json({});
  try { return json(JSON.parse(row.value)); } catch (e) { return json({}); }
}


function storyExpiry() {
  return new Date(Date.now() + STORY_TTL_MS).toISOString();
}

async function purgeStories(env, now) {
  const due = await env.DB.prepare('SELECT COUNT(*) AS n FROM stories WHERE expires_at <= ?').bind(now).first();
  if (!due || !due.n) return;
  const expired = await env.DB.prepare(
    'SELECT i.id AS id FROM story_items i JOIN stories s ON s.id = i.story_id WHERE s.expires_at <= ?'
  ).bind(now).all();
  const rows = (expired && expired.results) || [];
  if (env.STORIES) {
    for (let i = 0; i < rows.length; i++) {
      await env.STORIES.delete('story/' + rows[i].id);
    }
  }
  await env.DB.prepare(
    'DELETE FROM story_items WHERE story_id IN (SELECT id FROM stories WHERE expires_at <= ?)'
  ).bind(now).run();
  await env.DB.prepare('DELETE FROM stories WHERE expires_at <= ?').bind(now).run();
}

async function purgeOrphans(env, now) {
  const due = await env.DB.prepare(
    'SELECT COUNT(*) AS n FROM story_items WHERE story_id IS NULL AND expires_at <= ?'
  ).bind(now).first();
  if (!due || !due.n) return;
  const rows = await env.DB.prepare(
    'SELECT id FROM story_items WHERE story_id IS NULL AND expires_at <= ?'
  ).bind(now).all();
  const list = (rows && rows.results) || [];
  if (env.STORIES) {
    for (let i = 0; i < list.length; i++) {
      await env.STORIES.delete('story/' + list[i].id);
    }
  }
  await env.DB.prepare('DELETE FROM story_items WHERE story_id IS NULL AND expires_at <= ?').bind(now).run();
}

async function storyList(env, now) {
  const rows = await env.DB.prepare(
    'SELECT s.id AS story_id, s.caption, s.link, s.views, s.created_at, s.expires_at, ' +
    '       i.id AS item_id, i.kind, i.duration ' +
    'FROM stories s LEFT JOIN story_items i ON i.story_id = s.id ' +
    'WHERE s.expires_at > ? ORDER BY s.created_at DESC, i.position ASC LIMIT 300'
  ).bind(now).all();
  const out = [];
  const index = {};
  ((rows && rows.results) || []).forEach(function (r) {
    let story = index[r.story_id];
    if (!story) {
      story = {
        id: r.story_id,
        caption: r.caption || '',
        link: r.link || '',
        views: r.views || 0,
        created_at: r.created_at,
        expires_at: r.expires_at,
        items: []
      };
      index[r.story_id] = story;
      out.push(story);
    }
    if (r.item_id) {
      story.items.push({
        id: r.item_id,
        kind: r.kind,
        duration: r.duration || 0,
        url: '/api/stories/media/' + r.item_id
      });
    }
  });
  return out;
}

async function serveStoryMedia(ctx, itemId) {
  const { request, env } = ctx;
  const item = await env.DB.prepare(
    'SELECT id, content_type, expires_at FROM story_items WHERE id = ?'
  ).bind(itemId).first();
  if (!item) return json({ error: 'not_found' }, 404);
  if (new Date(item.expires_at).getTime() <= Date.now()) return json({ error: 'not_found' }, 404);
  if (!env.STORIES) {
    return json({ error: 'kv_not_bound', message: 'KV binding STORIES مش متظبط على مشروع Pages.' }, 503);
  }
  const obj = await env.STORIES.getWithMetadata('story/' + item.id, 'arrayBuffer');
  const buf = obj && obj.value;
  if (!buf) return json({ error: 'not_found' }, 404);

  const size = buf.byteLength;
  const headers = {
    'content-type': item.content_type,
    'cache-control': 'public, max-age=3600',
    'accept-ranges': 'bytes'
  };
  const range = request.headers.get('Range');
  if (range) {
    const m = /^bytes=(\d*)-(\d*)$/.exec(String(range).trim());
    if (m) {
      let start = m[1] === '' ? null : parseInt(m[1], 10);
      let end = m[2] === '' ? null : parseInt(m[2], 10);
      if (start === null && end !== null) {
        start = Math.max(0, size - end);
        end = size - 1;
      }
      if (start === null) start = 0;
      if (end === null || end >= size) end = size - 1;
      if (start > end || start >= size) {
        return new Response(null, {
          status: 416,
          headers: { 'content-range': 'bytes */' + size, 'accept-ranges': 'bytes' }
        });
      }
      const slice = buf.slice(start, end + 1);
      headers['content-range'] = 'bytes ' + start + '-' + end + '/' + size;
      headers['content-length'] = String(slice.byteLength);
      return new Response(slice, { status: 206, headers });
    }
  }
  headers['content-length'] = String(size);
  return new Response(buf, { status: 200, headers });
}

export async function onRequest(ctx) {
  const { request, env } = ctx;
  const url = new URL(request.url);
  const method = request.method.toUpperCase();
  const path = url.pathname.replace(/^\/api\/?/, '').replace(/\/+$/, '');

  if (!env.DB) {
    return json({ error: 'db_not_bound', message: 'D1 binding DB مش متظبط على مشروع Pages.' }, 503);
  }

  try {
    
    if (path === 'health' || path === '') {
      const row = await env.DB.prepare('SELECT 1 AS ok').first();
      return json({ ok: true, db: !!(row && row.ok === 1), time: iso() });
    }

    if (path === 'content') {
      if (method === 'GET') return await getContent(ctx);
      if (method === 'PUT') {
        if (!(await sessionRow(ctx))) return unauthorized();
        const body = await readJson(request);
        if (!body || typeof body !== 'object' || Array.isArray(body)) return bad('bad_body');
        const value = JSON.stringify(body);
        if (value.length > 900000) return bad('too_large', 413);
        await env.DB.prepare(
          "INSERT INTO content (key, value, updated_at) VALUES ('overrides', ?, ?) " +
          "ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at"
        ).bind(value, iso()).run();
        return json({ ok: true });
      }
      return bad('method_not_allowed', 405);
    }

    
    if (path === 'stories' && method === 'GET') {
      const now = iso();
      await purgeStories(env, now);
      await purgeOrphans(env, now);
      return json({ ok: true, stories: await storyList(env, now) });
    }

    if (path === 'stories/view' && method === 'POST') {
      const body = await readJson(request);
      if (!body) return bad('bad_body');
      const id = str(body.id, 40);
      if (!id) return bad('id_required');
      await env.DB.prepare('UPDATE stories SET views = views + 1 WHERE id = ? AND expires_at > ?')
        .bind(id, iso()).run();
      return json({ ok: true });
    }

    let sm = path.match(/^stories\/media\/([A-Za-z0-9]+)$/);
    if (sm) {
      if (method !== 'GET' && method !== 'HEAD') return bad('method_not_allowed', 405);
      return await serveStoryMedia(ctx, sm[1]);
    }

    if (path === 'bookings' && method === 'POST') {
      const ip = clientIp(request);
      if (await tooMany(ctx, 'book:' + ip, 60, 12)) return bad('too_many', 429);
      const body = await readJson(request);
      if (!body) return bad('bad_body');
      const name = str(body.name, 80);
      const phone = str(body.phone, 30);
      if (name.length < 2) return bad('name_required');
      if (phone.replace(/\D/g, '').length < 8) return bad('phone_invalid');
      const now = iso();
      const res = await env.DB.prepare(
        'INSERT INTO bookings (name, phone, date, people, service, notes, status, created_at, updated_at) ' +
        'VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)'
      ).bind(
        name, phone,
        str(body.date, 20), str(body.people, 6), str(body.service, 300), str(body.notes, 2000),
        'new', now, now
      ).run();
      await noteAttempt(ctx, 'book:' + ip);
      return json({ ok: true, id: res.meta ? res.meta.last_row_id : null });
    }

    
    if (path === 'chat/send' && method === 'POST') {
      const ip = clientIp(request);
      if (await tooMany(ctx, 'chat:' + ip, 60, 40)) return bad('too_many', 429);
      const body = await readJson(request);
      if (!body) return bad('bad_body');
      const text = str(body.body, 2000);
      if (!text) return bad('empty');
      const now = iso();

      let threadId = str(body.threadId, 40) || null;
      let token = str(body.token, 80) || null;
      let thread = null;

      if (threadId && token) {
        thread = await env.DB.prepare('SELECT id, token FROM threads WHERE id = ?').bind(threadId).first();
        if (!thread || !safeEqual(thread.token, token)) return bad('thread_invalid', 403);
      } else {
        threadId = randomHex(12);
        token = randomHex(20);
        const name = str(body.name, 80) || 'زائر';
        const phone = str(body.phone, 30);
        await env.DB.prepare(
          'INSERT INTO threads (id, token, name, phone, created_at, last_at, unread_owner) VALUES (?, ?, ?, ?, ?, ?, 0)'
        ).bind(threadId, token, name, phone, now, now).run();
      }

      const res = await env.DB.prepare(
        'INSERT INTO messages (thread_id, sender, body, created_at) VALUES (?, ?, ?, ?)'
      ).bind(threadId, 'guest', text, now).run();
      await env.DB.prepare(
        'UPDATE threads SET last_at = ?, unread_owner = unread_owner + 1 WHERE id = ?'
      ).bind(now, threadId).run();
      await noteAttempt(ctx, 'chat:' + ip);

      return json({
        ok: true,
        threadId: threadId,
        token: token,
        messages: [{ id: res.meta ? res.meta.last_row_id : null, sender: 'guest', body: text, created_at: now }]
      });
    }

    if (path === 'chat/messages' && method === 'GET') {
      const threadId = str(url.searchParams.get('threadId'), 40);
      const token = str(url.searchParams.get('token'), 80);
      const after = parseInt(url.searchParams.get('after') || '0', 10) || 0;
      if (!threadId || !token) return bad('thread_required');
      const thread = await env.DB.prepare('SELECT id, token FROM threads WHERE id = ?').bind(threadId).first();
      if (!thread || !safeEqual(thread.token, token)) return bad('thread_invalid', 403);
      const rows = await env.DB.prepare(
        'SELECT id, sender, body, created_at FROM messages WHERE thread_id = ? AND id > ? ORDER BY id ASC LIMIT 200'
      ).bind(threadId, after).all();
      return json({ ok: true, messages: rows.results || [] });
    }

    
    if (path === 'auth/login' && method === 'POST') {
      const body = await readJson(request);
      if (!body) return bad('bad_body');
      const password = String(body.password || '');
      if (!password) return bad('password_required');

      const ip = clientIp(request);
      const key = 'login:' + ip;
      if (await tooMany(ctx, key, 15, 8)) return bad('too_many', 429);

      const row = await env.DB.prepare("SELECT value FROM settings WHERE key = 'owner_hash'").first();
      let ok = false;

      if (row && row.value) {
        ok = await checkPassword(password, row.value);
      } else {
        const seed = env.OWNER_PASSWORD;
        if (!seed) {
          return json({
            error: 'setup_required',
            message: 'مفيش باسورد متظبط. ضيف متغير OWNER_PASSWORD في إعدادات المشروع على Cloudflare.'
          }, 409);
        }
        if (safeEqual(password, String(seed))) {
          const hash = await hashPassword(password);
          await env.DB.prepare(
            "INSERT INTO settings (key, value) VALUES ('owner_hash', ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value"
          ).bind(hash).run();
          ok = true;
        }
      }

      if (!ok) {
        await noteAttempt(ctx, key);
        return bad('wrong_password', 401);
      }

      const token = randomHex(32);
      const tokenHash = await sha256Hex(token);
      const expires = new Date(Date.now() + SESSION_DAYS * 86400000).toISOString();
      await env.DB.prepare('INSERT INTO sessions (token_hash, created_at, expires_at, ua) VALUES (?, ?, ?, ?)')
        .bind(tokenHash, iso(), expires, str(request.headers.get('User-Agent'), 180)).run();
      await env.DB.prepare('DELETE FROM attempts WHERE key = ?').bind(key).run();

      return json({ ok: true, user: 'owner', expires_at: expires }, 200, {
        'Set-Cookie': sessionCookie(token, url)
      });
    }

    if (path === 'auth/logout' && method === 'POST') {
      const token = getCookie(request, COOKIE);
      if (token) {
        const hash = await sha256Hex(token);
        await env.DB.prepare('DELETE FROM sessions WHERE token_hash = ?').bind(hash).run();
      }
      return json({ ok: true }, 200, { 'Set-Cookie': sessionCookie(null, url) });
    }

    if (path === 'auth/me' && method === 'GET') {
      const row = await sessionRow(ctx);
      if (!row) return unauthorized();
      return json({ ok: true, user: 'owner' });
    }

    if (path === 'auth/password' && method === 'POST') {
      if (!(await sessionRow(ctx))) return unauthorized();
      const body = await readJson(request);
      if (!body) return bad('bad_body');
      const current = String(body.current || '');
      const next = String(body.next || '');
      if (next.length < 10) return bad('password_short');
      const row = await env.DB.prepare("SELECT value FROM settings WHERE key = 'owner_hash'").first();
      const ok = row && row.value ? await checkPassword(current, row.value) : false;
      if (!ok) return bad('wrong_password', 401);
      const hash = await hashPassword(next);
      await env.DB.prepare(
        "INSERT INTO settings (key, value) VALUES ('owner_hash', ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value"
      ).bind(hash).run();
      await env.DB.prepare('DELETE FROM sessions').run();
      return json({ ok: true }, 200, { 'Set-Cookie': sessionCookie(null, url) });
    }

    
    if (path.indexOf('admin/') === 0) {
      if (!(await sessionRow(ctx))) return unauthorized();

      if (path === 'admin/stories' && method === 'GET') {
        const now = iso();
        await purgeStories(env, now);
        await purgeOrphans(env, now);
        return json({ ok: true, stories: await storyList(env, now) });
      }

      if (path === 'admin/stories' && method === 'POST') {
        const body = await readJson(request);
        if (!body) return bad('bad_body');
        const ids = Array.isArray(body.items) ? body.items.slice(0, STORY_MAX_ITEMS) : [];
        if (!ids.length) return bad('items_required');
        const clean = [];
        for (let i = 0; i < ids.length; i++) {
          const id = str(ids[i], 40);
          if (/^[A-Za-z0-9]+$/.test(id)) clean.push(id);
        }
        if (!clean.length) return bad('items_required');
        const storyId = randomHex(12);
        const now = iso();
        const expires = storyExpiry();
        let position = 0;
        for (let i = 0; i < clean.length; i++) {
          const row = await env.DB.prepare(
            'SELECT id FROM story_items WHERE id = ? AND story_id IS NULL'
          ).bind(clean[i]).first();
          if (!row) continue;
          await env.DB.prepare(
            'UPDATE story_items SET story_id = ?, position = ?, created_at = ?, expires_at = ? WHERE id = ?'
          ).bind(storyId, position, now, expires, clean[i]).run();
          position += 1;
        }
        if (!position) return bad('items_invalid');
        await env.DB.prepare(
          'INSERT INTO stories (id, caption, link, views, created_at, expires_at) VALUES (?, ?, ?, 0, ?, ?)'
        ).bind(storyId, str(body.caption, 300), str(body.link, 400), now, expires).run();
        return json({ ok: true, id: storyId });
      }

      if (path === 'admin/stories/media' && method === 'POST') {
        if (!env.STORIES) {
          return json({ error: 'kv_not_bound', message: 'KV binding STORIES مش متظبط على مشروع Pages.' }, 503);
        }
        const kind = str(request.headers.get('X-Story-Kind'), 10);
        const type = str(request.headers.get('Content-Type'), 80).split(';')[0].trim().toLowerCase();
        const duration = parseFloat(request.headers.get('X-Story-Duration') || '0') || 0;
        if (kind !== 'photo' && kind !== 'video') return bad('kind_invalid');
        if (kind === 'photo' && STORY_PHOTO_TYPES.indexOf(type) < 0) return bad('type_invalid', 415);
        if (kind === 'video' && STORY_VIDEO_TYPES.indexOf(type) < 0) return bad('type_invalid', 415);
        if (kind === 'video' && (duration <= 0 || duration > STORY_VIDEO_SECONDS + 0.5)) return bad('duration_invalid');
        const buf = await request.arrayBuffer();
        const size = buf.byteLength;
        if (!size) return bad('empty');
        if (kind === 'photo' && size > STORY_PHOTO_MAX) return bad('too_large', 413);
        if (kind === 'video' && size > STORY_VIDEO_MAX) return bad('too_large', 413);
        const id = randomHex(12);
        await env.STORIES.put('story/' + id, buf, {
          metadata: { contentType: type, kind: kind },
          expirationTtl: STORY_KV_TTL
        });
        await env.DB.prepare(
          'INSERT INTO story_items (id, story_id, kind, content_type, size, duration, position, created_at, expires_at) ' +
          'VALUES (?, NULL, ?, ?, ?, ?, 0, ?, ?)'
        ).bind(id, kind, type, size, duration, iso(), storyExpiry()).run();
        return json({ ok: true, id: id });
      }

      const storyMatch = path.match(/^admin\/stories\/([A-Za-z0-9]+)$/);
      if (storyMatch && storyMatch[1] !== 'media' && method === 'DELETE') {
        const id = storyMatch[1];
        const rows = await env.DB.prepare('SELECT id FROM story_items WHERE story_id = ?').bind(id).all();
        const list = (rows && rows.results) || [];
        if (env.STORIES) {
          for (let i = 0; i < list.length; i++) {
            await env.STORIES.delete('story/' + list[i].id);
          }
        }
        await env.DB.prepare('DELETE FROM story_items WHERE story_id = ?').bind(id).run();
        await env.DB.prepare('DELETE FROM stories WHERE id = ?').bind(id).run();
        return json({ ok: true });
      }

      if (path === 'admin/summary' && method === 'GET') {
        const counts = await env.DB.prepare(
          "SELECT (SELECT COUNT(*) FROM bookings WHERE status = 'new') AS new_bookings, " +
          "       (SELECT COUNT(*) FROM bookings) AS total_bookings, " +
          "       (SELECT COALESCE(SUM(unread_owner), 0) FROM threads) AS unread_messages"
        ).first();
        const threads = await env.DB.prepare(
          'SELECT id, name, phone, last_at, unread_owner FROM threads ORDER BY last_at DESC LIMIT 8'
        ).all();
        return json({
          ok: true,
          new_bookings: (counts && counts.new_bookings) || 0,
          total_bookings: (counts && counts.total_bookings) || 0,
          unread_messages: (counts && counts.unread_messages) || 0,
          threads: threads.results || []
        });
      }

      if (path === 'admin/bookings' && method === 'GET') {
        const status = str(url.searchParams.get('status'), 20);
        const stmt = status && BOOKING_STATUS.indexOf(status) >= 0
          ? env.DB.prepare('SELECT * FROM bookings WHERE status = ? ORDER BY id DESC LIMIT 300').bind(status)
          : env.DB.prepare('SELECT * FROM bookings ORDER BY id DESC LIMIT 300');
        const rows = await stmt.all();
        return json({ ok: true, bookings: rows.results || [] });
      }

      let m = path.match(/^admin\/bookings\/(\d+)$/);
      if (m) {
        const id = parseInt(m[1], 10);
        if (method === 'PATCH') {
          const body = await readJson(request);
          if (!body) return bad('bad_body');
          const status = str(body.status, 20);
          if (BOOKING_STATUS.indexOf(status) < 0) return bad('bad_status');
          await env.DB.prepare('UPDATE bookings SET status = ?, updated_at = ? WHERE id = ?')
            .bind(status, iso(), id).run();
          return json({ ok: true });
        }
        if (method === 'DELETE') {
          await env.DB.prepare('DELETE FROM bookings WHERE id = ?').bind(id).run();
          return json({ ok: true });
        }
        return bad('method_not_allowed', 405);
      }

      if (path === 'admin/threads' && method === 'GET') {
        const rows = await env.DB.prepare(
          'SELECT t.id, t.name, t.phone, t.last_at, t.unread_owner, ' +
          '  (SELECT body FROM messages WHERE thread_id = t.id ORDER BY id DESC LIMIT 1) AS preview ' +
          'FROM threads t ORDER BY t.last_at DESC LIMIT 200'
        ).all();
        return json({ ok: true, threads: rows.results || [] });
      }

      m = path.match(/^admin\/threads\/([A-Za-z0-9]+)(\/reply|\/read)?$/);
      if (m) {
        const id = m[1];
        const action = m[2] || '';
        const thread = await env.DB.prepare('SELECT id, name, phone FROM threads WHERE id = ?').bind(id).first();
        if (!thread) return bad('not_found', 404);

        if (!action && method === 'GET') {
          const rows = await env.DB.prepare(
            'SELECT id, sender, body, created_at FROM messages WHERE thread_id = ? ORDER BY id ASC LIMIT 500'
          ).bind(id).all();
          return json({ ok: true, thread: thread, messages: rows.results || [] });
        }
        if (action === '/reply' && method === 'POST') {
          const body = await readJson(request);
          if (!body) return bad('bad_body');
          const text = str(body.body, 2000);
          if (!text) return bad('empty');
          const now = iso();
          const res = await env.DB.prepare(
            'INSERT INTO messages (thread_id, sender, body, created_at) VALUES (?, ?, ?, ?)'
          ).bind(id, 'owner', text, now).run();
          await env.DB.prepare('UPDATE threads SET last_at = ?, unread_owner = 0 WHERE id = ?').bind(now, id).run();
          return json({
            ok: true,
            message: { id: res.meta ? res.meta.last_row_id : null, sender: 'owner', body: text, created_at: now }
          });
        }
        if (action === '/read' && method === 'POST') {
          await env.DB.prepare('UPDATE threads SET unread_owner = 0 WHERE id = ?').bind(id).run();
          return json({ ok: true });
        }
        if (!action && method === 'DELETE') {
          await env.DB.prepare('DELETE FROM messages WHERE thread_id = ?').bind(id).run();
          await env.DB.prepare('DELETE FROM threads WHERE id = ?').bind(id).run();
          return json({ ok: true });
        }
        return bad('method_not_allowed', 405);
      }
    }

    return json({ error: 'not_found', path: path }, 404);
  } catch (e) {
    return json({ error: 'server_error', message: String((e && e.message) || e) }, 500);
  }
}
