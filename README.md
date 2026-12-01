# Stockly

Inventory management for a small stockroom. This is the Java submission for **CSD207B Programming Paradigm, RUAS**. A storekeeper can maintain products, receive and issue stock, review the ledger, identify shortages, and export inventory and movements as CSV.

## Run the assignment

Use JDK 21, Maven 3.9, and a new working directory for test data. From the repository root in PowerShell:

```powershell
$env:STOCKLY_JDBC_URL = "jdbc:sqlite:" + (Join-Path $PWD "demo-stockly.db")
$env:SPRING_SQL_INIT_MODE = "always"
$env:SPRING_SQL_INIT_SCHEMA_LOCATIONS = "classpath:db/V1__sqlite.sql"
mvn package
java -jar target/stockly-3.0.0-SNAPSHOT.jar
```

Open [the dashboard](http://localhost:8080). The same absolute database path reopens the same workspace. Keep the demo database out of Git. Setup for hosted PostgreSQL, isolated tests and browser verification is in the [workspace guide](docs/java-workspace.md).

## Evaluation materials

| Deliverable | Where to look |
|---|---|
| Problem, objectives, rubric evidence, tests and limitations | [Assignment report](docs/assignment-report.md) |
| A1.1 comparison with enterprise examples | [OOP and event-driven programming](docs/paradigm_comparison.md) |
| Java class walkthrough and request paths | [Architecture](docs/architecture.md) |
| Stock movement algorithm | [Flowchart](docs/flowchart.md) |
| Viva and live GUI demonstration | [Presentation outline](docs/demo-presentation-outline.md) |
| Implementation | [Java](src/main/java/app/stockly), [HTML, CSS and JavaScript](src/main/resources/static), [SQL schemas](src/main/resources/db) |
| Verification | [Java integration tests](src/test/java/app/stockly), [browser workflows](qa/browser.cjs) |

Spring Boot serves the HTML shell, static assets and JSON API. JdbcTemplate accesses SQLite locally or PostgreSQL on the host. The original Flask implementation lives in the separate [Stockly repository](https://github.com/md-suleiman/Stockly). The Java deployment builds its image from the Maven project and uses its own packaged frontend.
