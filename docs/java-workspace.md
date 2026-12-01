# Java workspace

Use JDK 21 and Maven 3.9. Build with `mvn package`. The executable JAR serves the browser interface, static assets and API from one origin. The browser has no separate bundle install or runtime service. Inventory is stored in the database identified by `STOCKLY_JDBC_URL`.

For a new local SQLite workspace set `STOCKLY_JDBC_URL=jdbc:sqlite:/absolute/path/to/stockly.db`, `SPRING_SQL_INIT_MODE=always` and `SPRING_SQL_INIT_SCHEMA_LOCATIONS=classpath:db/V1__sqlite.sql`. The parent directory must exist. For an existing Flask database use its absolute path. The default initialization mode is `never`. Run `java -jar target/stockly-3.0.0-SNAPSHOT.jar`. The default port is 8080.

For a Render preview, select the migration branch and its render.yaml. The Blueprint creates a separate Render PostgreSQL database and references its private connection string and credentials. The Blueprint uses the additive PostgreSQL baseline. It creates missing tables and indexes, and preserves existing rows. The runtime image runs the Java JAR through start.sh. The health endpoint reads the catalog through HikariCP. Application access follows the existing shared workspace model. Use only disposable inventory in public previews.

## Persistence investigation

The Flask catalog and totals query all active products. The ledger contains all dates by default. The movement chart alone excludes opening entries and covers the current India-local day plus the previous six. An idle workspace can therefore show no bars while stock remains on hand. The Flask startup also chooses a local SQLite file whenever DATABASE_URL is missing and initializes its schema. On an ephemeral host that can present a fresh, empty catalog. Neither behavior establishes which storage the affected production process actually opened. A production incident timestamp and deployment/database telemetry would distinguish them.

The Java process requires an explicit JDBC destination and rejects SQLite on Render. Application startup never runs the legacy demonstration seeder. All stock and ledger writes commit together. Database failures surface as errors. Dashboard totals and reports use all active inventory, and the chart displays its date range. An open dashboard checks for the India-local date change and reloads after midnight or when a suspended tab returns. History supports inclusive date ranges. Stockly has no login or session-owned inventory.

## Verification

Run `mvn test` for SQLite. To include PostgreSQL start a disposable PostgreSQL server on loopback port 55439 with user stockly_test and database postgres. Set `STOCKLY_RUN_LOCAL_PG_TEST=true`. The tests create connection-local tables or unique test schemas. They exercise midnights, reopening storage, reapplying the baseline, concurrent movements, and a forced ledger failure.

The real browser suite expects a disposable Java workspace on http://127.0.0.1:5091. From qa, install its development dependency with npm ci and run npm test. The default browser is installed Microsoft Edge. Set BROWSER_CHANNEL=chrome to use installed Chrome. Browser tests write inventory and history preferences. Use a fresh test database for each run. STOCKLY_PREVIEW_ORIGIN can select the isolated Render preview instead of loopback.

## Audit observations

The existing Singapore Docker service and its isolated PostgreSQL database were provisioned by the approved Blueprint. Its Java health check and real Edge workflows passed. The browser also requested fresh dashboard data when its clock crossed midnight in Asia/Kolkata. This checks the refresh trigger; the controlled Java clock tests independently check which records belong to each date. [Verified preview](https://stockly-java-preview-t41e.onrender.com)

Catalog totals apply to current active products across all creation dates. A product balance is stored on its row. The seven-day chart sums receipts and issues within its window. The unfiltered ledger retains movements from earlier days and archived products. During the prior investigation the production settings page identified Neon and history displayed older entries. To diagnose the reported incident, capture the affected URL and filters, local time, HTTP response, deployment revision and a read-only count from the same database and schema at that time.
