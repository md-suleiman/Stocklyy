package app.stockly;

import static org.junit.jupiter.api.Assertions.*;

import java.nio.file.Path;
import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.datasource.DriverManagerDataSource;

// Unit test for the one-time legacy transaction-description migration.
class AssignmentWeekTest {
  // JUnit creates a separate temporary directory so the test database is isolated.
  @TempDir
  Path directory;

  // Verify that only intended note text changes and that a second migration is harmless.
  @Test
  void replacesOnlyLegacyDescriptionsWithoutChangingLedgerData() {
    // Use a file-backed SQLite database to exercise real JDBC queries and updates.
    var dataSource = new DriverManagerDataSource(
      "jdbc:sqlite:" + directory.resolve("transactions.db"),
      "",
      ""
    );
    var db = new JdbcTemplate(dataSource);
    db.execute("CREATE TABLE products(product_id INTEGER PRIMARY KEY, sku TEXT NOT NULL)");
    db.execute("""
      CREATE TABLE stock_transactions(
        transaction_id INTEGER PRIMARY KEY, product_id INTEGER NOT NULL,
        transaction_type TEXT NOT NULL, quantity INTEGER NOT NULL,
        stock_before INTEGER NOT NULL, stock_after INTEGER NOT NULL,
        reason TEXT, created_at TEXT NOT NULL)
      """);
    db.update("INSERT INTO products VALUES (4, 'STA-NOT-008')");

    // Set up a representative week of receipts and issues with a known running balance.
    int[] received = {6, 4, 8, 3, 5, 7, 2};
    int[] issued = {3, 7, 4, 6, 4, 5, 6};
    int balance = 24;
    int transactionId = 1;
    for (int day = 0; day < received.length; day++) {
      String date = java.time.LocalDate.of(2026, 11, 26).plusDays(day).toString();
      db.update(
        "INSERT INTO stock_transactions VALUES (?, 4, 'STOCK_IN', ?, ?, ?, ?, ?)",
        transactionId++,
        received[day],
        balance,
        balance + received[day],
        "Assignment sample: stationery delivery",
        date + " 09:00:00"
      );
      balance += received[day];
      db.update(
        "INSERT INTO stock_transactions VALUES (?, 4, 'STOCK_OUT', ?, ?, ?, ?, ?)",
        transactionId++,
        issued[day],
        balance,
        balance - issued[day],
        "Assignment sample: notebook issue",
        date + " 12:00:00"
      );
      balance -= issued[day];
    }
    db.update(
      "INSERT INTO stock_transactions VALUES (15, 4, 'STOCK_IN', 1, 24, 25, 'Routine stock adjustment', '2026-12-03 09:00:00')"
    );
    // Capture all non-description ledger fields to prove the migration preserves them.
    List<Map<String, Object>> ledgerBefore = ledgerWithoutReasons(db);

    // First call updates all 14 legacy notes; the repeat finds no matching old notes.
    assertEquals(14, AssignmentWeek.updateLegacyDescriptions(db));
    assertEquals(0, AssignmentWeek.updateLegacyDescriptions(db));

    List<Map<String, Object>> ledgerAfter = ledgerWithoutReasons(db);
    assertEquals(ledgerBefore, ledgerAfter);
    assertEquals(15, db.queryForObject("SELECT count(*) FROM stock_transactions", Integer.class));

    var migrated = db.queryForList("""
      SELECT t.transaction_type, t.reason FROM stock_transactions t
      WHERE t.transaction_id<=14 ORDER BY t.transaction_id
      """);
    assertEquals(14, migrated.size());
    assertEquals(14L, migrated.stream().map(row -> row.get("reason")).distinct().count());
    // Each updated reason should sound like a real movement, not test or demo data.
    for (Map<String, Object> row : migrated) {
      String reason = row.get("reason").toString().toLowerCase();
      assertFalse(reason.matches(".*(assignment|sample|demo|test|qa|development|seed).*"));
      if ("STOCK_IN".equals(row.get("transaction_type"))) {
        assertTrue(reason.matches(".*(supplier|purchase|replenishment|received).*"));
      } else {
        assertTrue(reason.matches(".*(issue|issued|fulfilled|operations|department|use).*"));
      }
    }
    assertEquals(
      "Routine stock adjustment",
      db.queryForObject("SELECT reason FROM stock_transactions WHERE transaction_id=15", String.class)
    );
  }

  // Read ledger columns except reason so equality checks focus on preserved transaction data.
  private static List<Map<String, Object>> ledgerWithoutReasons(JdbcTemplate db) {
    return db.queryForList("""
      SELECT transaction_id, product_id, transaction_type, quantity,
             stock_before, stock_after, created_at
      FROM stock_transactions ORDER BY transaction_id
      """);
  }
}
