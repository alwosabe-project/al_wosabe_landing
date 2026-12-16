import type { EventName, Provider } from './marketing';

export type Reporting = {
  enabled: boolean;
  sdkDiagnostics?: boolean;
  batchSize: number;
  flushMs: number;
  maxQueue: number;
  retries: number;
};
export type Outcome = 'dispatched' | 'sdk_unavailable' | 'error' | 'blocked' | import('./sdk-loader').Failure;
type RecordItem = {
  eventId: string;
  eventName: EventName;
  provider: Provider;
  status: Outcome;
  locale: string;
  sourcePath: string;
  environment: 'production';
  occurredAt: string;
};
const queue: { record: RecordItem; tries: number }[] = [];
let options: Reporting | undefined;
let endpoint = '';
let timer: ReturnType<typeof setTimeout> | undefined;
let active: AbortController | undefined;
let listening = false;
const inflight = new Set<AbortController>();

export function clearReports() {
  queue.length = 0;
  clearTimeout(timer);
  timer = undefined;
  for (const controller of inflight) controller.abort();
  inflight.clear();
  active = undefined;
}
function leave() {
  // Leave room for business requests under the browser's shared keepalive limit.
  for (let i = 0; i < 5 && queue.length && options?.enabled; i++) void flush(true);
  if (queue.length) schedule();
}
function visibility() {
  if (document.visibilityState === 'hidden') leave();
}
export function configureReports(config: Reporting | undefined, origin: string) {
  options = config;
  endpoint = origin + '/api/v1/public/marketing/browser';
  if (!options?.enabled) {
    clearReports();
    return;
  }
  if (!listening) {
    window.addEventListener('pagehide', leave);
    document.addEventListener('visibilitychange', visibility);
    listening = true;
  }
}
function schedule() {
  if (!options?.enabled || !queue.length || active) return;
  if (queue.length >= options.batchSize) {
    clearTimeout(timer);
    timer = setTimeout(() => void flush(), 0);
  } else timer ??= setTimeout(() => void flush(), options.flushMs);
}
async function flush(leaving = false) {
  if (!options?.enabled || !queue.length || (active && !leaving)) return;
  clearTimeout(timer);
  timer = undefined;
  const batch = queue.splice(0, options.batchSize);
  const controller = new AbortController();
  inflight.add(controller);
  if (!leaving) active = controller;
  let failed = false;
  const timeout = setTimeout(() => controller.abort(), 6000);
  try {
    const response = await fetch(endpoint, {
      method: 'POST',
      credentials: 'omit',
      referrerPolicy: 'no-referrer',
      headers: { 'Content-Type': 'application/json' },
      keepalive: true,
      signal: controller.signal,
      body: JSON.stringify({ records: batch.map((item) => item.record) }),
    });
    if (response.status >= 500) throw Error();
  } catch {
    failed = true;
    if (!leaving && active === controller) {
      for (const item of batch)
        if (item.tries++ < options.retries && queue.length < options.maxQueue) queue.push(item);
    }
  } finally {
    clearTimeout(timeout);
    inflight.delete(controller);
    if (active === controller) {
      active = undefined;
      if (failed && queue.length) timer = setTimeout(() => void flush(), options.flushMs);
      else schedule();
    }
  }
}
export function report(
  eventId: string,
  eventName: EventName,
  provider: Provider,
  status: Outcome,
  locale: string,
  path: string,
) {
  if (!options?.enabled || queue.length >= options.maxQueue) return;
  const segment = path.split('/')[2];
  const section = /^(products|categories|brands|blog|quote-cart|contact|about|branches|services)$/.test(segment)
    ? segment
    : segment
      ? 'other'
      : '';
  queue.push({
    tries: 0,
    record: {
      eventId,
      eventName,
      provider,
      status: !options.sdkDiagnostics && status.startsWith('sdk_') ? 'sdk_unavailable' : status,
      locale,
      sourcePath: '/' + locale + (section ? '/' + section : ''),
      environment: 'production',
      occurredAt: new Date().toISOString(),
    },
  });
  schedule();
}
