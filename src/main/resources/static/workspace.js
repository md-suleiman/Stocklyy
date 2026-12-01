import { dashboardView } from "./views/dashboard.js";
import { productsView } from "./views/products.js";
import { product_formView } from "./views/product_form.js";
import { reportsView } from "./views/reports.js";
import { settingsView } from "./views/settings.js";
import { stock_managementView } from "./views/stock_management.js";
import { transactionsView } from "./views/transactions.js";
import { initializeControls } from "./page-controls.js";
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
const config = async () => (settings ??= await api("/settings"));
const ledger = (rows) =>
  rows.map((t) => ({ ...t, product_name: t.name, product_sku: t.sku }));
async function dashboard() {
  const d = await api("/dashboard"),
    s = d.summary;
  const peak = Math.max(0, ...Object.values(d.movement).flat());
  const days = Object.entries(d.movement).map(
    ([iso, [stock_in, stock_out]]) => {
      const date = new Date(iso + "T12:00:00Z");
      return {
        stock_in,
        stock_out,
        day_name: date.toLocaleDateString("en-GB", {
          weekday: "short",
          timeZone: "UTC",
        }),
        label: date.toLocaleDateString("en-GB", {
          day: "2-digit",
          month: "short",
          timeZone: "UTC",
        }),
        stock_in_percentage: peak ? (100 * stock_in) / peak : 0,
        stock_out_percentage: peak ? (100 * stock_out) / peak : 0,
      };
    },
  );
  return dashboardView({
    stats: {
      total_products: s.products,
      total_stock: s.units,
      total_value: s.value,
      low_stock_count: s.low,
    },
    health_stats: {
      total_active: s.products,
      healthy_count: s.products - s.low - s.depleted,
      low_stock_count: s.low,
      out_of_stock_count: s.depleted,
    },
    movement_stats: { has_movement: peak > 0, days },
    low_stock_products: d.alerts,
    recent_transactions: ledger(d.recent),
  });
}
async function products(q) {
  const [rows, meta] = await Promise.all([api("/products?" + q), config()]);
  return productsView({
    products: rows,
    categories: meta.categories,
    search_query: q.get("search"),
    category_filter: q.get("category"),
    status_filter: q.get("status"),
    sort_by: q.get("sort") || "newest",
    include_archived: ["true", "1"].includes(q.get("archived")),
  });
}
async function productForm(id) {
  const [product, meta] = await Promise.all([
    id ? api("/products/" + id) : {},
    config(),
  ]);
  return product_formView({
    product,
    categories: meta.categories,
    mode: id ? "edit" : "add",
    product_id: id || "",
    errors: [],
  });
}
async function stock(q) {
  return stock_managementView({
    products: await api("/products?sort=name"),
    mode: q.get("mode") === "out" ? "out" : "in",
    selected_product_id: q.get("product_id"),
  });
}
async function transactions(q) {
  if (!q.has("sort"))
    q.set(
      "sort",
      (await api("/settings")).historyOrder === "ASC" ? "oldest" : "newest",
    );
  const [rows, items] = await Promise.all([
    api("/transactions?" + q),
    api("/products?archived=true&sort=name"),
  ]);
  return transactionsView({
    filters: Object.fromEntries(q),
    transactions: ledger(rows),
    products: items,
  });
}
async function reports() {
  const d = await api("/reports"),
    s = d.summary;
  return reportsView({
    summary: {
      total_active_products: s.products,
      total_units: s.units,
      total_value: s.value,
      low_stock_count: s.low,
      out_of_stock_count: s.depleted,
    },
    category_breakdown: d.categories.map((c) => ({
      category: c.category,
      product_count: c.products,
      total_quantity: c.units,
      total_value: c.value,
    })),
    low_stock: d.alerts.filter((p) => p.quantity > 0),
    out_of_stock: d.alerts.filter((p) => p.quantity === 0),
  });
}
async function preferences() {
  const meta = await api("/settings");
  return (
    settingsView({
      app_info: {
        ...meta,
        name: "Stockly",
        database_label: meta.storage,
        description: "Inventory and stock movement management.",
      },
    }) +
    `<section class="settings-group-card"><div class="card-header"><h2 class="card-title">Transaction history</h2></div><form data-kind="settings" class="card-body filter-row"><label>Default order<select class="form-control" name="historyOrder"><option value="DESC">Newest first</option><option value="ASC" ${meta.historyOrder === "ASC" ? "selected" : ""}>Oldest first</option></select></label><button class="btn btn-primary">Save preference</button></form></section>`
  );
}
function drawer(open) {
  document.querySelector("#rail").classList.toggle("open", open);
  document.querySelector("#scrim").classList.toggle("active", open);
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
  document.querySelectorAll(".nav-link").forEach((a) => {
    if (
      a.pathname === path ||
      (a.pathname === "/products" && path.startsWith("/products/"))
    )
      a.setAttribute("aria-current", "page");
    else a.removeAttribute("aria-current");
    a.parentElement.classList.toggle("active", a.hasAttribute("aria-current"));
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
      initializeControls();
      const group =
        path.startsWith("/products") || path === "/stock"
          ? "Inventory"
          : path === "/transactions"
            ? "Activity"
            : "";
      const title =
        pages[path] || (path.endsWith("/add") ? "Add Product" : "Edit Product");
      document.querySelector("#crumbs").innerHTML = [
        '<a href="/">Stockly</a>',
        group,
        path.startsWith("/products/") ? '<a href="/products">Products</a>' : "",
        title,
      ]
        .filter(Boolean)
        .join(' <span class="breadcrumb-separator">/</span> ');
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
      const result = await api(f.getAttribute("action"), "POST", {
        productId: Number(d.product_id),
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

document.querySelector("#menu").onclick = () =>
  drawer(!document.querySelector("#rail").classList.contains("open"));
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
