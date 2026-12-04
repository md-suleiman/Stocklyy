import { escape, money } from "./format.js";
// Render the catalog table and its search, category, stock and sort controls.
export function productsView({
  categories,
  category_filter,
  include_archived,
  products,
  search_query,
  sort_by,
  status_filter,
}) {
  // The view is assembled as HTML because this app renders pages without a UI framework.
  let html = "";
  html += `

<div class="page-header">
    <div class="page-title-group">
        <h1 class="page-title">Products</h1>
        <p class="page-subtitle">Manage your inventory catalog, unit pricing, and stock thresholds.</p>
    </div>
    <div class="page-actions">
        <a href="/products/add" class="btn btn-primary">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                <line x1="12" y1="5" x2="12" y2="19"></line>
                <line x1="5" y1="12" x2="19" y2="12"></line>
            </svg>
            <span>Add Product</span>
        </a>
    </div>
</div>


<div class="filter-card">
    <form data-kind="filter" method="GET" action="/products" class="filter-row">

        <div class="filter-item filter-item-search">
            <label class="form-label" for="search-input">Search Catalog</label>
            <div class="input-with-icon">
                <span class="input-icon">
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                        <circle cx="11" cy="11" r="8"></circle>
                        <line x1="21" y1="21" x2="16.65" y2="16.65"></line>
                    </svg>
                </span>
                <input type="text" id="search-input" name="search" class="form-control search-input" placeholder="Search by product name or SKU..." value="${escape(search_query || "")}">
            </div>
        </div>


        <div class="filter-item">
            <label class="form-label" for="filter-category">Category</label>
            <select id="filter-category" name="category" class="form-control">
                <option value="">All Categories</option>
                `;
  // Preserve the selected category while rebuilding the filter form.
  for (const cat of categories) {
    html += `
                    <option value="${escape(cat)}" `;
    if (category_filter === cat) {
      html += `selected`;
    }
    html += `>${escape(cat)}</option>
                `;
  }
  html += `
            </select>
        </div>


        <div class="filter-item">
            <label class="form-label" for="filter-status">Stock Status</label>
            <select id="filter-status" name="status" class="form-control">
                <option value="" `;
  if (!status_filter) {
    html += `selected`;
  }
  html += `>All Statuses</option>
                <option value="in_stock" `;
  if (status_filter === "in_stock") {
    html += `selected`;
  }
  html += `>In Stock</option>
                <option value="low_stock" `;
  if (status_filter === "low_stock") {
    html += `selected`;
  }
  html += `>Low Stock</option>
                <option value="out_of_stock" `;
  if (status_filter === "out_of_stock") {
    html += `selected`;
  }
  html += `>Out of Stock</option>
            </select>
        </div>


        <div class="filter-item">
            <label class="form-label" for="filter-sort">Sort Order</label>
            <select id="filter-sort" name="sort" class="form-control">
                <option value="newest" `;
  if (sort_by === "newest") {
    html += `selected`;
  }
  html += `>Newest First</option>
                <option value="oldest" `;
  if (sort_by === "oldest") {
    html += `selected`;
  }
  html += `>Oldest First</option>
                <option value="name_asc" `;
  if (sort_by === "name_asc") {
    html += `selected`;
  }
  html += `>Name (A–Z)</option>
                <option value="name_desc" `;
  if (sort_by === "name_desc") {
    html += `selected`;
  }
  html += `>Name (Z–A)</option>
                <option value="price_low" `;
  if (sort_by === "price_low") {
    html += `selected`;
  }
  html += `>Price (Low to High)</option>
                <option value="price_high" `;
  if (sort_by === "price_high") {
    html += `selected`;
  }
  html += `>Price (High to Low)</option>
                <option value="qty_low" `;
  if (sort_by === "qty_low") {
    html += `selected`;
  }
  html += `>Stock (Low to High)</option>
                <option value="qty_high" `;
  if (sort_by === "qty_high") {
    html += `selected`;
  }
  html += `>Stock (High to Low)</option>
            </select>
        </div>


        <div class="filter-item" style="flex: 0 0 auto; min-width: auto; padding-bottom: 8px;">
            <label class="checkbox-label" for="show-archived">
                <input type="checkbox" id="show-archived" name="archived" value="true" `;
  if (include_archived) {
    html += `checked`;
  }
  html += `>
                <span>Show Archived</span>
            </label>
        </div>


        <div style="flex: 0 0 auto;">
            <button type="submit" class="btn btn-secondary">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                    <polygon points="22 3 2 3 10 12.46 10 19 14 21 14 12.46 22 3"></polygon>
                </svg>
                <span>Filter</span>
            </button>
        </div>
    </form>
</div>


`;
  // Show the data table only when the current filters have matching products.
  if (products.length) {
    html += `
    <div class="card">
        <div class="card-header">
            <div class="card-title-group">
                <h2 class="card-title">Inventory Catalog</h2>
            </div>
            <span class="card-subtitle">${escape(products.length)} product${escape(products.length !== 1 ? "s" : "")} found</span>
        </div>
        <div class="card-body no-padding">
            <div class="table-responsive">
                <table class="data-table">
                    <thead>
                        <tr>
                            <th>Product Details</th>
                            <th>Category</th>
                            <th>Unit Price</th>
                            <th>Available Stock</th>
                            <th>Reorder Level</th>
                            <th>Status</th>
                            <th style="text-align: right;">Actions</th>
                        </tr>
                    </thead>
                    <tbody>
                        `;
    // Render each product with its category icon, stock meter, status and actions.
    for (const p of products) {
      html += `
                            <tr>
                                <td>
                                    <div class="product-cell-group">
                                        <div class="product-thumb-icon">
                                            `;
      // Select a simple inline icon based on category, with a generic fallback.
      if (p.category === "Electronics") {
        html += `
                                                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="4" y="4" width="16" height="16" rx="2"></rect><rect x="9" y="9" width="6" height="6"></rect></svg>
                                            `;
      } else if (p.category === "Grocery") {
        html += `
                                                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="9" cy="21" r="1"></circle><circle cx="20" cy="21" r="1"></circle><path d="M1 1h4l2.68 13.39a2 2 0 0 0 2 1.61h9.72a2 2 0 0 0 2-1.61L23 6H6"></path></svg>
                                            `;
      } else if (p.category === "Stationery") {
        html += `
                                                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 19l7-7 3 3-7 7-3-3z"></path><path d="M18 13l-1.5-7.5L2 2l3.5 14.5L13 18l5-5z"></path></svg>
                                            `;
      } else if (p.category === "Clothing") {
        html += `
                                                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M20.38 3.46L16 2a4 4 0 0 1-8 0L3.62 3.46a2 2 0 0 0-1.34 2.23l.58 3.47a1 1 0 0 0 .99.84H6v10c0 1.1.9 2 2 2h8a2 2 0 0 0 2-2V10h2.15a1 1 0 0 0 .99-.84l.58-3.47a2 2 0 0 0-1.34-2.23z"></path></svg>
                                            `;
      } else if (p.category === "Home & Living") {
        html += `
                                                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"></path><polyline points="9 22 9 12 15 12 15 22"></polyline></svg>
                                            `;
      } else {
        html += `
                                                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z"></path></svg>
                                            `;
      }
      html += `
                                        </div>
                                        <div style="display: flex; flex-direction: column;">
                                            <span class="cell-product-name">${escape(p.name)}</span>
                                            <span class="cell-product-sku-sub">${escape(p.sku)}</span>
                                        </div>
                                    </div>
                                </td>
                                <td class="cell-muted">${escape(p.category)}</td>
                                <td style="font-weight: 600;">${escape(money(p.price))}</td>
                                <td>
                                    <div class="stock-meter-wrap">
                                        <span style="font-weight: 600; min-width: 32px;">${escape(p.quantity)}</span>
                                        `;
      // Normalize each meter while keeping a visible scale for low inventory values.
      const max_bar = Math.max(...[p.reorder_level * 2, p.quantity, 10]);
      const bar_pct = Math.min(
        ...[Math.trunc(Math.round((p.quantity / max_bar) * 100)), 100],
      );
      html += `
                                        <div class="stock-meter-bar" title="${escape(p.quantity)} units">
                                            <div class="stock-meter-fill" style="width: ${escape(bar_pct)}%; background-color: ${escape(p.quantity === 0 ? "var(--danger)" : p.quantity <= p.reorder_level ? "var(--warning)" : "var(--success)")};"></div>
                                        </div>
                                    </div>
                                </td>
                                <td class="cell-muted">${escape(p.reorder_level)} units</td>
                                <td>
                                    `;
      // Archived status takes precedence; active items use their quantity threshold.
      if (!p.is_active) {
        html += `
                                        <span class="badge badge-secondary">
                                            <span class="badge-dot"></span>
                                            <span>Archived</span>
                                        </span>
                                    `;
      } else if (p.quantity === 0) {
        html += `
                                        <span class="badge badge-danger">
                                            <span class="badge-dot"></span>
                                            <span>Out of Stock</span>
                                        </span>
                                    `;
      } else if (p.quantity <= p.reorder_level) {
        html += `
                                        <span class="badge badge-warning">
                                            <span class="badge-dot"></span>
                                            <span>Low Stock</span>
                                        </span>
                                    `;
      } else {
        html += `
                                        <span class="badge badge-success">
                                            <span class="badge-dot"></span>
                                            <span>In Stock</span>
                                        </span>
                                    `;
      }
      html += `
                                </td>
                                <td style="text-align: right;">
                                    `;
      // Active products can be edited or archived; archived ones can be restored.
      if (p.is_active) {
        html += `
                                        <div class="cell-actions" style="justify-content: flex-end;">
                                            <a href="/products/edit/${escape(p.product_id)}" class="btn btn-secondary btn-sm" title="Edit Product">
                                                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                                                    <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"></path>
                                                    <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"></path>
                                                </svg>
                                                <span>Edit</span>
                                            </a>
                                            <div><button type="button" data-op="archive" data-product="${escape(p.product_id)}" class="btn btn-ghost btn-sm" style="color: var(--danger);" title="Archive Product">
                                                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                                                        <polyline points="21 8 21 21 3 21 3 8"></polyline>
                                                        <rect x="1" y="3" width="22" height="5"></rect>
                                                        <line x1="10" y1="12" x2="14" y2="12"></line>
                                                    </svg>
                                                    <span>Archive</span>
                                                </button>
                                            </div>
                                        </div>
                                    `;
      } else {
        html += `
                                        <div><button type="button" data-op="restore" data-product="${escape(p.product_id)}" class="btn btn-secondary btn-sm">Restore</button>
                                        </div>
                                    `;
      }
      html += `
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
                    <circle cx="11" cy="11" r="8"></circle>
                    <line x1="21" y1="21" x2="16.65" y2="16.65"></line>
                </svg>
            </div>
            <div class="empty-state-title">No products match your query</div>
            <p class="empty-state-desc">Try clearing filters or search terms, or add a new product to your inventory.</p>
            <div style="display: flex; gap: 8px;">
                <a href="/products" class="btn btn-secondary">Clear Filters</a>
                <a href="/products/add" class="btn btn-primary">Add Product</a>
            </div>
        </div>
    </div>
`;
  }
  return html;
}
