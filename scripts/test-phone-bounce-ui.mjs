// Taps Sakuga's phone buttons with real touch events and checks that the bounce is painted.
// Needs Vite on port 5196 (or KAZE_TEST_URL).
import assert from "node:assert/strict";
import { installDualInterfaceFixture } from "../tests/fixtures/dualInterfaceBackend.mjs";
const { chromium } = await import(process.env.KAZE_PLAYWRIGHT_MODULE || "/home/abhi/.cache/ms-playwright-go/1.57.0/package/index.mjs");
const api = `export const isTauri=()=>false;export const executeQuery=q=>window.__kazeFixture.query(q);export const dispatchCommand=c=>window.__kazeFixture.command(c);export const subscribeBackendEvents=async cb=>{window.__kazeFixture.listeners.add(cb);return ()=>window.__kazeFixture.listeners.delete(cb);};`;
const browser = await chromium.launch({ executablePath: "/usr/bin/chromium", headless: true, args: ["--no-sandbox"] });

async function open(reducedMotion) {
  const context = await browser.newContext({
    viewport: { width: 393, height: 851 }, hasTouch: true, isMobile: true, reducedMotion,
    userAgent: "Mozilla/5.0 (Linux; Android 15) AppleWebKit/537.36 Chrome/140.0 Mobile Safari/537.36",
  });
  await context.addInitScript({ content: `sessionStorage.setItem('test.interface-style','sakuga');(${installDualInterfaceFixture.toString()})();` });
  await context.route("**/src/services/api.ts*", (r) => r.fulfill({ contentType: "text/javascript", body: api }));
  const page = await context.newPage();
  page.setDefaultTimeout(10000);
  await page.goto(process.env.KAZE_TEST_URL || "http://127.0.0.1:5196");
  await page.locator(".skp-tab").first().waitFor();
  return page;
}

/** Taps a button and returns every distinct scale painted in the next 600 ms. */
async function tap(page, locator) {
  await locator.evaluate((el) => {
    window.scales = new Set();
    const end = performance.now() + 600;
    const sample = () => { window.scales.add(getComputedStyle(el).scale); if (performance.now() < end) requestAnimationFrame(sample); };
    requestAnimationFrame(sample);
  });
  await locator.tap();
  await page.waitForTimeout(650);
  return page.evaluate(() => [...window.scales]);
}

try {
  const page = await open("no-preference");
  const targets = {
    Next: page.locator(".sk-phone").getByRole("button", { name: "Next", exact: true }).first(),
    Pause: page.locator(".sk-phone").getByRole("button", { name: /^(Play|Pause)$/ }).first(),
    "Library tab": page.locator(".skp-tab", { hasText: "Library" }),
    "Library filter": page.locator(".sk-pick").nth(1),
  };
  for (const [name, locator] of Object.entries(targets)) {
    const scales = await tap(page, locator);
    console.log(name, scales.length, scales.slice(0, 4));
    assert.ok(scales.includes("1.08 0.86"), `${name} squashes`);
    assert.ok(scales.length > 5, `${name} springs back over several frames`);
    assert.equal(await locator.getAttribute("data-bounce"), null, `${name} is clean after the bounce`);
  }
  const still = await open("reduce");
  const scales = await tap(still, still.locator(".skp-tab", { hasText: "Library" }));
  assert.deepEqual(scales, ["none"], "reduced motion stays still");
  console.log("PASS phone press bounce");
} finally { await browser.close(); }
