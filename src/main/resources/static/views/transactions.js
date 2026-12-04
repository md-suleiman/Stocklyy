import { escape, dateLabel, movementLabel } from "./format.js";
// Render transaction filters and an audit table with before/after stock balances.
export function transactionsView({ filters, products, transactions }) {
  // Assemble the page from current URL filters and the matching ledger rows.
  let html = "";
  html += `

<div class="page-header">
    <div class="page-title-group">
        <h1 class="page-title">Transaction History</h1>
        <p class="page-subtitle">Immutable audit trail of all inventory receipts, fulfillments, and initial balance recordings.</p>
    </div>
    <div class="page-actions">
        <a href="/api/reports/export/transactions" class="btn btn-secondary" title="Export audit trail as RFC 4180 CSV">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"></path>
                <polyline points="7 10 12 15 17 10"></polyline>
                <line x1="12" y1="15" x2="12" y2="3"></line>
            </svg>
            <span>Export CSV</span>
        </a>
    </div>
</div>


<div class="filter-card">
    <form data-kind="filter" method="GET" action="/transactions" id="transactions-filter-form">

        <div class="filter-row">

            <div class="filter-item filter-item-search">
                <div class="input-with-icon">
                    <span class="input-icon">
                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                            <circle cx="11" cy="11" r="8"></circle>
                            <line x1="21" y1="21" x2="16.65" y2="16.65"></line>
                        </svg>
                    </span>
                    <input type="text" id="search-input" name="search" class="form-control search-input" placeholder="Search by product, SKU, or audit notes..." value="${escape(filters.search || "")}">
                </div>
            </div>


            <div class="filter-item">
                <select id="filter-product" name="product_id" class="form-control">
                    <option value="">All Products</option>
                    `;
  // Retain the selected product filter while generating product choices.
  for (const p of products) {
    html += `
                        <option value="${escape(p.product_id)}" `;
    if (filters.product_id === String(p.product_id)) {
      html += `selected`;
    }
    html += `>${escape(p.name)}</option>
                    `;
  }
  html += `
                </select>
            </div>


            <div class="filter-item">
                <select id="filter-type" name="type" class="form-control">
                    <option value="" `;
  if (!filters.type) {
    html += `selected`;
  }
  html += `>All Movement Types</option>
                    <option value="STOCK_IN" `;
  if (filters.type === "STOCK_IN") {
    html += `selected`;
  }
  html += `>Stock In (Receipts)</option>
                    <option value="STOCK_OUT" `;
  if (filters.type === "STOCK_OUT") {
    html += `selected`;
  }
  html += `>Stock Out (Issues)</option>
                    <option value="OPENING" `;
  if (filters.type === "OPENING") {
    html += `selected`;
  }
  html += `>Opening Balance</option>
                </select>
            </div>


            <div style="display: flex; align-items: center; gap: 8px;">
                <button type="button" id="toggle-advanced-filters" class="btn btn-secondary `;
  // Mark the advanced-filter toggle when a date or non-default sort is active.
  if (
    filters.date_from ||
    filters.date_to ||
    (filters.sort && filters.sort !== "newest")
  ) {
    html += `active`;
  }
  html += `" title="Toggle date range &amp; sort order">
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                        <polygon points="22 3 2 3 10 12.46 10 19 14 21 14 12.46 22 3"></polygon>
                    </svg>
                    <span>Filters</span>
                </button>
                <button type="submit" class="btn btn-primary">
                    <span>Apply</span>
                </button>
                `;
  // Offer a clear link only when at least one supported filter is active.
  if (
    filters.search ||
    filters.product_id ||
    filters.type ||
    filters.date_from ||
    filters.date_to ||
    (filters.sort && filters.sort !== "newest")
  ) {
    html += `
                    <a href="/transactions" class="btn btn-secondary" title="Clear all active filters">
                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                            <line x1="18" y1="6" x2="6" y2="18"></line>
                            <line x1="6" y1="6" x2="18" y2="18"></line>
                        </svg>
                    </a>
                `;
  }
  html += `
            </div>
        </div>


        <div id="advanced-filters-row" class="filter-row" style="display: ${escape(filters.date_from || filters.date_to || (filters.sort && filters.sort !== "newest") ? "flex" : "none")}; margin-top: 12px; padding-top: 12px; border-top: 1px dashed var(--border-color);">
            <div class="filter-item">
                <label class="form-label" for="date_from" style="margin-bottom: 4px;">Date From</label>
                <input type="date" id="date_from" name="date_from" class="form-control" value="${escape(filters.date_from || "")}">
            </div>
            <div class="filter-item">
                <label class="form-label" for="date_to" style="margin-bottom: 4px;">Date To</label>
                <input type="date" id="date_to" name="date_to" class="form-control" value="${escape(filters.date_to || "")}">
            </div>
            <div class="filter-item">
                <label class="form-label" for="filter-sort" style="margin-bottom: 4px;">Sort Sequence</label>
                <select id="filter-sort" name="sort" class="form-control">
                    <option value="newest" `;
  if (filters.sort === "newest" || !filters.sort || filters.sort === "DESC") {
    html += `selected`;
  }
  html += `>Newest First (Chronological)</option>
                    <option value="oldest" `;
  if (filters.sort === "oldest" || filters.sort === "ASC") {
    html += `selected`;
  }
  html += `>Oldest First</option>
                </select>
            </div>
        </div>
    </form>
</div>


`;
  // Render the audit table for results, otherwise show a prompt to reset filters.
  if (transactions.length) {
    html += `
    <div class="card">
        <div class="card-header">
            <div class="card-title-group">
                <h2 class="card-title">Movement Log</h2>
                <span class="card-subtitle">Showing ${escape(transactions.length)} verified event record${escape(transactions.length !== 1 ? "s" : "")}</span>
            </div>
            `;
    if (
      filters.search ||
      filters.product_id ||
      filters.type ||
      filters.date_from ||
      filters.date_to
    ) {
      html += `
                <span class="badge badge-primary">Filtered View</span>
            `;
    }
    html += `
        </div>
        <div class="card-body no-padding">
            <div class="table-responsive">
                <table class="data-table">
                    <thead>
                        <tr>
                            <th style="width: 80px;">Ref #</th>
                            <th style="width: 170px;">Date &amp; Time</th>
                            <th>Product Name</th>
                            <th style="width: 130px;">SKU</th>
                            <th style="width: 140px;">Movement</th>
                            <th style="width: 100px; text-align: right;">Quantity</th>
                            <th style="width: 140px; text-align: center;">Stock Progression</th>
                            <th>Audit Note / Reference</th>
                        </tr>
                    </thead>
                    <tbody>
                        `;
    // Each row shows the event, quantity direction and the balance transition.
    for (const t of transactions) {
      html += `
                            <tr>
                                <td class="cell-muted" style="font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 0.8125rem;">
                                    #${escape(t.transaction_id)}
                                </td>
                                <td class="cell-muted" style="font-size: 0.8125rem;">
                                    ${escape(dateLabel(t.created_at))}
                                </td>
                                <td>
                                    <div class="cell-product-name">${escape(t.product_name)}</div>
                                </td>
                                <td>
                                    <span class="cell-sku">${escape(t.product_sku)}</span>
                                </td>
                                <td>
                                    `;
      // Use distinct status styles for receipts, issues and opening balances.
      if (t.transaction_type === "STOCK_IN") {
        html += `
                                        <span class="badge badge-success">
                                            <span class="badge-dot"></span>
                                            <span>Stock In</span>
                                        </span>
                                    `;
      } else if (t.transaction_type === "STOCK_OUT") {
        html += `
                                        <span class="badge badge-danger">
                                            <span class="badge-dot"></span>
                                            <span>Stock Out</span>
                                        </span>
                                    `;
      } else if (t.transaction_type === "OPENING") {
        html += `
                                        <span class="badge badge-primary">
                                            <span class="badge-dot"></span>
                                            <span>Opening</span>
                                        </span>
                                    `;
      } else {
        html += `
                                        <span class="badge badge-secondary">${escape(movementLabel(t.transaction_type))}</span>
                                    `;
      }
      html += `
                                </td>
                                <td style="text-align: right; font-weight: 600; font-variant-numeric: tabular-nums;">
                                    `;
      // Display issue quantities as negative and all additions as positive.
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
                                <td style="text-align: center; font-variant-numeric: tabular-nums; font-size: 0.8125rem;">
                                    <span class="cell-muted">${escape(t.stock_before)}</span>
                                    <span style="color: var(--text-muted); margin: 0 4px;">&rarr;</span>
                                    <span style="font-weight: 600; color: var(--text-primary);">${escape(t.stock_after)}</span>
                                </td>
                                <td class="cell-muted" style="font-size: 0.8125rem; max-width: 280px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;">
                                    ${escape(t.reason || "—")}
                                </td>
                            </tr>
                        `;
    }
    html += `
                    </tbody>
                </table>
            </div>
        </div>
    </div>
`;
  } else {
    html += `
    <div class="card">
        <div class="empty-state">
            <div class="empty-state-icon">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                    <circle cx="12" cy="12" r="10"></circle>
                    <polyline points="12 6 12 12 16 14"></polyline>
                </svg>
            </div>
            <div class="empty-state-title">No transactions match your query</div>
            <p class="empty-state-desc">Try resetting your date range, movement type, or product filter.</p>
            <a href="/transactions" class="btn btn-secondary">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                    <path d="M2.5 2v6h6M21.5 22v-6h-6"></path>
                    <path d="M22 11.5A10 10 0 0 0 3.2 7.2L2.5 8M2 12.5a10 10 0 0 0 18.8 4.2l.7.8"></path>
                </svg>
                <span>Reset Filters</span>
            </a>
        </div>
    </div>
`;
  }
  return html;
}
