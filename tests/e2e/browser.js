// Starts a browser with the extension loaded and the local fixture proxy as its only route out.
// playwright-core is a developer tool, not a dependency: set SE_PLAYWRIGHT to a folder that has it installed.
const fs = require('fs');
const os = require('os');
const path = require('path');
const load = () => require(require.resolve('playwright-core', { paths: [process.env.SE_PLAYWRIGHT || process.cwd(), __dirname] }));

async function chromium(extensionDir, port, { channel, headless = true, profile, locale = 'en-US', scale } = {}) {
  const { chromium: pw } = load();
  const dir = profile || fs.mkdtempSync(path.join(os.tmpdir(), 'se-e2e-'));
  const ctx = await pw.launchPersistentContext(dir, {
    ...(channel ? { channel } : { channel: 'chromium' }), headless, locale, ...(scale ? { deviceScaleFactor: scale } : {}), viewport: { width: 1280, height: 900 }, ignoreHTTPSErrors: true,
    proxy: { server: `http://127.0.0.1:${port}` },
    ignoreDefaultArgs: ['--disable-extensions'],
    args: [`--lang=${locale}`, `--disable-extensions-except=${extensionDir}`, `--load-extension=${extensionDir}`, '--ignore-certificate-errors', '--proxy-bypass-list=<-loopback>']
  });
  const worker = ctx.serviceWorkers()[0] || await ctx.waitForEvent('serviceworker', { timeout: 15000 });
  return { ctx, worker, id: worker.url().split('/')[2], profile: dir,
    async close() { await ctx.close(); if (!profile) fs.rmSync(dir, { recursive: true, force: true, maxRetries: 5 }); } };
}
module.exports = { chromium, load };
