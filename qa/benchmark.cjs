const { chromium } = require("playwright-core");
(async () => {
  // Use the installed Edge browser and the server URL supplied on the command line.
  const browser = await chromium.launch({ channel: "msedge" });
  const page = await browser.newPage();
  const base = process.argv[2];
  await page.goto(base);
  // Record route-navigation latency separately from full document requests.
  const timings = [],
    documents = [];
  page.on("request", (r) => {
    if (r.resourceType() === "document") documents.push(r.url());
  });
  // Repeat each route several times so the median is less affected by one slow request.
  for (let i = 0; i < 5; i++)
    for (const route of [
      "/products",
      "/transactions",
      "/reports",
      "/settings",
      "/stock",
      "/",
    ]) {
      // Click a real navigation link and wait until the SPA finishes rendering.
      const t = performance.now();
      await page
        .locator('nav a[href="' + route + '"], .nav-link[href="' + route + '"]')
        .first()
        .evaluate((e) => e.click());
      await page.waitForURL(base.replace(/\/$/, "") + route);
      await page.locator("main").waitFor();
      await page.waitForFunction(
        () => !document.querySelector("[aria-busy=true]"),
      );
      timings.push(Math.round(performance.now() - t));
    }
  // There are 30 samples; index 15 is the middle sample after sorting.
  console.log(
    "median ms",
    timings.sort((a, b) => a - b)[15],
    "document requests",
    documents.length,
  );
  await browser.close();
// Report failures to the console and return a non-zero process status to CI.
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
