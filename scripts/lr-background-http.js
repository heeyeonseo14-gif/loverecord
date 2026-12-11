'use strict';

/*
 * Cloud Run HTTP adapter for the same CHAR worker used by GitHub Actions.
 * Deploy with Cloud Run authentication required and grant Cloud Scheduler's
 * dedicated service account roles/run.invoker. Never deploy unauthenticated.
 */
const http = require('node:http');
const { run } = require('./lr-background-runner');

const PORT = Number(process.env.PORT) || 8080;
let activeRun = null;

function reply(res, statusCode, body) {
  const payload = JSON.stringify(body);
  res.writeHead(statusCode, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    'Content-Length': Buffer.byteLength(payload)
  });
  res.end(payload);
}

const server = http.createServer(async (req, res) => {
  const path = new URL(req.url || '/', 'http://127.0.0.1').pathname;
  if (req.method === 'GET' && path === '/healthz') {
    return reply(res, 200, { ok: true, service: 'love-record-char-worker' });
  }
  if (req.method !== 'POST' || path !== '/run') {
    return reply(res, 404, { ok: false, error: 'not-found' });
  }

  const scheduleTime = String(req.headers['x-cloudscheduler-scheduletime'] || 'manual').slice(0, 100);
  if (activeRun) {
    console.log(`Cloud Scheduler duplicate/overlap ignored; scheduleTime=${scheduleTime}.`);
    return reply(res, 202, { ok: true, status: 'already-running', scheduleTime });
  }

  activeRun = run();
  try {
    await activeRun;
    return reply(res, 200, { ok: true, status: 'completed', scheduleTime });
  } catch (error) {
    console.error('Cloud Run CHAR worker failed:', String(error?.message || error).slice(0, 300));
    return reply(res, 500, { ok: false, status: 'failed', scheduleTime, error: String(error?.message || 'worker-failed').slice(0, 240) });
  } finally {
    activeRun = null;
  }
});

server.listen(PORT, '0.0.0.0', () => {
  console.log(`LOVE RECORD CHAR worker listening on port ${PORT}; source=cloud-scheduler.`);
});

process.on('SIGTERM', () => server.close(() => process.exit(0)));
