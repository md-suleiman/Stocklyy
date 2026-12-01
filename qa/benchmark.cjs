const { chromium } = require("playwright-core");
(async () => {
  const browser = await chromium.launch({ channel: "msedge" });
  const page = await browser.newPage();
  const base = process.argv[2];
  await page.goto(base);
  const timings = [],
    documents = [];
  page.on("request", (r) => {
    if (r.resourceType() === "document") documents.push(r.url());
  });
  for (let i = 0; i < 5; i++)
    for (const route of [
      "/products",
      "/transactions",
      "/reports",
      "/settings",
      "/stock",
      "/",
    ]) {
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
  console.log(
    "median ms",
    timings.sort((a, b) => a - b)[15],
    "document requests",
    documents.length,
  );
  await browser.close();
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
