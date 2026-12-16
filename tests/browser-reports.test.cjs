const test = require('node:test'),
  assert = require('node:assert/strict'),
  ts = require('typescript'),
  fs = require('node:fs');
const { randomUUID } = require('node:crypto');
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
function setup({ enabled = true, fail = false, network, server = false } = {}) {
  const requests = [],
    calls = [],
    window = new EventTarget(),
    document = new EventTarget();
  window.location = { pathname: '/ar/products/private' };
  document.createElement = () => ({remove() {}});
  document.head = { appendChild: (s) => (fail ? s.onerror() : s.onload()) };
  window.gtag = (...args) => calls.push(args);
  const modules = {};
  for (const file of ['sdk-loader', 'browser-reports', 'marketing']) {
    const code = ts.transpileModule(fs.readFileSync('src/lib/' + file + '.ts', 'utf8'), {
      compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS },
    }).outputText;
    const output = {};
    modules['./' + file] = output;
    new Function('exports', 'require', 'window', 'document', 'location', 'fetch', code)(
      output,
      (key) => modules[key],
      window,
      document,
      { pathname: '/ar/products/private', search: '?utm=secret', origin: 'https://example.org' },
      async (url, init) => {
        requests.push({ url, ...init, body: JSON.parse(init.body) });
        return network ? network() : { status: 201 };
      },
    );
  }
  const marketing = modules['./marketing'];
  const providers = ['ga4', 'gtm', 'meta', 'google_ads', 'tiktok', 'snapchat', 'linkedin', 'pinterest'];
  marketing.configureMarketing({
    observability: { enabled, batchSize: 20, flushMs: 10, maxQueue: 100, retries: 2 },
    providers: Object.fromEntries(
      providers.map((p) => [p, { enabled: true, environment: 'production', mode: 'both', publicConfig: {} }]),
    ),
    eventRules: providers.map((provider) => ({
      provider,
      eventName: 'page_view',
      conversionId: '1',
      conversionLabel: 'test',
      browserEnabled: true,
      serverEnabled: server && provider === 'ga4',
    })),
  });
  return { marketing, requests, calls, window };
}
const yes = { analytics: true, ads: true, version: 1 },
  no = { analytics: false, ads: false, version: 1 };
test('eight providers, one logical ID, navigation, isolated SDK error and no replay', async () => {
  const { marketing: m, window: w, requests: r, calls } = setup({ server: true });
  await m.applyConsent(yes);
  w.fbq = () => {
    throw Error('private');
  };
  delete w.lintrk;
  const eventId = randomUUID();
  m.trackEvent('page_view', { eventId });
  m.trackEvent('page_view', { eventId });
  w.dispatchEvent(new Event('pagehide'));
  assert.equal(r.length, 2);
  assert.equal(r[0].body.eventId, eventId);
  const records = r[1].body.records;
  assert.equal(records.length, 8);
  assert.ok(r[1].keepalive);
  assert.equal(records.find((x) => x.provider === 'meta').status, 'error');
  assert.equal(records.find((x) => x.provider === 'linkedin').status, 'sdk_unavailable');
  assert.ok(records.every((x) => x.eventId === eventId && x.sourcePath === '/ar/products'));
  assert.equal(calls.filter((x) => x[0] === 'event' && x[1] === 'page_view').length, 1);
});
test('denied or withdrawn consent clears pending records', async () => {
  const { marketing: m, requests } = setup();
  await m.applyConsent(no);
  assert.equal(m.trackEvent('page_view'), false);
  await m.applyConsent(yes);
  m.trackEvent('page_view');
  await m.applyConsent(no);
  await wait(30);
  assert.equal(requests.length, 0);
});
test('disabled reporting preserves GA4', async () => {
  const { marketing: m, requests, calls } = setup({ enabled: false });
  await m.applyConsent(yes);
  m.trackEvent('page_view');
  await wait(30);
  assert.equal(requests.length, 0);
  assert.equal(calls.filter((x) => x[1] === 'page_view').length, 1);
});
test('unavailable scripts never imply blocking', async () => {
  const { marketing: m, requests } = setup({ fail: true });
  await m.applyConsent(yes);
  m.trackEvent('page_view');
  await wait(25);
  assert.ok(requests[0].body.records.every((x) => x.status === 'sdk_unavailable'));
});
for (const network of [
  async () => {
    throw Error();
  },
  async () => ({ status: 503 }),
])
  test('bounded retries for ' + network, async () => {
    const { marketing: m, requests } = setup({ network });
    await m.applyConsent(yes);
    m.trackEvent('page_view');
    await wait(95);
    assert.equal(requests.length, 3);
  });
test('slow API does not serialize tracking', async () => {
  const {
    marketing: m,
    requests,
    calls,
  } = setup({
    network: async () => {
      await wait(65);
      return { status: 201 };
    },
  });
  await m.applyConsent(yes);
  m.trackEvent('page_view');
  await wait(20);
  assert.equal(requests.length, 1);
  m.trackEvent('page_view');
  assert.equal(calls.filter((x) => x[1] === 'page_view').length, 2);
  await wait(120);
  assert.equal(requests.length, 2);
});

test('queue is capped at 100 and leaves in batches of 20', async () => {
  const { marketing: m, window: w, requests } = setup();
  await m.applyConsent(yes);
  for (let i = 0; i < 15; i++) m.trackEvent('page_view');
  w.dispatchEvent(new Event('pagehide'));
  assert.deepEqual(
    requests.map((r) => r.body.records.length),
    [20, 20, 20, 20, 20],
  );
  await m.applyConsent(no);
  assert.ok(requests.every((r) => r.signal.aborted));
});
