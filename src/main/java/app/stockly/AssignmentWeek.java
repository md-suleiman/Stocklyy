package app.stockly;

import java.time.LocalDate;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

/** One-time historical demonstration for the existing Stocklyy assignment service. */
@Component
@ConditionalOnProperty(name = "RENDER_SERVICE_ID", havingValue = "srv-dc6oi4tg1s2s73d91l5g")
class AssignmentWeek implements ApplicationRunner {
  private final JdbcTemplate db;
  private final StockService stock;

  AssignmentWeek(JdbcTemplate db, StockService stock) {
    this.db = db;
    this.stock = stock;
  }

  @Override
  @Transactional
  public void run(ApplicationArguments args) {
    if (!"stockly_preview_db_t41e".equals(db.queryForObject("SELECT current_database()", String.class)))
      throw new IllegalStateException("Unexpected assignment database");
    int claimed = db.update("""
      INSERT INTO app_metadata(key,value) VALUES ('sample_week_2026_11_26','1')
      ON CONFLICT(key) DO NOTHING
      """);
    if (claimed == 0) return;

    long id = db.queryForObject("""
      SELECT product_id FROM products WHERE sku='STA-NOT-008' AND is_active=1 AND quantity=24
      FOR UPDATE
      """, Long.class);
    var last = db.queryForMap("""
      SELECT created_at, stock_after FROM stock_transactions WHERE product_id=?
      ORDER BY replace(created_at,'T',' ') DESC, transaction_id DESC LIMIT 1
      """, id);
    if (((Number)last.get("stock_after")).intValue() != 24 ||
        last.get("created_at").toString().compareTo("2026-11-26") >= 0)
      throw new IllegalStateException("Notebook ledger has changed since the verified export");

    int[] received = {6, 4, 8, 3, 5, 7, 2};
    int[] issued = {3, 7, 4, 6, 4, 5, 6};
    int balance = 24;
    for (int day = 0; day < received.length; day++) {
      LocalDate date = LocalDate.of(2026, 11, 26).plusDays(day);
      stock.moveAt(id, received[day], true, "Assignment sample: stationery delivery", date + " 09:00:00");
      balance = stock.moveAt(id, issued[day], false, "Assignment sample: notebook issue", date + " 12:00:00");
    }
    if (balance != 24) throw new IllegalStateException("Sample movements must balance");
  }
}
