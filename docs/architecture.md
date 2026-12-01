# Architecture and viva walkthrough

```mermaid
flowchart LR
  UI["HTML and CSS · workspace.js"] -->|HTTP JSON| C["CatalogController / StockController"]
  C --> S["CatalogService / StockService"]
  C --> R[CatalogRepository]
  UI -->|HTTP| I["InsightsController / WorkspaceSettings"]
  S --> J[JdbcTemplate]
  R --> J
  I --> J
  J --> D[("SQLite locally or PostgreSQL on Render")]
```

## Follow the request

The Java files below are in [src/main/java/app/stockly](../src/main/java/app/stockly). Browser functions are in [workspace.js](../src/main/resources/static/workspace.js).

| File and entry point | Responsibility in the running application |
|---|---|
| Stockly.java · main | Starts Spring Boot. The root serves the static index. |
| WorkspaceController.java · workspace | Forwards direct page URLs such as /stock to the same HTML shell, so refresh and bookmarks work. |
| CatalogController.java · create, edit, list, archive, restore | Binds HTTP input and delegates catalog operations. |
| CatalogService.java · save, active | Checks product fields and case-insensitive SKU uniqueness. On creation, obtains the generated ID and writes an OPENING entry for a positive opening balance within the transaction. Editing changes catalog fields; archiving flips the active flag. |
| CatalogRepository.java · list, find | Reads products, binds search and filter parameters, and chooses a supported sort expression. Only catalog reads pass through this repository. |
| StockController.java · receive, issue, health | Converts the two movement requests into calls to the same service. Health checks the product table. |
| StockService.java · move | Guards the balance update and inserts its ledger entry. The service owns the write rule so incoming requests share it. |
| InsightsController.java · dashboard, transactions, reports, export | Queries summaries, shortages, seven-day movements and recent entries. History joins product identity to the ledger. Reports group active inventory by category. Export builds downloadable CSV. |
| WorkspaceSettings.java · settings, save | Returns workspace information and stores the chosen history order in app_metadata. |
| WorkspaceTime.java · timestamp, day | Supplies India-local write timestamps and calendar dates from an injectable clock. |
| StoragePolicy.java · constructor | Rejects SQLite when running on Render, where the container filesystem is unsuitable for durable inventory. |

## Three things to show in the debugger

1. **Create a product with two units.** The browser submit handler sends JSON. CatalogController.create calls CatalogService.save. The product insert returns its ID; that ID links the opening ledger row to the product.
2. **Issue one unit.** StockController.issue passes the quantity and direction to StockService.move. The database returns the new balance of one. The service records two before and one after. A ledger insert failure rolls back the balance update. [Transaction algorithm](flowchart.md)
3. **Open the dashboard.** A navigation click calls go, then render. The dashboard function fetches /api/dashboard. InsightsController.dashboard fills seven calendar-day buckets and returns them with current totals, alerts and the six most recent movements. The client scales each bar to the largest bucket value. The back button dispatches popstate and calls render again.
