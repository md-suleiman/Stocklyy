const { chromium } = require("playwright-core");
const assert = require("node:assert/strict");
const fs = require("node:fs/promises");
const os = require("node:os");
const path = require("node:path");
const { spawn } = require("node:child_process");
const { once } = require("node:events");

(async () => {
  // Refuse to run write-oriented browser tests against a shared preview database.
  if (process.env.STOCKLY_PREVIEW_ORIGIN)
    throw Error("Browser writes require a fresh local database. Unset STOCKLY_PREVIEW_ORIGIN.");
  // Start the already-built application with a fresh temporary SQLite database.
  const jar = path.resolve(__dirname, "../target/stockly-3.0.0-SNAPSHOT.jar");
  await fs.access(jar);
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), "stockly-browser-"));
  const java = process.env.JAVA_HOME ? path.join(process.env.JAVA_HOME, "bin/java") : "java";
  // Bind only to localhost and ask the operating system to choose an available port.
  const server = spawn(java, ["-jar", jar, "--server.address=127.0.0.1", "--server.port=0",
    "--spring.datasource.url=jdbc:sqlite:" + path.join(dir, "test.db"),
    "--spring.sql.init.mode=always", "--spring.sql.init.schema-locations=classpath:db/V1__sqlite.sql"],
    { cwd: dir, windowsHide: true });
  const closed = once(server, "close");
  try {
    // Read the startup log to discover the random port, with a bounded wait.
    const port = await new Promise((resolve, reject) => {
      let output = "";
      const timer = setTimeout(() => reject(Error("Test server startup timed out")), 60000);
      server.stdout.on("data", chunk => {
        output = (output + chunk).slice(-8192);
        const match = /Tomcat started on port (\d+)/.exec(output);
        if (match) { clearTimeout(timer); resolve(match[1]); }
      });
      server.stderr.pipe(process.stderr);
      closed.then(() => { clearTimeout(timer); reject(Error("Test server stopped: " + output)); }, reject);
    });
    await testWorkspace("http://127.0.0.1:" + port);
  } finally {
    // Always stop the child server and remove the temporary database directory.
    server.kill();
    try { await closed; } finally { await fs.rm(dir, { recursive: true, force: true }); }
  }
})().catch(e => { console.error(e); process.exitCode = 1; });

async function testWorkspace(origin) {
  // Use a real browser to verify frontend behavior against the local Spring server.
  const browser = await chromium.launch({
    channel: process.env.BROWSER_CHANNEL || "msedge",
  });
  try {
    let context = await browser.newContext(),
      page = await context.newPage();
    // Collect unexpected client, console and HTTP failures for one final assertion.
    const errors = [];
    let expectedConflict = false;
    // Reattach error listeners after each browser context is created.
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
    // Navigate and wait until the route-specific page heading is present.
    const visit = async (path) => {
      await page.goto(origin + path);
      await page.waitForSelector("main h1");
    };
    // Click a submit button and wait for its success/error status notification.
    const saved = async (label, msg) => {
      await page.getByRole("button", { name: label, exact: true }).click();
      await page.getByRole("status").filter({ hasText: msg }).waitFor();
    };
    const sku = "QA-" + Date.now(),
      title = "Test " + sku;
    // Exercise create, edit, archive and restore for one uniquely named test product.
    await visit("/products/add");
    await page.locator("#name").fill(title);
    await page.locator("#sku").fill(sku);
    await page.locator("#price").fill("10.50");
    await page.locator("#quantity").fill("2");
    await page.locator("#reorder_level").fill("3");
    await saved("Save Product", "Product saved");
    const row = page.locator("tbody tr").filter({ hasText: sku });
    await row.getByTitle("Edit Product").click();
    await page.locator("#price").fill("11");
    await saved("Update Product", "Product saved");
    await page.locator("#search-input").fill(sku);
    await page.getByRole("button", { name: "Filter", exact: true }).click();
    await row.locator("[data-op=archive]").click();
    await page
      .getByRole("status")
      .filter({ hasText: "Product archived" })
      .waitFor();
    await page.locator("#show-archived").check();
    await saved("Restore", "Product restored");
    // Verify live projected balance, successful receipt and rejected over-issue.
    await visit("/stock");
    const id = await page
      .locator("#stock-in-select option")
      .evaluateAll(
        (opts, sku) => opts.find((o) => o.dataset.sku === sku).value,
        sku,
      );
    await page.locator("#stock-in-select").selectOption(id);
    await page.locator("#stock-in-qty").fill("4");
    assert.equal(
      await page.locator("#inspector-projected-stock").textContent(),
      "6 units",
    );
    await saved("Confirm Stock In", "6 on hand");
    await page.locator("#tab-stock-out").click();
    await page.locator("#stock-out-select").selectOption(id);
    await page.locator("#stock-out-qty").fill("7");
    expectedConflict = true;
    await saved("Confirm Stock Out", "quantity outside range");
    expectedConflict = false;
    await page.locator("#stock-out-qty").fill("6");
    await saved("Confirm Stock Out", "0 on hand");
    // Check dashboard rendering, filters, transaction history and downloadable exports.
    await visit("/");
    await page.locator(".donut-legend-val").first().waitFor();
    await visit("/products?search=" + sku);
    await row.filter({ hasText: /out of stock/i }).waitFor();
    await visit("/transactions");
    if (await page.locator("#date_from").isVisible()) {
      await page.locator("#toggle-advanced-filters").click();
    }
    await page.locator("#toggle-advanced-filters").click();
    await page.locator("#date_from").waitFor();
    await page.locator("#search-input").fill(sku);
    await page.getByRole("button", { name: "Apply", exact: true }).click();
    await page.waitForFunction(
      () => document.querySelectorAll("tbody tr").length === 3,
    );
    await visit("/reports");
    for (const label of ["Export Products CSV", "Export Transactions CSV"]) {
      const [download] = await Promise.all([
        page.waitForEvent("download"),
        page.getByRole("link", { name: label }).click(),
      ]);
      assert.ok(download.suggestedFilename().endsWith(".csv"));
    }
    await visit("/settings");
    await page.getByLabel("Default order").selectOption("ASC");
    await saved("Save preference", "Preference saved");
    // A new context simulates a fresh browser session and checks preference persistence.
    await context.close();
    context = await browser.newContext();
    page = await context.newPage();
    observe();
    await visit("/settings");
    assert.equal(await page.getByLabel("Default order").inputValue(), "ASC");
    await visit("/products");
    await productAfterReopen();
    async function productAfterReopen() {
      await page.locator("tbody tr").filter({ hasText: sku }).waitFor();
    }
    // Probe narrow phones, tablet widths and desktop for horizontal overflow and usability.
    for (const width of [360, 390, 412, 768, 1440]) {
      await page.setViewportSize({ width, height: 900 });
      for (const path of [
        "/",
        "/products",
        "/products/add",
        "/products/edit/1",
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
          const menu = await page.locator("#menu").boundingBox();
          assert.ok(menu.width >= 44 && menu.height >= 44, `${path} menu target is too small at ${width}`);
          if (path === "/" && width >= 381) {
            const columns = await page.locator(".kpi-grid").evaluate(
              (grid) => getComputedStyle(grid).gridTemplateColumns.split(" ").length,
            );
            assert.equal(columns, 2, `Dashboard KPI cards should use two columns at ${width}`);
          }
          if (path === "/" && width === 390) {
            const actionRows = await page.locator(".page-actions .btn").evaluateAll(
              (buttons) => new Set(buttons.map((button) => Math.round(button.getBoundingClientRect().top))).size,
            );
            assert.equal(actionRows, 2, "Dashboard actions should use two balanced rows at 390px");
          }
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
    // A successful run must have no unexpected browser or network errors.
    assert.deepEqual(errors, []);
    console.log(
      "Product, ledger, alerts, exports, settings, new browser context and 40 responsive screen checks passed.",
    );
  } finally {
    // Close the browser even when an assertion fails.
    await browser.close();
  }
}
