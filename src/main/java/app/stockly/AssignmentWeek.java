package app.stockly;

import java.time.LocalDate;
import java.util.List;
import java.util.Map;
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
  private static final LocalDate MOVEMENT_START = LocalDate.of(2026, 11, 26);
  private static final String[] RECEIPT_REASONS = {
    "Supplier delivery of A4 notebooks",
    "Scheduled notebook stock replenishment",
    "Purchase order receipt for A4 notebooks",
    "Weekly stationery replenishment",
    "Supplier shipment received",
    "Notebook inventory replenishment",
    "Regular supplier delivery",
  };
  private static final String[] ISSUE_REASONS = {
    "Notebooks issued for office operations",
    "Internal stationery request fulfilled",
    "Notebook stock issued to department",
    "Routine operational stationery issue",
    "Notebooks allocated for daily use",
    "Internal-use inventory issue",
    "Stationery issued to operations",
  };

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
    updateLegacyDescriptions(db);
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
      LocalDate date = MOVEMENT_START.plusDays(day);
      stock.moveAt(id, received[day], true, RECEIPT_REASONS[day], date + " 09:00:00");
      balance = stock.moveAt(id, issued[day], false, ISSUE_REASONS[day], date + " 12:00:00");
    }
    if (balance != 24) throw new IllegalStateException("Sample movements must balance");
  }

  static int updateLegacyDescriptions(JdbcTemplate db) {
    List<Map<String, Object>> rows = db.queryForList("""
      SELECT t.transaction_id, t.transaction_type, t.reason, t.created_at
      FROM stock_transactions t JOIN products p ON p.product_id=t.product_id
      WHERE p.sku='STA-NOT-008'
        AND t.created_at>=? AND t.created_at<?
        AND ((t.transaction_type='STOCK_IN' AND t.reason='Assignment sample: stationery delivery')
          OR (t.transaction_type='STOCK_OUT' AND t.reason='Assignment sample: notebook issue'))
      ORDER BY t.created_at, t.transaction_id
      """, MOVEMENT_START.toString(), MOVEMENT_START.plusDays(7).toString());
    for (Map<String, Object> row : rows) {
      LocalDate date = LocalDate.parse(row.get("created_at").toString().substring(0, 10));
      int day = Math.toIntExact(date.toEpochDay() - MOVEMENT_START.toEpochDay());
      String type = row.get("transaction_type").toString();
      String oldReason = row.get("reason").toString();
      String reason = switch (type) {
        case "STOCK_IN" -> RECEIPT_REASONS[day];
        case "STOCK_OUT" -> ISSUE_REASONS[day];
        default -> throw new IllegalStateException("Unexpected legacy transaction type: " + type);
      };
      int updated = db.update(
        "UPDATE stock_transactions SET reason=? WHERE transaction_id=? AND reason=?",
        reason,
        row.get("transaction_id"),
        oldReason
      );
      if (updated != 1) throw new IllegalStateException("Legacy transaction description changed during update");
    }
    return rows.size();
  }
}
