# Flask behavior used as the migration reference

This checklist records the original Flask behavior. The Java workspace additionally saves the default history order. Current class mappings and test evidence appear in the [assignment report](assignment-report.md).

| Surface | Behavior to preserve |
|---|---|
| Dashboard | Count active SKUs, units and purchase value. Distinguish zero stock from positive balances at or below reorder level. Display seven India-local calendar days of receipts and issues scaled to their common peak, excluding opening balances. Include health distribution, prioritized restock links and six recent ledger entries. |
| Products | Search name or SKU case-insensitively, filter category and stock status, sort by creation date, name, price or quantity. Include archived rows on request. |
| Create and edit | Validate trimmed name (200 characters), unique case-insensitive SKU (50), fixed category, finite nonnegative price and nonnegative integer reorder level. Only creation accepts opening stock. A positive opening creates a ledger entry in the same transaction. |
| Archive and restore | Change active status while preserving balances, product identity and history. |
| Stock console | Preselect a product from a restock link. Show current and projected balances. Require a positive whole quantity and an active product. Reject insufficient stock. Commit the balance and history together. |
| History | Join product name and SKU to each movement. Show reason and before/after quantities. Filter by product, type, inclusive date range or text. Sort by timestamp and ID. |
| Reports | Show active stock value by category, low-stock and depletion lists. Export products and ledger records as quoted CSV with spreadsheet formula protection. |
| Settings | Read-only display of storage, release, INR formatting, timezone, categories and stock rules. Categories are a fixed taxonomy. |
| Navigation | Six pages, a mobile drawer, ordinary links and browser history. Product and stock forms redirect after successful writes. Flask exposes no application login. |

## Hosting

A Java 21 executable JAR can serve both the UI and API from one Render Docker web service. Configure its assigned PORT, JDBC URL, credentials and /health endpoint. Use a separate preview database. Render explicitly documents Docker for JVM services (https://render.com/docs/docker). The current Vercel Flask configuration belongs to the Python deployment.
