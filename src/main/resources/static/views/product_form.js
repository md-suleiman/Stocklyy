import { escape, money } from "./format.js";
// Build the add/edit form and its live preview using values supplied by the router.
export function product_formView({
  categories,
  errors,
  mode,
  product,
  product_id,
}) {
  // Assemble the form as a string; dynamic data is escaped before it enters markup.
  let html = "";
  html += `

<div class="page-header">
    <div class="page-title-group">
        <h1 class="page-title">${escape(mode === "add" ? "Add New Product" : "Edit Product Details")}</h1>
        <p class="page-subtitle">${escape(mode === "add" ? "Define catalog attributes, pricing, and stock monitoring thresholds." : "Update pricing and inventory parameters for this catalog item.")}</p>
    </div>
    <div class="page-actions">
        <a href="/products" class="btn btn-secondary">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <line x1="19" y1="12" x2="5" y2="12"></line>
                <polyline points="12 19 5 12 12 5"></polyline>
            </svg>
            <span>Back to Catalog</span>
        </a>
    </div>
</div>


`;
  // Keep any validation messages visible together above the form.
  if (errors.length) {
    html += `
    <div class="alert alert-danger">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <circle cx="12" cy="12" r="10"></circle>
            <line x1="12" y1="8" x2="12" y2="12"></line>
            <line x1="12" y1="16" x2="12.01" y2="16"></line>
        </svg>
        <div>
            <strong>Validation Error:</strong>
            <ul style="margin: 4px 0 0 16px;">
                `;
    for (const err of errors) {
      html += `
                    <li>${escape(err)}</li>
                `;
    }
    html += `
            </ul>
        </div>
    </div>
`;
  }
  html += `


<div class="product-form-layout">

    <div class="card" style="margin-bottom: 0;">
        <div class="card-header">
            <div class="card-title-group">
                <h2 class="card-title">${escape(mode === "add" ? "Product Specification" : "Edit Specification")}</h2>
            </div>
            <span class="card-subtitle">All marked fields required</span>
        </div>
        <div class="card-body">
            <form id="product-form" data-kind="product" data-id="${escape(product_id)}" method="POST" action="${escape(mode === "add" ? "/products/add" : "/products/edit/" + product_id)}">


                <div class="form-section">
                    <h3 class="form-section-title">Product Identity</h3>
                    <p class="form-section-desc">Identifiers and category classification for catalog search.</p>

                    <div class="form-grid-2">
                        <div class="form-group">
                            <label class="form-label" for="name">Product Name <span class="required">*</span></label>
                            <input type="text" id="name" name="name" class="form-control" required placeholder="e.g., Wireless Mechanical Keyboard" value="${escape(product["name"] ?? "")}">
                            <span class="form-text">Display name used in listings and customer invoices.</span>
                        </div>

                        <div class="form-group">
                            <label class="form-label" for="sku">Product Code (SKU) <span class="required">*</span></label>
                            <input type="text" id="sku" name="sku" class="form-control" required placeholder="e.g., ELE-KBD-01" value="${escape(product["sku"] ?? "")}" style="font-family: ui-monospace, monospace;">
                            <span class="form-text">Unique code used to identify and track this product.</span>
                        </div>
                    </div>

                    <div class="form-group">
                        <label class="form-label" for="category">Category <span class="required">*</span></label>
                        <select id="category" name="category" class="form-control" required>
                            `;
  // Mark the current category as selected while generating the category choices.
  for (const cat of categories) {
    html += `
                                <option value="${escape(cat)}" `;
    if ((product["category"] ?? "") === cat) {
      html += `selected`;
    }
    html += `>${escape(cat)}</option>
                            `;
  }
  html += `
                        </select>
                        <span class="form-text">Used for inventory distribution analytics.</span>
                    </div>
                </div>


                <div class="form-section">
                    <h3 class="form-section-title">Pricing &amp; Thresholds</h3>
                    <p class="form-section-desc">Valuation and automatic alert triggering parameters.</p>

                    <div class="form-grid-`;
  // Adding a product needs opening stock; editing keeps quantity controlled by stock movements.
  if (mode === "add") {
    html += `3`;
  } else {
    html += `2`;
  }
  html += `">
                        <div class="form-group">
                            <label class="form-label" for="price">Unit Price (₹) <span class="required">*</span></label>
                            <input type="number" id="price" name="price" class="form-control" step="0.01" min="0" required placeholder="0.00" value="${escape(product["price"] ?? product["unit_price"] ?? "")}">
                            <span class="form-text">Base unit price in INR.</span>
                        </div>

                        `;
  // The initial quantity input is shown only when creating a product.
  if (mode === "add") {
    html += `
                        <div class="form-group">
                            <label class="form-label" for="quantity">Opening Quantity <span class="required">*</span></label>
                            <input type="number" id="quantity" name="quantity" class="form-control" min="0" required placeholder="0" value="${escape(product["quantity"] ?? "0")}">
                            <span class="form-text">Initial on-hand units count.</span>
                        </div>
                        `;
  }
  html += `

                        <div class="form-group">
                            <label class="form-label" for="reorder_level">Reorder Level <span class="required">*</span></label>
                            <input type="number" id="reorder_level" name="reorder_level" class="form-control" min="0" required placeholder="10" value="${escape(product["reorder_level"] ?? "10")}">
                            <span class="form-text">Minimum threshold before low-stock alert triggers.</span>
                        </div>
                    </div>
                </div>


                <div style="display: flex; align-items: center; justify-content: flex-end; gap: 10px; margin-top: 24px; padding-top: 20px; border-top: 1px solid var(--border-color);">
                    <a href="/products" class="btn btn-secondary">Cancel</a>
                    <button type="submit" class="btn btn-primary">
                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                            <path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z"></path>
                            <polyline points="17 21 17 13 7 13 7 21"></polyline>
                            <polyline points="7 3 7 8 15 8"></polyline>
                        </svg>
                        <span>${escape(mode === "add" ? "Save Product" : "Update Product")}</span>
                    </button>
                </div>
            </form>
        </div>
    </div>


    <div class="live-preview-card">
        <div class="preview-badge-header">
            <span style="font-size: 0.75rem; font-weight: 600; text-transform: uppercase; letter-spacing: 0.05em; color: var(--text-secondary);">Live Catalog Preview</span>
            <span id="preview-status" class="badge badge-success">In Stock</span>
        </div>
        <div class="preview-body">
            <div class="preview-product-banner">
                <div class="preview-avatar">
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                        <path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z"></path>
                        <polyline points="3.27 6.96 12 12.01 20.73 6.96"></polyline>
                        <line x1="12" y1="22.08" x2="12" y2="12"></line>
                    </svg>
                </div>
                <div class="preview-title-group">
                    <span id="preview-name" class="preview-name">${escape((product["name"] ?? "Product Title") || "Product Title")}</span>
                    <span id="preview-sku" class="preview-sku">${escape((product["sku"] ?? "SKU-CODE") || "SKU-CODE")}</span>
                </div>
            </div>

            <div class="preview-metric-box">
                <div class="preview-metric-item">
                    <span class="preview-metric-label">Unit Price</span>
                    <span id="preview-price" class="preview-metric-val">${escape(money(product["price"] ?? 0))}</span>
                </div>
                <div class="preview-metric-item">
                    <span class="preview-metric-label">Category</span>
                    <span id="preview-category" class="preview-metric-val" style="font-size: 0.95rem; font-weight: 600;">${escape(product["category"] ?? "Electronics")}</span>
                </div>
            </div>

            <div class="preview-metric-box">
                <div class="preview-metric-item">
                    <span class="preview-metric-label">Available Stock</span>
                    <span id="preview-stock" class="preview-metric-val" data-quantity="${escape(product["quantity"] ?? 0)}">${escape(product["quantity"] ?? 0)} units</span>
                </div>
                <div class="preview-metric-item">
                    <span class="preview-metric-label">Reorder Level</span>
                    <span id="preview-reorder" class="preview-metric-val">${escape(product["reorder_level"] ?? 10)} units</span>
                </div>
            </div>

            <div style="font-size: 0.75rem; color: var(--text-muted); line-height: 1.4; border-top: 1px solid var(--border-color-subtle); padding-top: 12px;">
                Changes entered on the left update this preview in real time before you commit to the database.
            </div>
        </div>
    </div>
</div>`;
  return html;
}
