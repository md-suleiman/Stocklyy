const main = document.querySelector("main"),
  notice = document.querySelector("#notice");
const pages = {
  "/": "Dashboard",
  "/products": "Products",
  "/stock": "Stock management",
  "/transactions": "Transactions",
  "/reports": "Reports",
  "/settings": "Settings",
};
const escape = (value) =>
  String(value ?? "").replace(
    /[<>&"']/g,
    (c) =>
      ({ "<": "&lt;", ">": "&gt;", "&": "&amp;", '"': "&quot;", "'": "&#39;" })[
        c
      ],
  );
const money = (n) =>
  Number(n).toLocaleString("en-IN", { style: "currency", currency: "INR" });
const number = (n) => Number(n).toLocaleString("en-IN");
const link = (path, label) =>
  `<a class="button" href="${escape(path)}">${escape(label)}</a>`;
const heading = (title, actions = "") =>
  `<div class="top"><h1>${title}</h1><div class="actions">${actions}</div></div>`;
const section = (title, body) => `<section><h2>${title}</h2>${body}</section>`;
const empty = (message) => `<p class="empty">${message}</p>`;
const table = (heads, rows) =>
  rows.length
    ? `<div class="scroll" tabindex="0"><table><thead><tr>${heads.map((h) => `<th>${h}</th>`).join("")}</tr></thead><tbody>${rows.map((row) => `<tr>${row.map((v) => `<td>${v}</td>`).join("")}</tr>`).join("")}</tbody></table></div>`
    : empty("No matching records.");
const field = (label, name, value = "", type = "text", attributes = "") =>
  `<label>${label}<input type="${type}" name="${name}" value="${escape(value)}" ${attributes}></label>`;
const select = (label, name, options, value = "") =>
  `<label>${label}<select name="${name}">${options.map(([key, text]) => `<option value="${escape(key)}" ${String(key) === String(value) ? "selected" : ""}>${escape(text)}</option>`).join("")}</select></label>`;
const pairs = (items) => items.map((v) => [v, v]);
let latest = 0,
  settings,
  noticeTimer;
function announce(message) {
  notice.textContent = message;
  clearTimeout(noticeTimer);
  noticeTimer = setTimeout(() => (notice.textContent = ""), 7000);
}
async function api(path, method = "GET", data) {
  const response = await fetch("/api" + path, {
    method,
    cache: "no-store",
    headers: data ? { "Content-Type": "application/json" } : undefined,
    body: data ? JSON.stringify(data) : undefined,
  });
  const text = await response.text();
  let body;
  try {
    body = text ? JSON.parse(text) : null;
  } catch {
    throw Error("Invalid server response");
  }
  if (!response.ok)
    throw Error(
      body?.detail || body?.message || `Request failed (${response.status})`,
    );
  return body;
}
const metrics = (s) =>
  `<div class="metrics">${[
    ["Active products", number(s.products)],
    ["Units on hand", number(s.units)],
    ["Inventory value", money(s.value)],
    ["Stock alerts", number(s.low + s.depleted)],
  ]
    .map(([k, v]) => `<div><small>${k}</small><strong>${v}</strong></div>`)
    .join("")}</div>`;
const alerts = (rows) =>
  rows.length
    ? rows
        .map(
          (p) =>
            `<div class="row"><div>${escape(p.name)}<small>${p.quantity === 0 ? "Out of stock" : `${number(p.quantity)} left`} · Reorder at ${number(p.reorder_level)}</small></div><a href="/stock?product_id=${p.product_id}">Restock</a></div>`,
        )
        .join("")
    : empty("All active products are above their reorder level.");
const history = (rows) =>
  table(
    [
      "Date · IST",
      "Product",
      "SKU",
      "Movement",
      "Units",
      "Before",
      "After",
      "Reason",
    ],
    rows.map((t) => [
      escape(t.created_at),
      escape(t.name),
      escape(t.sku),
      escape(t.transaction_type.replace("_", " ")),
      number(t.quantity),
      number(t.stock_before),
      number(t.stock_after),
      escape(t.reason),
    ]),
  );
function distribution(s) {
  const parts = [
    ["Healthy", s.products - s.low - s.depleted],
    ["Low stock", s.low],
    ["Out of stock", s.depleted],
  ];
  return (
    '<div class="distribution">' +
    parts
      .map(
        ([label, n], i) =>
          `<div><span>${label} · ${number(n)}</span><meter aria-label="${label}" min="0" max="${s.products || 1}" value="${n}"></meter></div>`,
      )
      .join("") +
    "</div>"
  );
}
async function dashboard() {
  const d = await api("/dashboard"),
    days = Object.entries(d.movement),
    peak = Math.max(1, ...days.flatMap(([, v]) => v));
  const chart = `<div class="legend"><span>Stock in</span><span>Stock out</span></div><div class="chart">${days.map(([date, v]) => `<div class="day"><div class="bars" aria-label="${date}: ${v[0]} in, ${v[1]} out">${v.map((n, i) => `<i title="${date}: ${n} ${i ? "out" : "in"}" class="bar ${i ? "out" : ""}" style="height:${(n / peak) * 100}%"></i>`).join("")}</div><small>${date.slice(8)}</small></div>`).join("")}</div><small>${days[0][0]} – ${days.at(-1)[0]} · IST</small>`;
  return (
    heading("Dashboard", link("/stock", "Record movement")) +
    metrics(d.summary) +
    `<div class="grid">${section("Seven-day movement", chart)}${section("Restock queue", alerts(d.alerts))}</div>` +
    section("Stock distribution", distribution(d.summary)) +
    section("Recent activity", history(d.recent))
  );
}
async function products(q) {
  const [rows, meta] = await Promise.all([api("/products?" + q), config()]);
  const filters =
    field("Search", "search", q.get("search")) +
    select(
      "Category",
      "category",
      [["", "All categories"], ...pairs(meta.categories)],
      q.get("category"),
    ) +
    select(
      "Status",
      "status",
      [
        ["", "All balances"],
        ["in_stock", "In stock"],
        ["low_stock", "Low stock"],
        ["out_of_stock", "Out of stock"],
      ],
      q.get("status"),
    ) +
    select(
      "Sort",
      "sort",
      [
        ["newest", "Newest"],
        ["oldest", "Oldest"],
        ["name", "Name"],
        ["name_desc", "Name Z–A"],
        ["price_low", "Lowest price"],
        ["price_high", "Highest price"],
        ["qty_low", "Lowest balance"],
        ["qty_high", "Highest balance"],
      ],
      q.get("sort"),
    ) +
    select(
      "Visibility",
      "archived",
      [
        ["false", "Active"],
        ["true", "Include archived"],
      ],
      q.get("archived"),
    );
  return (
    heading("Products", link("/products/add", "Add product")) +
    filterForm(filters) +
    table(
      ["Product", "SKU", "Category", "Price", "On hand", "Status", "Actions"],
      rows.map((p) => [
        `<a href="/products/edit/${p.product_id}">${escape(p.name)}</a>`,
        escape(p.sku),
        escape(p.category),
        money(p.price),
        number(p.quantity),
        p.is_active
          ? p.quantity === 0
            ? "Out of stock"
            : p.quantity <= p.reorder_level
              ? "Low stock"
              : "In stock"
          : "Archived",
        `<button class="secondary" data-product="${p.product_id}" data-op="${p.is_active ? "archive" : "restore"}">${p.is_active ? "Archive" : "Restore"}</button>`,
      ]),
    )
  );
}
function filterForm(contents) {
  return `<form class="filters" data-kind="filter">${contents}<button>Apply filters</button></form>`;
}
async function config() {
  return (settings ??= await api("/settings"));
}
async function productForm(id) {
  const [p, meta] = await Promise.all([
    id ? api("/products/" + id) : {},
    config(),
  ]);
  return (
    heading(id ? "Edit product" : "Add product") +
    `<form class="form" data-kind="product" data-id="${id || ""}" data-balance="${p.quantity ?? 0}">${field("Product name", "name", p.name, "text", 'required maxlength="200"')}${field("Product code", "sku", p.sku, "text", 'required maxlength="50"')}${select("Category", "category", pairs(meta.categories), p.category)}${field("Unit price · INR", "price", p.price, "number", 'min="0" step="any" required')}${id ? "" : field("Opening quantity", "quantity", 0, "number", 'min="0" required')}${field("Reorder level", "reorder_level", p.reorder_level ?? 0, "number", 'min="0" required')}<p class="wide" id="productPreview"></p><div class="actions"><button>Save product</button><a href="/products">Cancel</a></div></form>`
  );
}
let balances = new Map();
async function stock(q) {
  const rows = await api("/products?sort=name");
  balances = new Map(rows.map((p) => [String(p.product_id), p.quantity]));
  return (
    heading("Stock management") +
    (rows.length
      ? `<form class="form" data-kind="stock">${select(
          "Product",
          "productId",
          rows.map((p) => [p.product_id, `${p.name} · ${p.sku}`]),
          q.get("product_id"),
        )}${select("Movement", "direction", [
          ["in", "Stock in"],
          ["out", "Stock out"],
        ])}${field("Quantity", "quantity", 1, "number", 'min="1" required')}${field("Reason", "reason")}<p class="wide" id="projection"></p><div class="actions"><button>Record movement</button></div></form>`
      : empty("Add an active product to record a movement.") +
        link("/products/add", "Add product"))
  );
}
async function transactions(q) {
  if (!q.has("sort")) q.set("sort", (await api("/settings")).historyOrder);
  const [rows, items] = await Promise.all([
    api("/transactions?" + q),
    api("/products?archived=true&sort=name"),
  ]);
  return (
    heading("Transactions") +
    filterForm(
      field("Search", "search", q.get("search")) +
        select(
          "Product",
          "product_id",
          [["", "All products"], ...items.map((p) => [p.product_id, p.name])],
          q.get("product_id"),
        ) +
        select(
          "Movement",
          "type",
          [
            ["", "All movements"],
            ...pairs(["OPENING", "STOCK_IN", "STOCK_OUT"]),
          ],
          q.get("type"),
        ) +
        field("From", "date_from", q.get("date_from"), "date") +
        field("Through", "date_to", q.get("date_to"), "date") +
        select(
          "Order",
          "sort",
          [
            ["DESC", "Newest"],
            ["ASC", "Oldest"],
          ],
          q.get("sort"),
        ),
    ) +
    history(rows)
  );
}
async function reports() {
  const d = await api("/reports");
  return (
    heading(
      "Reports",
      link("/api/reports/export/products", "Products CSV") +
        link("/api/reports/export/transactions", "Ledger CSV"),
    ) +
    metrics(d.summary) +
    section(
      "Inventory by category",
      table(
        ["Category", "Products", "Units", "Value"],
        d.categories.map((c) => [
          escape(c.category),
          number(c.products),
          number(c.units),
          money(c.value),
        ]),
      ),
    ) +
    section("Stock alerts", alerts(d.alerts))
  );
}
async function preferences() {
  const meta = await api("/settings");
  return (
    heading("Settings") +
    section(
      "Workspace",
      table(
        ["Setting", "Value"],
        [
          ["Database", escape(meta.storage)],
          ["Release", meta.version],
          ["Currency", meta.currency],
          ["Time zone", meta.timezone],
          ["Categories", meta.categories.map(escape).join(", ")],
        ],
      ),
    ) +
    section(
      "Transaction history",
      `<form class="filters" data-kind="settings">${select(
        "Default order",
        "historyOrder",
        [
          ["DESC", "Newest first"],
          ["ASC", "Oldest first"],
        ],
        meta.historyOrder,
      )}<button>Save preference</button></form>`,
    )
  );
}
function projection() {
  const editor = document.querySelector("[data-kind=product]");
  if (editor) {
    const data = new FormData(editor),
      units = Number(data.get("quantity") ?? editor.dataset.balance);
    document.querySelector("#productPreview").textContent = [
      data.get("name") || "Product",
      data.get("sku"),
      money(data.get("price")),
      units + " on hand",
      units === 0
        ? "Out of stock"
        : units <= Number(data.get("reorder_level"))
          ? "Low stock"
          : "In stock",
    ]
      .filter(Boolean)
      .join(" · ");
  }
  const f = document.querySelector("[data-kind=stock]");
  if (!f) return;
  const before = balances.get(f.productId.value);
  document.querySelector("#projection").textContent =
    `On hand: ${before} · Projected: ${before + (f.direction.value === "in" ? 1 : -1) * Number(f.quantity.value)}`;
}
function drawer(open) {
  document.body.classList.toggle("open", open);
  document.querySelector("#menu").setAttribute("aria-expanded", String(open));
  document.querySelector("#scrim").hidden = !open;
}
async function render() {
  const token = ++latest,
    path = location.pathname,
    q = new URLSearchParams(location.search);
  drawer(false);
  main.setAttribute("aria-busy", "true");
  main.textContent = "Loading…";
  document.title = (pages[path] || "Product") + " · Stockly";
  document.querySelectorAll("nav a").forEach((a) => {
    if (
      a.pathname === path ||
      (a.pathname === "/products" && path.startsWith("/products/"))
    )
      a.setAttribute("aria-current", "page");
    else a.removeAttribute("aria-current");
  });
  try {
    const views = {
      "/": dashboard,
      "/products": products,
      "/stock": stock,
      "/transactions": transactions,
      "/reports": reports,
      "/settings": preferences,
    };
    const html = views[path]
      ? await views[path](q)
      : await productForm(path.match(/^\/products\/edit\/(\d+)$/)?.[1]);
    if (token === latest) {
      main.innerHTML = html;
      projection();
    }
  } catch (e) {
    if (token === latest) {
      main.textContent = e.message;
      const retry = document.createElement("button");
      retry.textContent = "Retry";
      retry.onclick = render;
      main.append(" ", retry);
    }
  } finally {
    if (token === latest) main.removeAttribute("aria-busy");
  }
}
function go(url) {
  window.history.pushState(null, "", url);
  render();
  window.scrollTo(0, 0);
  main.focus();
}
document.addEventListener("click", async (e) => {
  const a = e.target.closest("a");
  if (
    a &&
    a.origin === location.origin &&
    !a.pathname.startsWith("/api/") &&
    !e.ctrlKey &&
    !e.metaKey &&
    !e.shiftKey &&
    !e.altKey &&
    e.button === 0
  ) {
    e.preventDefault();
    go(a.href);
    return;
  }
  const action = e.target.closest("[data-op]");
  if (action) {
    const archive = action.dataset.op === "archive";
    if (
      archive &&
      !confirm("Archive this product? Its history will remain available.")
    )
      return;
    action.disabled = true;
    try {
      await api(
        "/products/" + action.dataset.product + (archive ? "" : "/restore"),
        archive ? "DELETE" : "POST",
      );
      await render();
      announce(archive ? "Product archived" : "Product restored");
    } catch (err) {
      announce(err.message);
      action.disabled = false;
    }
  }
});
document.addEventListener("submit", async (e) => {
  const f = e.target;
  e.preventDefault();
  const d = Object.fromEntries(new FormData(f));
  if (f.dataset.kind === "filter") {
    go(
      location.pathname +
        "?" +
        new URLSearchParams(Object.entries(d).filter(([, v]) => v !== "")),
    );
    return;
  }
  const submit = f.querySelector("button");
  submit.disabled = true;
  try {
    if (f.dataset.kind === "settings") {
      await api("/settings", "PUT", d);
      settings = null;
      await render();
      announce("Preference saved");
    } else if (f.dataset.kind === "product") {
      const id = f.dataset.id;
      await api("/products" + (id ? "/" + id : ""), id ? "PUT" : "POST", {
        ...d,
        quantity: Number(d.quantity || 0),
        price: Number(d.price),
        reorder_level: Number(d.reorder_level),
      });
      go("/products");
      announce("Product saved");
    } else {
      const result = await api("/stock/" + d.direction, "POST", {
        productId: Number(d.productId),
        quantity: Number(d.quantity),
        reason: d.reason,
      });
      await render();
      announce(`Movement recorded · ${result.quantity} on hand`);
    }
  } catch (err) {
    announce(err.message);
  } finally {
    submit.disabled = false;
  }
});
document.addEventListener("input", projection);
document.querySelector("#menu").onclick = () => drawer(true);
document.querySelector("#scrim").onclick = () => drawer(false);
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape") drawer(false);
});
window.addEventListener("popstate", render);
window.addEventListener("pageshow", (e) => {
  if (e.persisted) render();
});
render();

// Re-read the dashboard at India-local midnight, including when a sleeping tab resumes.
const dayFormatter = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Asia/Kolkata",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});
let lastDashboardDay = dayFormatter.format(new Date());
function checkDay() {
  const day = dayFormatter.format(new Date());
  if (location.pathname === "/" && day !== lastDashboardDay && !document.hidden)
    render();
  if (!document.hidden) lastDashboardDay = day;
}
setInterval(checkDay, 15000);
document.addEventListener("visibilitychange", checkDay);
