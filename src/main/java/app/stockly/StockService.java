package app.stockly;

import java.time.LocalDateTime;
import java.time.ZoneId;
import java.time.format.DateTimeFormatter;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

@Service
public class StockService {

  private final JdbcTemplate db;
  private final java.time.Clock clock;

  public StockService(JdbcTemplate db, java.time.Clock clock) {
    this.db = db;
    this.clock = clock;
  }

  @Transactional
  public int move(long id, int units, boolean receipt, String reason) {
    return moveAt(id, units, receipt, reason, WorkspaceTime.timestamp(clock));
  }

  // Historical imports run inside their caller's transaction.
  int moveAt(long id, int units, boolean receipt, String reason, String now) {
    if (units <= 0) throw new ResponseStatusException(
      HttpStatus.BAD_REQUEST,
      "Quantity must be positive"
    );
    int delta = receipt ? units : -units;
    // The guarded update locks the row and checks available stock atomically.
    var balances = db.queryForList(
      """
      UPDATE products SET quantity = quantity + ?, updated_at = ?
      WHERE product_id = ? AND is_active = 1 AND quantity BETWEEN ? AND ?
      RETURNING quantity
      """,
      Integer.class,
      delta,
      now,
      id,
      receipt ? 0 : units,
      receipt ? Integer.MAX_VALUE - units : Integer.MAX_VALUE
    );
    if (balances.isEmpty()) throw new ResponseStatusException(
      HttpStatus.CONFLICT,
      "Product unavailable or quantity outside range"
    );
    int after = balances.getFirst();
    db.update(
      """
      INSERT INTO stock_transactions(product_id, transaction_type, quantity, stock_before, stock_after, reason, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?)
      """,
      id,
      receipt ? "STOCK_IN" : "STOCK_OUT",
      units,
      after - delta,
      after,
      reason,
      now
    );
    return after;
  }
}
