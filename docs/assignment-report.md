# Stockly · Programming Paradigm assignment

**CSD207B, RUAS** — Design and implementation of a stockroom inventory application.

## Problem, analysis and objectives

A storekeeper needs to answer both “How many are here now?” and “Why did the quantity change?” A list of current quantities answers only the first question. Recording movements in a separate manual log risks recording an issue without adjusting the balance, especially when two people issue stock together.

Stockly pairs a searchable catalog with a movement ledger. The objectives are to reject invalid issues, keep each accepted balance change and its explanation together, identify products that need restocking, and preserve history when an item is archived. Current quantity supports quick operational decisions; before/after ledger values let the operator explain an individual change.

## Assessment matrix

Paths starting with a class name refer to the matching .java file in [the Java package](../src/main/java/app/stockly). Browser methods refer to [workspace.js](../src/main/resources/static/workspace.js).

| Requirement | Implementation or submission evidence | Status and smallest correction |
|---|---|---|
| A1.1 · compare two enterprise paradigms (5) | StockController.issue calls StockService.move through an injected object; browser submit and input listeners call api and page-controls.js’s updateStockInspector. The comparison discusses characteristics, advantages, trade-offs and a warehouse example. | Satisfied. Replaced the Flask-era comparison with [OOP and event-driven programming](paradigm_comparison.md). |
| A1.2 · solve the chosen problem (10) | CatalogService.save, CatalogRepository.list, StockService.move, InsightsController.dashboard/transactions/reports/export and WorkspaceSettings.save operate on real database tables. DurableInventoryTest verifies the resulting ledger and balances. | Satisfied. Corrected the report's description of persistence and transaction handling. |
| A1.3 · implement a usable GUI (5) | index.html supplies the navigation shell, workspace.css supplies responsive layout, and workspace.js loads the product, stock, history and report views. qa/browser.cjs submits real forms and checks mobile navigation. | Satisfied. Replaced legacy template descriptions with active GUI evidence. |
| Define problem and objectives | Stock count and audit-trail example above. | Satisfied in this report. |
| Analyze problem and design solution | Separate products and stock_transactions linked by product ID; app_metadata stores the history-order preference. | Satisfied. [Class responsibilities and data flow](architecture.md) |
| Select language and demonstrate paradigms | Java 21 services encapsulate rules; browser JavaScript handles user and navigation events. | Satisfied. [Source comparison](paradigm_comparison.md) |
| Supply algorithm and source | Guarded SQL update, returned balance and ledger insert in StockService.move. | Satisfied. [Worked algorithm](flowchart.md) and source in src/main. |
| Test and evaluate | Automated tests below exercise both databases and operate the GUI. | Satisfied for the tested workflows. Production incident attribution remains open. |
| Deliver report and presentation/demo | This report and a timed [live demonstration outline](demo-presentation-outline.md) map actions to classes and evidence. | Materials supplied. The student delivers the viva. |

## Design and implementation

Spring Boot serves HTML, CSS, vanilla JavaScript, JSON and CSV. The browser's input handler calculates a projected stock balance immediately. On submission, the Java service validates again. A positive opening balance creates an OPENING ledger row; subsequent receipts and issues use the guarded update in the stock service. Archiving hides an inactive product from the default catalog and totals while preserving its ledger. The [walkthrough](architecture.md) traces creation, issue and dashboard requests through their actual classes.

For example, when two units become six after a receipt of four, both writes belong to one transaction. An exception during the ledger insert causes the quantity update to roll back. Constructor injection supplies the database access object and clock; this permits real database testing at a controlled date. [Spring transaction annotations](https://docs.spring.io/spring-framework/reference/data-access/transaction/declarative/annotations.html) · [Spring constructor injection](https://docs.spring.io/spring-framework/reference/core/beans/dependencies/factory-collaborators.html)

## Testing and evaluation

| Test evidence | What was checked |
|---|---|
| CatalogFlowTest and PostgresCatalogFlowTest | HTTP product lifecycle, validation, duplicate SKU rejection, filtering, opening stock, ledger, summary, export, archive and restore. |
| StockServiceTest | Valid receipt and issue, insufficient and zero quantities, and rollback after a forced insert failure on SQLite. |
| DurableInventoryTest | SQLite file and isolated PostgreSQL schema. Reopen storage, reapply the baseline, cross midnight in India, query older records, race two movements, and force a duplicate ledger reason to check rollback. |
| qa/browser.cjs | Create, edit, search, archive, restore, receive, issue, reject insufficient stock, read history, download CSV and save a preference. A fresh browser context retrieves the product. Seven screens are checked at 360, 390, 412, 768 and 1440 px. |

The audit build on JDK 21 passed all five Java test cases with PostgreSQL enabled and packaged the executable JAR. Local and hosted Edge workflows each passed all 35 screen-width checks. A browser clock crossing India-local midnight triggered a fresh hosted dashboard request. These tests exercise a shared workspace without authentication. The two database schemas and browser runner are included so the results can be reproduced. [Run instructions](java-workspace.md)

## Limitations and future work

The dashboard displays the current active catalog. Only the movement chart has a rolling seven-day window; an older ledger entry remains available in history. Tests established persistence across reopen, restart and midnight. They do not identify why the earlier Flask production session reportedly appeared empty. Diagnose a recurrence by correlating its time, route, filters, response and database identity with the deployment logs. The shared workspace has no login or per-user permissions. Access control would be necessary before using a publicly writable demonstration with real inventory.
