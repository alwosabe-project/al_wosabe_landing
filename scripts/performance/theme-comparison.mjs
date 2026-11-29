import fs from 'node:fs/promises';
import { importTool, reportDirectory, chromeExecutable } from './tooling.mjs';

const { default: lighthouse } = await importTool('lighthouse');
const { launch } = await importTool('chrome-launcher');
const [before = 'http://127.0.0.1:3101', after = 'http://127.0.0.1:3100', repeats = '3'] = process.argv.slice(2);
const directory = `${reportDirectory}/theme-comparison`;
await fs.mkdir(directory, { recursive: true });
const results = [];
// Compare production builds with the same fixture API, machine and browser.
// Run after other browser tests finish to avoid competing CPU workloads.
for (const mode of ['mobile', 'desktop']) {
  for (let run = 0; run <= Number(repeats); run++) for (const [label, base] of [['before', before], ['after', after]]) {
    const chrome = await launch({ chromePath: chromeExecutable, chromeFlags: ['--headless=new', '--no-first-run', '--disable-extensions', '--disable-gpu'] });
    try {
      const { lhr } = await lighthouse(`${base}/ar`, {
        port: chrome.port, output: 'json', logLevel: 'error', onlyCategories: ['performance'],
        ...(mode === 'desktop' ? {
          formFactor: 'desktop', screenEmulation: { mobile: false, width: 1350, height: 940, deviceScaleFactor: 1, disabled: false },
          throttling: { rttMs: 40, throughputKbps: 10240, cpuSlowdownMultiplier: 1 },
        } : {}),
      });
      if (lhr.runtimeError) throw new Error(JSON.stringify(lhr.runtimeError));
      // Warm both image optimizers before retaining measurements.
      if (run === 0) continue;
      const result = {
        label, mode, run, performance: lhr.categories.performance.score,
        metrics: Object.fromEntries(['first-contentful-paint', 'largest-contentful-paint', 'total-blocking-time', 'cumulative-layout-shift'].map(key => [key, lhr.audits[key].numericValue])),
      };
      results.push(result);
      console.log(JSON.stringify(result));
      await fs.writeFile(`${directory}/${label}-${mode}-${run}.json`, JSON.stringify(lhr));
    } finally {
      await chrome.kill();
    }
  }
}
const median = values => [...values].sort((a, b) => a - b)[Math.floor(values.length / 2)];
const summary = [];
for (const mode of ['mobile', 'desktop']) for (const label of ['before', 'after']) {
  const rows = results.filter(row => row.mode === mode && row.label === label);
  summary.push({ label, mode, runs: rows.length, performance: median(rows.map(row => row.performance)), metrics: Object.fromEntries(Object.keys(rows[0].metrics).map(key => [key, median(rows.map(row => row.metrics[key]))])) });
}
await fs.writeFile(`${directory}/summary.json`, JSON.stringify(summary, null, 2));
console.log(JSON.stringify(summary, null, 2));
