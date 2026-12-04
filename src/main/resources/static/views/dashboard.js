import { escape, money, dateLabel } from "./format.js";
// Build the dashboard HTML from summary, stock-health, movement and ledger data.
export function dashboardView({
  health_stats,
  low_stock_products,
  movement_stats,
  recent_transactions,
  stats,
}) {
  // Append strings as each dashboard section is assembled.
  let html = "";
  html += `

<div class="page-header">
    <div class="page-title-group">
        <h1 class="page-title">Resource Management</h1>
        <p class="page-subtitle">Your inventory at a glance.</p>
    </div>
    <div class="page-actions">
        <a href="/products/add" class="btn btn-primary">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                <line x1="12" y1="5" x2="12" y2="19"></line>
                <line x1="5" y1="12" x2="19" y2="12"></line>
            </svg>
            <span>Add Product</span>
        </a>
        <a href="/stock?mode=in" class="btn btn-secondary">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                <line x1="12" y1="5" x2="12" y2="19"></line>
                <polyline points="19 12 12 19 5 12"></polyline>
            </svg>
            <span>Stock In</span>
        </a>
        <a href="/stock?mode=out" class="btn btn-secondary">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                <line x1="12" y1="19" x2="12" y2="5"></line>
                <polyline points="5 12 12 5 19 12"></polyline>
            </svg>
            <span>Stock Out</span>
        </a>
    </div>
</div>


<div class="kpi-grid">

    <div class="kpi-card">
        <div class="kpi-top-row">
            <span class="kpi-label">Total Products</span>
            <div class="kpi-icon-container kpi-icon-blue">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round">
                    <path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z"></path>
                    <polyline points="3.27 6.96 12 12.01 20.73 6.96"></polyline>
                    <line x1="12" y1="22.08" x2="12" y2="12"></line>
                </svg>
            </div>
        </div>
        <div class="kpi-value">${escape(stats.total_products)}</div>
        <div class="kpi-meta">Active catalog SKUs</div>
    </div>


    <div class="kpi-card">
        <div class="kpi-top-row">
            <span class="kpi-label">Total Stock Units</span>
            <div class="kpi-icon-container kpi-icon-green">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round">
                    <line x1="18" y1="20" x2="18" y2="10"></line>
                    <line x1="12" y1="20" x2="12" y2="4"></line>
                    <line x1="6" y1="20" x2="6" y2="14"></line>
                </svg>
            </div>
        </div>
        <div class="kpi-value">${escape(stats.total_stock)}</div>
        <div class="kpi-meta">On-hand cumulative units</div>
    </div>


    <div class="kpi-card">
        <div class="kpi-top-row">
            <span class="kpi-label">Low Stock Products</span>
            <div class="kpi-icon-container kpi-icon-orange">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round">
                    <path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"></path>
                    <line x1="12" y1="9" x2="12" y2="13"></line>
                    <line x1="12" y1="17" x2="12.01" y2="17"></line>
                </svg>
            </div>
        </div>
        <div class="kpi-value">${escape(stats.low_stock_count)}</div>
        <div class="kpi-meta">Positive units at or below reorder level</div>
    </div>


    <div class="kpi-card">
        <div class="kpi-top-row">
            <span class="kpi-label">Total Inventory Value</span>
            <div class="kpi-icon-container kpi-icon-purple">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round">
                    <rect x="2" y="4" width="20" height="16" rx="2"></rect>
                    <line x1="12" y1="8" x2="12" y2="16"></line>
                    <line x1="8" y1="12" x2="16" y2="12"></line>
                </svg>
            </div>
        </div>
        <div class="kpi-value">${escape(money(stats.total_value))}</div>
        <div class="kpi-meta">Unit price &times; active stock</div>
    </div>
</div>


<div class="grid grid-2" style="margin-bottom: 24px;">

    <div class="card" style="margin-bottom: 0;">
        <div class="card-header">
            <div class="card-title-group">
                <h2 class="card-title">Stock Movement Dynamics</h2>
            </div>
            <div class="movement-chart-legend">
                <div class="legend-item">
                    <span class="legend-color-dot legend-dot-in"></span>
                    <span>Stock In</span>
                </div>
                <div class="legend-item">
                    <span class="legend-color-dot legend-dot-out"></span>
                    <span>Stock Out</span>
                </div>
            </div>
        </div>
        <div class="card-body">
            `;
  // Draw the seven-day chart only when at least one movement exists.
  if (movement_stats.has_movement) {
    html += `
                <div class="movement-chart-container">
                    <div class="movement-bars-grid">
                        `;
    // One column represents each date; individual bars show receipts and issues.
    for (const d of movement_stats.days) {
      html += `
                            <div class="movement-day-col" title="${escape(d.label)}: +${escape(d.stock_in)} in, -${escape(d.stock_out)} out">
                                <div class="bars-pair">
                                    `;
      // Omit zero-height bars so empty days have no misleading visual mark.
      if (d.stock_in_percentage > 0) {
        html += `<div class="bar-in" style="height: ${escape(d.stock_in_percentage)}%;" title="Stock In: ${escape(d.stock_in)}"></div>`;
      }
      if (d.stock_out_percentage > 0) {
        html += `<div class="bar-out" style="height: ${escape(d.stock_out_percentage)}%;" title="Stock Out: ${escape(d.stock_out)}"></div>`;
      }
      html += `
                                </div>
                                <span class="day-label">${escape(d.day_name)}<br><small style="color: var(--text-muted); font-size: 0.65rem;">${escape(d.label.split(" ")[0])}</small></span>
                            </div>
                        `;
    }
    html += `
                    </div>
                    <div style="display: flex; justify-content: space-between; font-size: 0.75rem; color: var(--text-muted);">
                        <span>Last 7 Days Rolling Activity</span>
                        <span>Actual Database Transactions</span>
                    </div>
                </div>
            `;
  } else {
    html += `
                <div class="empty-state">
                    <p class="empty-state-desc">No movement transactions recorded in the last 7 days.</p>
                </div>
            `;
  }
  html += `
        </div>
    </div>


    <div class="card" style="margin-bottom: 0;">
        <div class="card-header">
            <div class="card-title-group">
                <h2 class="card-title">Stock Health Distribution</h2>
            </div>
            <span class="card-subtitle">Catalog Status</span>
        </div>
        <div class="card-body">
            `;
  // Turn health counts into circumference segments for the inventory donut chart.
  const total = health_stats.total_active;
  if (total > 0) {
    // Circumference of the chart circle; segment lengths are proportional to counts.
    const circ = 282.74;
    const h_pct = health_stats.healthy_count / total;
    const l_pct = health_stats.low_stock_count / total;
    const o_pct = health_stats.out_of_stock_count / total;
    const h_len = h_pct * circ;
    const l_len = l_pct * circ;
    const o_len = o_pct * circ;
    html += `

                <div class="donut-chart-wrapper">
                    <div class="donut-svg-container">
                        <svg viewBox="0 0 120 120">

                            <circle cx="60" cy="60" r="45" fill="none" stroke="var(--border-color-subtle)" stroke-width="14"></circle>


                            `;
    if (h_len > 0) {
      html += `
                                <circle cx="60" cy="60" r="45" fill="none" stroke="var(--success)" stroke-width="14"
                                        stroke-dasharray="${escape(h_len)} ${escape(circ - h_len)}"
                                        stroke-dashoffset="0"></circle>
                            `;
    }
    if (l_len > 0) {
      html += `
                                <circle cx="60" cy="60" r="45" fill="none" stroke="var(--warning)" stroke-width="14"
                                        stroke-dasharray="${escape(l_len)} ${escape(circ - l_len)}"
                                        stroke-dashoffset="-${escape(h_len)}"></circle>
                            `;
    }
    if (o_len > 0) {
      html += `
                                <circle cx="60" cy="60" r="45" fill="none" stroke="var(--danger)" stroke-width="14"
                                        stroke-dasharray="${escape(o_len)} ${escape(circ - o_len)}"
                                        stroke-dashoffset="-${escape(h_len + l_len)}"></circle>
                            `;
    }
    html += `
                        </svg>
                        <div class="donut-center-info">
                            <span class="donut-center-val">${escape(total)}</span>
                            <span class="donut-center-label">SKUs</span>
                        </div>
                    </div>

                    <div class="donut-legend-list">
                        <div class="donut-legend-item">
                            <div class="donut-legend-left">
                                <span class="legend-color-dot" style="background-color: var(--success);"></span>
                                <span>Healthy Stock</span>
                            </div>
                            <span class="donut-legend-val">${escape(health_stats.healthy_count)} (${escape(Math.trunc(Math.round(h_pct * 100)))}%)</span>
                        </div>
                        <div class="donut-legend-item">
                            <div class="donut-legend-left">
                                <span class="legend-color-dot" style="background-color: var(--warning);"></span>
                                <span>Low Stock</span>
                            </div>
                            <span class="donut-legend-val">${escape(health_stats.low_stock_count)} (${escape(Math.trunc(Math.round(l_pct * 100)))}%)</span>
                        </div>
                        <div class="donut-legend-item">
                            <div class="donut-legend-left">
                                <span class="legend-color-dot" style="background-color: var(--danger);"></span>
                                <span>Out of Stock</span>
                            </div>
                            <span class="donut-legend-val">${escape(health_stats.out_of_stock_count)} (${escape(Math.trunc(Math.round(o_pct * 100)))}%)</span>
                        </div>
                    </div>
                </div>
            `;
  } else {
    html += `
                <div class="empty-state">
                    <p class="empty-state-desc">No inventory</p>
                </div>
            `;
  }
  html += `
        </div>
    </div>
</div>


<div class="grid grid-2">

    <div class="card">
        <div class="card-header">
            <div class="card-title-group">
                <h2 class="card-title">Stock Alerts</h2>
            </div>
            <a href="/products?status=low_stock" class="btn btn-ghost btn-sm">
                <span>View All (${escape(low_stock_products.length)})</span>
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                    <polyline points="9 18 15 12 9 6"></polyline>
                </svg>
            </a>
        </div>
        <div class="card-body">
            `;
  // Limit dashboard alerts to five rows while linking to the complete filtered catalog.
  if (low_stock_products.length) {
    html += `
                <div class="alert-list">
                    `;
    for (const p of low_stock_products.slice(0, 5)) {
      html += `
                        <div class="alert-item">
                            <div class="alert-item-info">
                                <span class="alert-item-title">${escape(p.name)}</span>
                                <span class="alert-item-sku">${escape(p.sku)} &bull; ${escape(p.category)}</span>
                            </div>
                            <div class="alert-item-meta">
                                <span class="alert-item-qty">${escape(p.quantity)} / ${escape(p.reorder_level)}</span>
                                <span class="badge `;
      // Distinguish depleted products from products that are low but still available.
      if (p.quantity === 0) {
        html += `badge-danger`;
      } else {
        html += `badge-warning`;
      }
      html += `">
                                    <span class="badge-dot"></span>
                                    <span>`;
      if (p.quantity === 0) {
        html += `Out of Stock`;
      } else {
        html += `Low Stock`;
      }
      html += `</span>
                                </span>
                                <a href="/stock?mode=in&amp;product_id=${escape(p.product_id)}" class="btn btn-secondary btn-sm" title="Restock ${escape(p.name)}" style="padding: 3px 8px;">
                                    <span>Restock</span>
                                </a>
                            </div>
                        </div>
                    `;
    }
    html += `
                </div>
            `;
  } else {
    html += `
                <div class="empty-state">
                    <div class="empty-state-icon" style="color: var(--success); background-color: var(--success-bg);">
                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                            <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"></path>
                            <polyline points="22 4 12 14.01 9 11.01"></polyline>
                        </svg>
                    </div>
                    <div class="empty-state-title">No items currently need replenishment.</div>
                    <p class="empty-state-desc">All active inventory is above its reorder level.</p>
                </div>
            `;
  }
  html += `
        </div>
    </div>


    <div class="card">
        <div class="card-header">
            <div class="card-title-group">
                <h2 class="card-title">Recent Stock Operations</h2>
            </div>
            <a href="/transactions" class="btn btn-ghost btn-sm">
                <span>Audit Logs</span>
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                    <polyline points="9 18 15 12 9 6"></polyline>
                </svg>
            </a>
        </div>
        <div class="card-body no-padding">
            `;
  // Show the latest movements as an audit snapshot, or an empty-state message.
  if (recent_transactions.length) {
    html += `
                <div class="table-responsive">
                    <table class="data-table">
                        <thead>
                            <tr>
                                <th>Timestamp</th>
                                <th>Product</th>
                                <th>Operation</th>
                                <th>Delta</th>
                                <th>After</th>
                            </tr>
                        </thead>
                        <tbody>
                            `;
    // Display no more than six records to keep the dashboard compact.
    for (const t of recent_transactions.slice(0, 6)) {
      html += `
                                <tr>
                                    <td class="cell-muted" style="white-space: nowrap;">${escape(dateLabel(t.created_at))}</td>
                                    <td class="cell-product-name" style="max-width: 160px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;">${escape(t.product_name)}</td>
                                    <td>
                                        `;
      // Label and color each operation by its ledger type.
      if (t.transaction_type === "STOCK_IN") {
        html += `
                                            <span class="badge badge-success">
                                                <span class="badge-dot"></span>
                                                <span>In</span>
                                            </span>
                                        `;
      } else if (t.transaction_type === "STOCK_OUT") {
        html += `
                                            <span class="badge badge-danger">
                                                <span class="badge-dot"></span>
                                                <span>Out</span>
                                            </span>
                                        `;
      } else {
        html += `
                                            <span class="badge badge-primary">
                                                <span class="badge-dot"></span>
                                                <span>Opening</span>
                                            </span>
                                        `;
      }
      html += `
                                    </td>
                                    <td style="font-weight: 600;">
                                        `;
      if (t.transaction_type === "STOCK_OUT") {
        html += `
                                            <span style="color: var(--danger);">-${escape(t.quantity)}</span>
                                        `;
      } else {
        html += `
                                            <span style="color: var(--success);">+${escape(t.quantity)}</span>
                                        `;
      }
      html += `
                                    </td>
                                    <td>${escape(t.stock_after)}</td>
                                </tr>
                            `;
    }
    html += `
                        </tbody>
                    </table>
                </div>
            `;
  } else {
    html += `
                <div class="empty-state">
                    <p class="empty-state-desc">No transaction logs available.</p>
                </div>
            `;
  }
  html += `
        </div>
    </div>
</div>`;
  return html;
}
