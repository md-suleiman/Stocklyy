# Five-minute viva demonstration

Use an isolated workspace and a new SKU. The screenshots below were captured from the running Java workspace after the browser workflow passed. Existing inventory movements use operational descriptions and remain in the audit history.

| Time | Show | Explain |
|---|---|---|
| 0:00–0:40 | Dashboard and restock queue | A current balance answers “how many?” The ledger answers “why?” The chart covers the seven labelled dates. |
| 0:40–1:30 | Add a product with 2 units and reorder level 3. Search by SKU. | CatalogService.save creates the product and the OPENING entry together. Archive and restore preserve the ledger. |
| 1:30–2:40 | Receive 4 units. Try issuing 7, then issue 6. | The input listener updates the projection. StockService.move enforces the real rule. Show before/after values 2 → 6 → 0 and the rejected attempt's absence from history. |
| 2:40–3:30 | Filter Transactions and download Ledger CSV in Reports. | Check the three accepted entries. Open a fresh browser context and find the same SKU. |
| 3:30–4:20 | Show StockController.issue and the browser submit listener side by side. | Identify the event that starts the request, the object that owns the rule, and the transaction that commits it. |
| 4:20–5:00 | Open DurableInventoryTest and the mobile stock form. | Explain one forced failure, why the balance survives rollback, and why an empty chart alone cannot prove data loss. |

**Dashboard at 1440 px**

![Running Java dashboard with seven-day movement and current stock alerts](screenshots/dashboard.png)

**Stock form at 390 px**

![Running mobile stock form showing current and projected units](screenshots/stock-mobile.png)
