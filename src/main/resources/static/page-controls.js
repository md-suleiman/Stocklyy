// Attach interactions after a view is inserted into the page.
export function initializeControls() {
  const filters = document.querySelector('form[data-kind="filter"]');
  if (filters) {
    // Select controls submit immediately; search waits briefly so typing is not chatty.
    let timer;
    filters.addEventListener("submit", () => clearTimeout(timer));
    filters.addEventListener("change", (event) => {
      if (event.target.matches("select, input[type=checkbox]"))
        filters.requestSubmit();
    });
    filters.querySelector(".search-input")?.addEventListener("input", () => {
      clearTimeout(timer);
      timer = setTimeout(() => {
        if (filters.isConnected) filters.requestSubmit();
      }, 500);
    });
  }

  // Find both tabs and panels; these controls exist only on the stock page.
  const tabIn = document.getElementById("tab-stock-in");
  const tabOut = document.getElementById("tab-stock-out");
  const panelIn = document.getElementById("panel-stock-in");
  const panelOut = document.getElementById("panel-stock-out");

  // Register tab listeners only when the complete stock form is present.
  if (tabIn && tabOut && panelIn && panelOut) {
    tabIn.addEventListener("click", () => {
      tabIn.classList.add("active-in");
      tabOut.classList.remove("active-out");
      panelIn.classList.add("active");
      panelOut.classList.remove("active");
      updateStockInspector("IN");
    });

    tabOut.addEventListener("click", () => {
      tabOut.classList.add("active-out");
      tabIn.classList.remove("active-in");
      panelOut.classList.add("active");
      panelIn.classList.remove("active");
      updateStockInspector("OUT");
    });
  }

  // ====================================================================
  // 6. Interactive Stock Inspector & Projected Balance Calculator
  // ====================================================================
  // Update the product preview using the active receipt or issue form.
  function updateStockInspector(currentMode) {
    const activePanel =
      document.querySelector(".stock-form-panel.active") || panelIn;
    // This guard also makes the helper safe on pages without stock panels.
    if (!activePanel) return;

    const select = activePanel.querySelector(".stock-product-select");
    const qtyInput = activePanel.querySelector('input[name="quantity"]');
    const selectedOpt = select ? select.options[select.selectedIndex] : null;

    const nameEl = document.getElementById("inspector-product-name");
    const skuEl = document.getElementById("inspector-product-sku");
    const stockEl = document.getElementById("inspector-current-stock");
    const reorderEl = document.getElementById("inspector-reorder-level");
    const projectedEl = document.getElementById("inspector-projected-stock");
    const statusEl = document.getElementById("inspector-status-badge");
    const meterFill = document.getElementById("inspector-meter-fill");

    // Read product details from the selected option and validate the typed amount.
    if (selectedOpt && selectedOpt.value) {
      const productName =
        selectedOpt.dataset.name || selectedOpt.text.split("(")[0].trim();
      const sku = selectedOpt.dataset.sku || "SKU-N/A";
      const currentQty = parseInt(selectedOpt.dataset.quantity || "0", 10);
      const reorderLvl = parseInt(selectedOpt.dataset.reorder || "10", 10);
      const rawMoveQty =
        qtyInput && qtyInput.value ? qtyInput.value.trim() : "";
      const validMoveQty = rawMoveQty === "" || /^\d+$/.test(rawMoveQty);
      const moveQty = /^\d+$/.test(rawMoveQty) ? Number(rawMoveQty) : 0;

      if (nameEl) nameEl.textContent = productName;
      if (skuEl) skuEl.textContent = sku;
      if (stockEl) stockEl.textContent = `${currentQty} units`;
      if (reorderEl) reorderEl.textContent = `${reorderLvl} units`;

      // Calculate Projected Balance
      // Calculate the expected balance and identify an issue larger than current stock.
      const isStockIn = activePanel.id === "panel-stock-in";
      const insufficient = !isStockIn && moveQty > currentQty;
      const projected = currentQty - moveQty;
      if (projectedEl) {
        projectedEl.textContent = !validMoveQty
          ? "Enter a whole number"
          : insufficient
            ? "Insufficient stock"
            : `${isStockIn ? currentQty + moveQty : projected} units`;
        projectedEl.style.color = insufficient
          ? "var(--danger)"
          : isStockIn
            ? "var(--success)"
            : projected <= reorderLvl
              ? "var(--danger)"
              : "var(--text-primary)";
      }

      // Update Status Badge
      // Use the same zero/low/healthy rules shown by backend reports.
      if (statusEl) {
        if (currentQty === 0) {
          statusEl.className = "badge badge-danger";
          statusEl.textContent = "Out of Stock";
        } else if (currentQty <= reorderLvl) {
          statusEl.className = "badge badge-warning";
          statusEl.textContent = "Low Stock";
        } else {
          statusEl.className = "badge badge-success";
          statusEl.textContent = "In Stock";
        }
      }

      // Update Mini Meter
      // Scale the indicator against a reasonable maximum so small inventories remain visible.
      if (meterFill) {
        const maxMeter = Math.max(reorderLvl * 2, currentQty, 20);
        const pct = Math.min(100, Math.round((currentQty / maxMeter) * 100));
        meterFill.style.width = `${pct}%`;
        meterFill.style.backgroundColor =
          currentQty === 0
            ? "var(--danger)"
            : currentQty <= reorderLvl
              ? "var(--warning)"
              : "var(--success)";
      }
    } else {
      // Clear old values when no product is selected.
      if (nameEl) nameEl.textContent = "No product selected";
      if (skuEl) skuEl.textContent = "Select a product from the dropdown";
      if (stockEl) stockEl.textContent = "—";
      if (reorderEl) reorderEl.textContent = "—";
      if (projectedEl) projectedEl.textContent = "—";
      if (statusEl) {
        statusEl.className = "badge badge-secondary";
        statusEl.textContent = "Select Product";
      }
      if (meterFill) {
        meterFill.style.width = "0%";
        meterFill.style.backgroundColor = "var(--border-color)";
      }
    }
  }

  // Refresh the inspector whenever the selected item or movement amount changes.
  const stockSelects = document.querySelectorAll(".stock-product-select");
  stockSelects.forEach((sel) => {
    sel.addEventListener("change", () => updateStockInspector());
  });

  const stockQtyInputs = document.querySelectorAll(
    '.stock-form input[name="quantity"]',
  );
  stockQtyInputs.forEach((inp) => {
    inp.addEventListener("input", () => updateStockInspector());
  });

  // Run initial inspector state
  // Populate the inspector immediately using the initial form state.
  updateStockInspector();

  // ====================================================================
  // 7. Product Form Live Preview Updates (Add / Edit Page)
  // ====================================================================
  const formNameInput = document.getElementById("name");
  const formSkuInput = document.getElementById("sku");
  const formCategorySelect = document.getElementById("category");
  const formPriceInput = document.getElementById("price");
  const formQtyInput = document.getElementById("quantity");
  const formReorderInput = document.getElementById("reorder_level");

  const previewName = document.getElementById("preview-name");
  const previewSku = document.getElementById("preview-sku");
  const previewCategory = document.getElementById("preview-category");
  const previewPrice = document.getElementById("preview-price");
  const previewStock = document.getElementById("preview-stock");
  const previewStatus = document.getElementById("preview-status");
  const previewReorder = document.getElementById("preview-reorder");

  // Mirror product form values in the preview card without writing to the server.
  function updateProductLivePreview() {
    if (!previewName) return;

    const nameVal =
      formNameInput && formNameInput.value.trim()
        ? formNameInput.value.trim()
        : "Product Title";
    const skuVal =
      formSkuInput && formSkuInput.value.trim()
        ? formSkuInput.value.trim()
        : "SKU-SAMPLE";
    const catVal = formCategorySelect ? formCategorySelect.value : "General";
    const priceVal =
      formPriceInput && !isNaN(parseFloat(formPriceInput.value))
        ? parseFloat(formPriceInput.value).toFixed(2)
        : "0.00";
    const existingQty = Number(previewStock && previewStock.dataset.quantity);
    const qtyText = formQtyInput ? formQtyInput.value.trim() : "";
    const reorderText = formReorderInput ? formReorderInput.value.trim() : "";
    // Quantity is editable only during creation; edits retain their existing quantity.
    const editMode = !formQtyInput;
    const existingQtyValid = Number.isInteger(existingQty) && existingQty >= 0;
    const qtyValid = editMode ? existingQtyValid : /^\d+$/.test(qtyText);
    const reorderValid = /^\d+$/.test(reorderText);
    const qtyVal = editMode ? existingQty : qtyValid ? Number(qtyText) : 0;
    const reorderVal = reorderValid ? Number(reorderText) : 10;

    previewName.textContent = nameVal;
    previewSku.textContent = skuVal;
    if (previewCategory) previewCategory.textContent = catVal;
    if (previewPrice)
      previewPrice.textContent = `₹${Number(priceVal).toLocaleString("en-IN", { minimumFractionDigits: 2 })}`;
    if (previewStock)
      previewStock.textContent = qtyValid
        ? `${qtyVal} units`
        : "Invalid quantity";
    if (previewReorder)
      previewReorder.textContent = reorderValid
        ? `${reorderVal} units`
        : "Invalid level";

    // Show invalid input before applying the standard inventory health categories.
    if (previewStatus) {
      if (!qtyValid || !reorderValid) {
        previewStatus.className = "badge badge-danger";
        previewStatus.textContent = "Invalid input";
      } else if (qtyVal === 0) {
        previewStatus.className = "badge badge-danger";
        previewStatus.textContent = "Out of Stock";
      } else if (qtyVal <= reorderVal) {
        previewStatus.className = "badge badge-warning";
        previewStatus.textContent = "Low Stock Alert";
      } else {
        previewStatus.className = "badge badge-success";
        previewStatus.textContent = "In Stock";
      }
    }
  }

  if (formNameInput)
    formNameInput.addEventListener("input", updateProductLivePreview);
  if (formSkuInput)
    formSkuInput.addEventListener("input", updateProductLivePreview);
  if (formCategorySelect)
    formCategorySelect.addEventListener("change", updateProductLivePreview);
  if (formPriceInput)
    formPriceInput.addEventListener("input", updateProductLivePreview);
  if (formQtyInput)
    formQtyInput.addEventListener("input", updateProductLivePreview);
  if (formReorderInput)
    formReorderInput.addEventListener("input", updateProductLivePreview);

  // Initialize the preview for both a blank add form and a populated edit form.
  updateProductLivePreview();

  // ====================================================================
  // 8. Collapsible Filter Toggle for Transactions
  // ====================================================================
  // Show or hide optional date and sort controls on the transaction page.
  const filterToggleBtn = document.getElementById("toggle-advanced-filters");
  const advancedFiltersRow = document.getElementById("advanced-filters-row");
  if (filterToggleBtn && advancedFiltersRow) {
    filterToggleBtn.addEventListener("click", (e) => {
      e.preventDefault();
      const isHidden = advancedFiltersRow.style.display === "none";
      advancedFiltersRow.style.display = isHidden ? "flex" : "none";
      filterToggleBtn.classList.toggle("active", isHidden);
    });
  }
}
