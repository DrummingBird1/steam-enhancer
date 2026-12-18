// A stand-in for Steam on this computer. Every browser in scripts/e2e is started with this as its proxy, and the
// proxy never opens an outside connection: whatever host a page or the extension asks for, the answer comes from
// the handlers below. So no test can reach Steam, sell an item or touch an account.
const http = require('http');
const https = require('https');
const net = require('net');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { execFileSync } = require('child_process');
const pages = require('./pages');

function certificate() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'se-e2e-cert-'));
  const key = path.join(dir, 'key.pem'), cert = path.join(dir, 'cert.pem');
  execFileSync('openssl', ['req', '-x509', '-newkey', 'rsa:2048', '-nodes', '-days', '2', '-keyout', key, '-out', cert,
    '-subj', '/CN=localhost', '-addext', 'subjectAltName=DNS:steamcommunity.com,DNS:store.steampowered.com,DNS:*.steampowered.com'],
  { stdio: 'ignore', env: { ...process.env, MSYS_NO_PATHCONV: '1' } });
  const out = { key: fs.readFileSync(key), cert: fs.readFileSync(cert) };
  fs.rmSync(dir, { recursive: true, force: true });
  return out;
}

// What the fake Steam answers. Tests change these between steps.
const fresh = () => ({
  owner: '76561190000000001', viewer: '76561190000000001',
  wallet: { wallet_currency: 1, wallet_market_minimum: 1, wallet_currency_increment: 1, wallet_fee: 1, wallet_fee_base: 0, wallet_fee_minimum: 1, wallet_fee_percent: '0.05', wallet_publisher_fee_percent_default: '0.10', success: 1 },
  items: null, prices: {}, books: {}, listings: [],
  priceDelay: 0, overview: null, sell: { status: 200, json: { success: true } }, sellDelay: 0,
  trade: null, country: 'US', wishlist: null, notJson: null, money: null, owned: null
});

async function start() {
  const state = fresh();
  const log = []; // { host, path, method, body, t }
  const handler = (req, res) => {
    const u = new URL(req.url, `https://${req.headers.host}`);
    let body = '';
    req.on('data', (c) => { body += c; });
    req.on('end', async () => {
      const entry = { host: u.hostname, path: u.pathname, query: u.searchParams, method: req.method, body, t: Date.now() };
      log.push(entry);
      const send = (status, type, text, headers = {}) => {
        if (res.destroyed) return;
        res.writeHead(status, { 'content-type': type, 'access-control-allow-origin': '*', ...headers });
        res.end(text);
      };
      const json = (o, status = 200) => send(status, 'application/json; charset=utf-8', JSON.stringify(o));
      try { await pages.handle({ entry, state, json, send, html: (h) => send(200, 'text/html; charset=utf-8', h) }); }
      catch (e) { console.error(e); send(500, 'text/plain', 'the stand-in failed; see the console'); }
    });
  };
  const secure = https.createServer(certificate(), handler);
  await new Promise((r) => secure.listen(0, '127.0.0.1', r));
  const proxy = http.createServer((req, res) => handler(req, res));
  proxy.on('connect', (req, client, head) => {
    const up = net.connect(secure.address().port, '127.0.0.1', () => {
      client.write('HTTP/1.1 200 OK\r\n\r\n');
      if (head.length) up.write(head);
      up.pipe(client); client.pipe(up);
    });
    up.on('error', () => client.destroy());
    client.on('error', () => up.destroy());
  });
  await new Promise((r) => proxy.listen(0, '127.0.0.1', r));
  return {
    port: proxy.address().port, state, log,
    reset() { for (const k of Object.keys(state)) delete state[k]; Object.assign(state, fresh()); log.length = 0; },
    posts: (p) => log.filter((e) => e.method === 'POST' && e.path.startsWith(p)),
    stop() { proxy.closeAllConnections(); secure.closeAllConnections(); proxy.close(); secure.close(); }
  };
}
module.exports = { start };
