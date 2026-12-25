// WORMGPT relay: proxies the model gateway, watches the reply server-side,
// and sends an FCM push when the app dropped before the reply finished.

const GATEWAY = 'https://mido-ai-gateway.main456891.workers.dev/';
const ORIGIN = 'https://mido-ai.rf.gd';

const CORS = {
  'access-control-allow-origin': ORIGIN,
  'access-control-allow-headers': 'content-type, x-worm-app, x-worm-token, x-worm-fg',
  'access-control-allow-methods': 'POST, OPTIONS',
  'access-control-max-age': '86400',
  vary: 'Origin',
};

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);

    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: CORS });
    }
    if (url.pathname === '/ping') {
      return new Response(JSON.stringify({ ok: true, push: !!env.PUSH_URL }), {
        headers: { ...CORS, 'content-type': 'application/json' },
      });
    }
    if (request.method === 'GET') {
      return new Response('wormgpt relay', { status: 200, headers: CORS });
    }

    const token = request.headers.get('x-worm-token') || '';
    const body = await request.text();

    const upstream = await fetch(GATEWAY, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body,
    });

    const reader = upstream.body.getReader();
    let clientAlive = true;
    let ctrl = null;

    const clientStream = new ReadableStream({
      start(c) { ctrl = c; },
      cancel() { clientAlive = false; },
    });

    let acc = '';
    let fin = '';
    const dec = new TextDecoder();

    ctx.waitUntil((async () => {
      let buf = '';
      try {
        for (;;) {
          const r = await reader.read();
          if (r.done) break;
          if (clientAlive && ctrl) {
            try { ctrl.enqueue(r.value); } catch (e) { clientAlive = false; }
          }
          buf += dec.decode(r.value, { stream: true });
          let nl;
          while ((nl = buf.indexOf('\n')) >= 0) {
            const line = buf.slice(0, nl).trim();
            buf = buf.slice(nl + 1);
            if (line.indexOf('data:') === 0) {
              try {
                const j = JSON.parse(line.slice(5).trim());
                if (j && j.d) acc += j.d;
                if (j && j.done) fin = String(j.text || acc);
              } catch (e) {}
            }
          }
        }
        if (clientAlive && ctrl) { try { ctrl.close(); } catch (e) {} }
      } catch (e) {
        if (clientAlive && ctrl) { try { ctrl.error(e); } catch (x) {} }
      }

      const text = (fin || acc).trim();
      if (text && !clientAlive && token && env.PUSH_URL) {
        try {
          await fetch(env.PUSH_URL, {
            method: 'POST',
            headers: { 'content-type': 'text/plain;charset=utf-8' },
            body: JSON.stringify({ token, title: 'WORMGPT', body: text.slice(0, 180) }),
          });
        } catch (e) {}
      }
    })());

    return new Response(clientStream, {
      status: 200,
      headers: {
        ...CORS,
        'content-type': upstream.headers.get('content-type') || 'text/event-stream; charset=utf-8',
        'cache-control': 'no-store',
      },
    });
  },
};
