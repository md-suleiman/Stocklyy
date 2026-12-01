const { chromium } = require("playwright-core");
const assert = require("node:assert/strict");
const origin = process.env.STOCKLY_PREVIEW_ORIGIN || "http://127.0.0.1:5091";
if (origin !== "http://127.0.0.1:5091" && !/^https:\/\/stockly-java-preview[a-z0-9-]*\.onrender\.com$/.test(origin)) throw Error("Select a disposable Stockly preview.");
(async () => {
  const browser = await chromium.launch({
    channel: process.env.BROWSER_CHANNEL || "msedge",
  });
  try {
    let context = await browser.newContext(),
      page = await context.newPage();
    const errors = [];
    let expectedConflict = false;
    function observe() {
      page.on("pageerror", (e) => errors.push(e.message));
      page.on("console", (m) => {
        if (
          m.type() === "error" &&
          !(expectedConflict && m.text().includes("409"))
        )
          errors.push(m.text());
      });
      page.on("response", (r) => {
        if (r.status() >= 400 && !(expectedConflict && r.status() === 409))
          errors.push(`${r.status()} ${r.url()}`);
      });
      page.on("dialog", (d) => d.accept());
    }
    observe();
    const visit = async (path) => {
      await page.goto(origin + path);
      await page.waitForSelector("main h1");
    };
    const saved = async (label, msg) => {
      await page.getByRole("button", { name: label, exact: true }).click();
      await page.getByRole("status").filter({ hasText: msg }).waitFor();
    };
    const sku = "QA-" + Date.now(),
      title = "Test " + sku;
    await visit("/products/add");
    await page.getByLabel("Product name").fill(title);
    await page.getByLabel("Product code").fill(sku);
    await page.getByLabel("Unit price").fill("10.50");
    await page.getByLabel("Opening quantity").fill("2");
    await page.getByLabel("Reorder level").fill("3");
    await saved("Save product", "Product saved");
    const product = page.getByRole("link", { name: title, exact: true });
    await product.click();
    await page.getByLabel("Unit price").fill("11");
    await saved("Save product", "Product saved");
    await page.getByLabel("Search", { exact: true }).fill(sku);
    await page.getByRole("button", { name: "Apply filters" }).click();
    await product.waitFor();
    await saved("Archive", "Product archived");
    await page.getByLabel("Visibility").selectOption("true");
    await page.getByRole("button", { name: "Apply filters" }).click();
    await saved("Restore", "Product restored");
    await visit("/stock");
    await page
      .locator("select[name=productId]")
      .selectOption({ label: title + " · " + sku });
    await page.getByLabel("Quantity").fill("4");
    await saved("Record movement", "6 on hand");
    await page
      .locator("select[name=productId]")
      .selectOption({ label: title + " · " + sku });
    await page.locator("select[name=direction]").selectOption("out");
    await page.getByLabel("Quantity").fill("7");
    expectedConflict = true;
    await saved("Record movement", "quantity outside range");
    expectedConflict = false;
    await page.getByLabel("Quantity").fill("6");
    await saved("Record movement", "0 on hand");
    await visit("/");
    await page
      .locator(".row")
      .filter({ hasText: title })
      .filter({ hasText: "Out of stock" })
      .waitFor();
    await visit("/transactions");
    await page.getByLabel("Search", { exact: true }).fill(sku);
    await page.getByRole("button", { name: "Apply filters" }).click();
    await page.waitForFunction(
      () => document.querySelectorAll("tbody tr").length === 3,
    );
    await visit("/reports");
    for (const label of ["Products CSV", "Ledger CSV"]) {
      const [download] = await Promise.all([
        page.waitForEvent("download"),
        page.getByRole("link", { name: label }).click(),
      ]);
      assert.ok(download.suggestedFilename().endsWith(".csv"));
    }
    await visit("/settings");
    await page.getByLabel("Default order").selectOption("ASC");
    await saved("Save preference", "Preference saved");
    await context.close();
    context = await browser.newContext();
    page = await context.newPage();
    observe();
    await visit("/settings");
    assert.equal(await page.getByLabel("Default order").inputValue(), "ASC");
    await visit("/products");
    await productAfterReopen();
    async function productAfterReopen() {
      await page.getByRole("link", { name: title, exact: true }).waitFor();
    }
    for (const width of [360, 390, 412, 768, 1440]) {
      await page.setViewportSize({ width, height: 900 });
      for (const path of [
        "/",
        "/products",
        "/products/add",
        "/stock",
        "/transactions",
        "/reports",
        "/settings",
      ]) {
        await visit(path);
        assert.ok(
          await page.evaluate(
            () => document.documentElement.scrollWidth <= innerWidth,
          ),
          `${path} overflows at ${width}`,
        );
        if (width < 801) {
          await page.getByRole("button", { name: "Menu", exact: true }).click();
          await page.locator('nav a[href="/products"]').click();
          await page
            .getByRole("heading", { name: "Products", exact: true })
            .waitFor();
          assert.equal(
            await page.locator("#menu").getAttribute("aria-expanded"),
            "false",
          );
        }
      }
    }
    assert.deepEqual(errors, []);
    console.log(
      "Product, ledger, alerts, exports, settings, new browser context and 35 responsive page checks passed.",
    );
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
