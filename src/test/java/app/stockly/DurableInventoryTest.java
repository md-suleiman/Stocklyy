package app.stockly;

import static org.junit.jupiter.api.Assertions.*;

import java.nio.file.Files;
import java.nio.file.Path;
import java.time.Clock;
import java.time.Instant;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.*;
import javax.sql.DataSource;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.condition.EnabledIfEnvironmentVariable;
import org.junit.jupiter.api.io.TempDir;
import org.springframework.dao.DataAccessException;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.datasource.DataSourceTransactionManager;
import org.springframework.jdbc.datasource.DriverManagerDataSource;
import org.springframework.transaction.support.TransactionTemplate;

// Integration tests for persistence, ordering, reporting and concurrent stock movements.
class DurableInventoryTest {

  // Keep the SQLite database files isolated and automatically cleaned after each test.
  @TempDir
  Path dir;

  // SQLite data should remain available after a second connection is opened.
  @Test
  void sqliteAcrossRestarts() throws Exception {
    exercise("jdbc:sqlite:" + dir.resolve("workspace.db"), false);
  }

  // This optional test runs only when a local PostgreSQL test database is explicitly enabled.
  @Test
  @EnabledIfEnvironmentVariable(
    named = "STOCKLY_RUN_LOCAL_PG_TEST",
    matches = "true"
  )
  void postgresAcrossRestarts() throws Exception {
    exercise("jdbc:postgresql://127.0.0.1:55439/postgres", true);
  }

  // Shared scenario verifies the same inventory rules against either database engine.
  private void exercise(String url, boolean postgres) throws Exception {
    // Give each PostgreSQL test its own schema to avoid sharing test tables.
    String schema = "test_" + UUID.randomUUID().toString().replace("-", "");
    DriverManagerDataSource admin = new DriverManagerDataSource(
      url,
      postgres ? "stockly_test" : "",
      ""
    );
    if (postgres) new JdbcTemplate(admin).execute("CREATE SCHEMA " + schema);
    String isolated = postgres ? url + "?currentSchema=" + schema : url;
    try {
      // Apply the schema and create initial product and movement records.
      var first = connection(isolated, postgres);
      String baseline = Files.readString(
        Path.of(
          "src/main/resources/db",
          postgres ? "V1__postgresql.sql" : "V1__sqlite.sql"
        )
      );
      applyBaseline(first, baseline);
      Clock before = clock("2026-11-29T18:29:59Z");
      var catalog = new CatalogService(new JdbcTemplate(first), before);
      var tx = new TransactionTemplate(new DataSourceTransactionManager(first));
      long id = tx.execute(s ->
        catalog.save(
          null,
          new CatalogService.Input("Cable", "C", "Other", 4.0, 5, 2)
        )
      );
      tx.execute(s ->
        new StockService(new JdbcTemplate(first), before).move(
          id,
          2,
          true,
          "yesterday"
        )
      );

      // Reopen the database as if the app restarted, then check saved data and reports.
      var reopened = connection(isolated, postgres);
      applyBaseline(reopened, baseline);
      var db = new JdbcTemplate(reopened);
      var next = clock("2026-11-29T18:30:00Z");
      var service = new StockService(db, next);
      var writes = new TransactionTemplate(
        new DataSourceTransactionManager(reopened)
      );
      assertEquals(
        6,
        (int) writes.execute(s -> service.move(id, 1, false, "today"))
      );
      var insights = new InsightsController(db, next);
      var chart = (Map<?, ?>) insights.dashboard().get("movement");
      assertArrayEquals(new long[] { 2, 0 }, (long[]) chart.get("2026-11-29"));
      assertArrayEquals(new long[] { 0, 1 }, (long[]) chart.get("2026-11-30"));
      var later = new InsightsController(db, clock("2027-01-01T00:00:00Z"));
      assertEquals(3, later.transactions(id, "", null, null, "", "ASC", 1, null).size());
      assertEquals(
        2,
        later
          .transactions(
            id,
            "",
            java.time.LocalDate.parse("2026-11-29"),
            java.time.LocalDate.parse("2026-11-29"),
            "",
            "ASC", 1, null
          )
          .size()
      );
      assertEquals(
        24.0,
        (
          (Number) ((Map<?, ?>) later.reports().get("summary")).get("value")
        ).doubleValue()
      );

      // Start a receipt and issue together to exercise the guarded atomic stock update.
      try (var workers = Executors.newFixedThreadPool(2)) {
        var start = new CountDownLatch(1);
        Callable<Integer> receive = () -> {
          start.await();
          return writes.execute(s -> service.move(id, 4, true, "receipt"));
        };
        Callable<Integer> issue = () -> {
          start.await();
          return writes.execute(s -> service.move(id, 3, false, "issue"));
        };
        var credit = workers.submit(receive);
        var debit = workers.submit(issue);
        start.countDown();
        credit.get(10, TimeUnit.SECONDS);
        debit.get(10, TimeUnit.SECONDS);
      }
      assertEquals(
        7,
        db.queryForObject("SELECT quantity FROM products", Integer.class)
      );
      // Each ledger row must continue from the balance left by the previous row.
      int balance = 0;
      for (var entry : later.transactions(id, "", null, null, "", "ASC", 1, null)) {
        assertEquals(balance, ((Number) entry.get("stock_before")).intValue());
        balance = ((Number) entry.get("stock_after")).intValue();
      }
      assertEquals(7, balance);
      // A unique index over the test ledger forces the second identical reason to fail.
      db.execute(
        "CREATE UNIQUE INDEX test_reason ON stock_transactions(reason)"
      );
      assertThrows(DataAccessException.class, () ->
        writes.execute(s -> service.move(id, 8, true, "receipt"))
      );
      assertEquals(
        7,
        db.queryForObject("SELECT quantity FROM products", Integer.class)
      );
      assertEquals(
        5,
        db.queryForObject(
          "SELECT count(*) FROM stock_transactions",
          Integer.class
        )
      );
    } finally {
      if (postgres) new JdbcTemplate(admin).execute(
        "DROP SCHEMA " + schema + " CASCADE"
      );
    }
  }

  private static Clock clock(String iso) {
    return Clock.fixed(Instant.parse(iso), WorkspaceTime.ZONE);
  }

  private static DriverManagerDataSource connection(
    String url,
    boolean postgres
  ) {
    return new DriverManagerDataSource(url, postgres ? "stockly_test" : "", "");
  }

  private static void applyBaseline(DataSource ds, String baseline) {
    var db = new JdbcTemplate(ds);
    for (String sql : baseline.split(";")) if (!sql.isBlank()) db.execute(sql);
  }
}
