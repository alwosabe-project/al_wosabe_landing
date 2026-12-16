export type Failure = 'sdk_load_failed' | 'sdk_timeout' | 'sdk_not_ready';
type Result = 'loaded' | Failure;
type Entry =
  | { state: 'loading'; task: Promise<Result>; controller: AbortController }
  | { state: 'loaded' | 'failed' };
const scripts = new Map<string, Entry>();

export function cancelLoads() {
  for (const entry of scripts.values())
    if (entry.state === 'loading') entry.controller.abort();
}

function attempt(src: string, signal: AbortSignal): Promise<Result> {
  return new Promise((resolve) => {
    const script = document.createElement('script');
    const timer = setTimeout(() => finish('sdk_timeout'), 8000);
    const cancel = () => finish('sdk_not_ready');
    function finish(result: Result) {
      clearTimeout(timer);
      signal.removeEventListener('abort', cancel);
      script.onerror = script.onload = null;
      if (result !== 'loaded') script.remove();
      resolve(result);
    }
    signal.addEventListener('abort', cancel, { once: true });
    script.onerror = () => finish('sdk_load_failed');
    script.onload = () => finish('loaded');
    try {
      script.async = true;
      script.referrerPolicy = 'no-referrer';
      script.src = src;
      document.head.appendChild(script);
    } catch {
      finish('sdk_load_failed');
    }
  });
}

async function run(src: string, signal: AbortSignal, allowed: () => boolean): Promise<Result> {
  if (signal.aborted || !allowed()) return 'sdk_not_ready';
  const first = await attempt(src, signal);
  if (first === 'loaded' || signal.aborted) return first;
  // Retry only the download, never a vendor call.
  await new Promise<void>((resolve) => {
    const timer = setTimeout(done, 500);
    function done() {
      clearTimeout(timer);
      signal.removeEventListener('abort', done);
      resolve();
    }
    signal.addEventListener('abort', done, { once: true });
  });
  if (signal.aborted || !allowed()) return 'sdk_not_ready';
  return attempt(src, signal);
}

export function load(src: string, allowed: () => boolean): Promise<Result> {
  const current = scripts.get(src);
  if (current?.state === 'loaded') return Promise.resolve('loaded');
  if (current?.state === 'loading' && !current.controller.signal.aborted) return current.task;
  const controller = new AbortController();
  const task = Promise.resolve()
    .then(() => run(src, controller.signal, allowed))
    .catch((): Result => 'sdk_load_failed')
    .then((result) => {
      const entry = scripts.get(src);
      if (entry?.state === 'loading' && entry.controller === controller)
        scripts.set(src, { state: result === 'loaded' ? 'loaded' : 'failed' });
      return result;
    });
  scripts.set(src, { state: 'loading', task, controller });
  return task;
}
