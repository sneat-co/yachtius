import assert from "node:assert/strict";
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { extname, resolve, sep } from "node:path";

import { expect, test } from "@playwright/test";

const DIST_ROOT = resolve("dist");
// The six current-tree journeys execute 2640/2690 V8 bytes (98.14%). Keep the
// floor just below that measured result so losing a real runtime branch fails CI.
const MIME_TYPES = new Map([
  [".css", "text/css; charset=utf-8"],
  [".html", "text/html; charset=utf-8"],
  [".js", "text/javascript; charset=utf-8"],
  [".svg", "image/svg+xml"],
  [".xml", "application/xml; charset=utf-8"],
]);

let origin;
let server;
const runtimeCoverage = [];

test.beforeAll(async () => {
  server = createServer(async (request, response) => {
    const url = new URL(request.url ?? "/", "http://127.0.0.1");
    let relativePath = decodeURIComponent(url.pathname).replace(/^\/+/, "");
    if (!relativePath || relativePath.endsWith("/")) relativePath += "index.html";
    const filePath = resolve(DIST_ROOT, relativePath);
    if (!filePath.startsWith(`${DIST_ROOT}${sep}`)) {
      response.writeHead(403).end();
      return;
    }

    try {
      const body = await readFile(filePath);
      response.writeHead(200, {
        "content-type": MIME_TYPES.get(extname(filePath)) ?? "application/octet-stream",
      });
      response.end(body);
    } catch (error) {
      if (error?.code !== "ENOENT") throw error;
      response.writeHead(404).end();
    }
  });
  await new Promise((resolveListening, rejectListening) => {
    server.once("error", rejectListening);
    server.listen(0, "127.0.0.1", resolveListening);
  });
  const address = server.address();
  assert(address && typeof address === "object");
  origin = `http://127.0.0.1:${address.port}`;
});

test.afterAll(async () => {
  if (server) {
    await new Promise((resolveClosed, rejectClosed) => {
      server.close((error) => (error ? rejectClosed(error) : resolveClosed()));
    });
  }

  const coverage = inlineRuntimeCoverage(runtimeCoverage);
  const percentage = coverage.percent;
  console.log(
    `Built inline consent runtime V8 coverage: ${percentage.toFixed(2)}% ` +
      `(${coverage.covered}/${coverage.total} bytes)`,
  );
  expect(
    percentage,
    `built inline consent coverage ${percentage.toFixed(2)}% is below 98%`,
  ).toBeGreaterThanOrEqual(98);
});

async function withLanding(
  browser,
  { region = "IE", storage = undefined, traceFailure = false } = {},
  verify,
) {
  const context = await browser.newContext();
  if (storage === "blocked") {
    await context.addInitScript(() => {
      Object.defineProperty(window, "localStorage", {
        configurable: true,
        get() {
          throw new DOMException("storage blocked", "SecurityError");
        },
      });
    });
  } else if (storage) {
    await context.addInitScript((value) => {
      localStorage.setItem("ga-consent", value);
    }, storage);
  }

  const page = await context.newPage();
  let traceRequests = 0;
  await page.route("https://www.googletagmanager.com/**", (route) =>
    route.fulfill({ contentType: "text/javascript", body: "" }),
  );
  await page.route("**/cdn-cgi/trace", (route) => {
    traceRequests += 1;
    return traceFailure
      ? route.abort("failed")
      : route.fulfill({ contentType: "text/plain", body: `colo=DUB\nloc=${region}\n` });
  });
  await page.coverage.startJSCoverage({
    reportAnonymousScripts: true,
    resetOnNavigation: false,
  });

  try {
    await page.goto(origin, { waitUntil: "load" });
    await verify(page, () => traceRequests);
  } finally {
    runtimeCoverage.push(...(await page.coverage.stopJSCoverage()));
    await context.close();
  }
}

async function dataLayerCommands(page) {
  return page.evaluate(() =>
    window.dataLayer.map((entry) =>
      Array.from(entry, (value) => (value instanceof Date ? "date" : value)),
    ),
  );
}

test("a gated visitor can accept and persist analytics consent", async ({ browser }) => {
  await withLanding(browser, { region: "IE" }, async (page, traceRequests) => {
    const banner = page.locator("#ga-consent-banner");
    await banner.waitFor({ timeout: 3_000 });
    assert.equal(await banner.getAttribute("role"), "dialog");
    assert.equal(await banner.locator("a").getAttribute("href"), "/privacy/");

    await page.locator("#ga-accept").click();

    await assert.doesNotReject(banner.waitFor({ state: "detached" }));
    assert.equal(await page.evaluate(() => localStorage.getItem("ga-consent")), "granted");
    assert.equal(traceRequests(), 1);
    const commands = await dataLayerCommands(page);
    assert.deepEqual(commands[0].slice(0, 1), ["js"]);
    assert.equal(commands.filter(([name]) => name === "consent").length, 3);
    assert.deepEqual(commands.at(-1), [
      "consent",
      "update",
      { analytics_storage: "granted" },
    ]);
  });
});

test("declining persists the choice and suppresses the banner after reload", async ({ browser }) => {
  await withLanding(browser, { region: "DE" }, async (page, traceRequests) => {
    await page.locator("#ga-consent-banner").waitFor({ timeout: 3_000 });
    await page.locator("#ga-decline").click();
    assert.equal(await page.evaluate(() => localStorage.getItem("ga-consent")), "denied");

    await page.reload({ waitUntil: "load" });

    assert.equal(await page.locator("#ga-consent-banner").count(), 0);
    assert.equal(traceRequests(), 1);
  });
});

test("a previous grant updates consent without another geo request", async ({ browser }) => {
  await withLanding(browser, { storage: "granted" }, async (page, traceRequests) => {
    assert.equal(await page.locator("#ga-consent-banner").count(), 0);
    assert.equal(traceRequests(), 0);
    const commands = await dataLayerCommands(page);
    assert.deepEqual(commands.at(-1), [
      "consent",
      "update",
      { analytics_storage: "granted" },
    ]);
  });
});

test("an ungated visitor never sees the consent banner", async ({ browser }) => {
  await withLanding(browser, { region: "US" }, async (page, traceRequests) => {
    await page.waitForTimeout(25);
    assert.equal(await page.locator("#ga-consent-banner").count(), 0);
    assert.equal(traceRequests(), 1);
  });
});

test("a failed geo lookup keeps the banner closed", async ({ browser }) => {
  await withLanding(browser, { traceFailure: true }, async (page, traceRequests) => {
    await page.waitForTimeout(25);
    assert.equal(await page.locator("#ga-consent-banner").count(), 0);
    assert.equal(traceRequests(), 1);
  });
});

test("restricted storage cannot prevent defaults, config, or an in-memory choice", async ({
  browser,
}) => {
  await withLanding(browser, { region: "IE", storage: "blocked" }, async (page) => {
    const banner = page.locator("#ga-consent-banner");
    await banner.waitFor({ timeout: 3_000 });
    await page.locator("#ga-accept").click();
    await banner.waitFor({ state: "detached" });

    const commands = await dataLayerCommands(page);
    assert.deepEqual(commands.slice(1, 4).map(([name]) => name), [
      "consent",
      "consent",
      "config",
    ]);
    assert.deepEqual(commands.at(-1), [
      "consent",
      "update",
      { analytics_storage: "granted" },
    ]);
  });
});

function inlineRuntimeCoverage(entries) {
  const matching = entries.filter(
    (entry) =>
      entry.source?.includes("ga-consent-banner") &&
      entry.source.includes("gaSetConsent") &&
      entry.source.includes("/cdn-cgi/trace"),
  );
  assert.ok(matching.length > 0, "V8 did not report the built inline consent script");
  const source = matching[0].source;
  assert.ok(
    matching.every((entry) => entry.source === source),
    "built inline consent script changed between scenarios",
  );

  const ranges = matching
    .flatMap(executedRanges)
    .sort((left, right) => left.start - right.start || left.end - right.end);
  const merged = [];
  for (const range of ranges) {
    const previous = merged.at(-1);
    if (!previous || range.start > previous.end) {
      merged.push({ ...range });
    } else {
      previous.end = Math.max(previous.end, range.end);
    }
  }
  const covered = merged.reduce((total, range) => total + range.end - range.start, 0);
  return { covered, total: source.length, percent: (covered / source.length) * 100 };
}

function executedRanges(entry) {
  const ranges = entry.functions.flatMap((fn) =>
    fn.ranges.map((range) => ({
      start: range.startOffset,
      end: range.endOffset,
      count: range.count,
    })),
  );
  const boundaries = [...new Set(ranges.flatMap((range) => [range.start, range.end]))].sort(
    (left, right) => left - right,
  );
  const executed = [];
  for (let index = 0; index < boundaries.length - 1; index += 1) {
    const start = boundaries[index];
    const end = boundaries[index + 1];
    const active = ranges
      .filter((range) => range.start <= start && range.end >= end)
      .sort(
        (left, right) =>
          left.end - left.start - (right.end - right.start) || left.count - right.count,
      )[0];
    if (active?.count > 0) executed.push({ start, end });
  }
  return executed;
}
