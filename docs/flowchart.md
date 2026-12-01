# How Stockly records a movement

```mermaid
flowchart TD
  A["Submit receipt or issue"] --> B["StockController calls StockService.move in a transaction"]
  B --> C{"Units positive?"}
  C -->|No| E["Reject request"]
  C -->|Yes| D["Set signed delta and India-local timestamp"]
  D --> U["UPDATE active product within allowed balance range, RETURNING new quantity"]
  U --> F{"A row changed?"}
  F -->|No| G["Conflict: unavailable product or invalid resulting balance"]
  F -->|Yes| H["Before = returned balance minus delta"]
  H --> I["Insert ledger row with product, type, units, reason, time and both balances"]
  I -->|Success| J["Commit both changes and return new balance"]
  I -->|Database exception| K["Roll back both changes"]
```

**Worked example.** Start with two units. Receive four and the update returns six. Subtract the signed delta (+4) to recover the previous balance of two. Issuing seven now fails the update predicate. Issuing six succeeds and records six → zero. The browser test performs this sequence.

The quantity check and increment happen in the same SQL update, so a second writer cannot spend a quantity calculated from a stale browser preview. The receipt predicate also guards integer overflow. Spring applies the transaction boundary on the service call. [StockService.move](../src/main/java/app/stockly/StockService.java) · [Spring declarative transactions](https://docs.spring.io/spring-framework/reference/data-access/transaction/declarative/annotations.html)
