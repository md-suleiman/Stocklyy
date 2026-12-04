package app.stockly;

import static org.junit.jupiter.api.Assertions.*;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.dao.DataAccessException;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.web.server.ResponseStatusException;

@SpringBootTest(
  properties = {
    "spring.datasource.url=jdbc:sqlite::memory:",
    "spring.datasource.hikari.maximum-pool-size=1",
  }
)
// Focused integration test for stock validation, audit rows and transaction rollback.
class StockServiceTest {

  // The test checks persisted product quantity and ledger contents directly.
  @Autowired
  JdbcTemplate db;

  // Spring provides the same stock service used by production requests.
  @Autowired
  StockService service;

  // Verify that movement records have correct balances and failures leave no partial writes.
  @Test
  void recordsBalancesAndRollsBackOnLedgerFailure() {
    db.execute(
      "CREATE TABLE products(product_id INTEGER PRIMARY KEY, quantity INTEGER, updated_at TEXT, is_active INTEGER)"
    );
    db.execute(
      "CREATE TABLE stock_transactions(product_id INTEGER, transaction_type TEXT, quantity INTEGER, stock_before INTEGER, stock_after INTEGER, reason TEXT, created_at TEXT)"
    );
    db.update("INSERT INTO products VALUES (1, 5, '', 1)");
    assertEquals(8, service.move(1, 3, true, "receipt"));
    assertEquals(2, service.move(1, 6, false, "issue"));
    assertEquals(
      1,
      db.queryForObject(
        "SELECT count(*) FROM stock_transactions WHERE transaction_type='STOCK_OUT' AND stock_before=8 AND stock_after=2",
        Integer.class
      )
    );
    // Requests exceeding stock or using zero units must be rejected.
    assertThrows(ResponseStatusException.class, () ->
      service.move(1, 3, false, "insufficient")
    );
    assertThrows(ResponseStatusException.class, () ->
      service.move(1, 0, true, "zero")
    );
    // Force ledger insertion to fail, then confirm the quantity update rolls back too.
    db.execute(
      "CREATE TRIGGER fail_ledger BEFORE INSERT ON stock_transactions BEGIN SELECT RAISE(ABORT,'ledger unavailable'); END"
    );
    assertThrows(DataAccessException.class, () ->
      service.move(1, 9, true, "rollback")
    );
    assertEquals(
      2,
      db.queryForObject(
        "SELECT quantity FROM products WHERE product_id=1",
        Integer.class
      )
    );
    assertEquals(
      2,
      db.queryForObject(
        "SELECT count(*) FROM stock_transactions",
        Integer.class
      )
    );
  }
}
