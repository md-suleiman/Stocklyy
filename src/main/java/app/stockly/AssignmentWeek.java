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
// Spring creates this runner only when the configured Render service ID matches.
@ConditionalOnProperty(name = "RENDER_SERVICE_ID", havingValue = "srv-dc6oi4tg1s2s73d91l5g")
class AssignmentWeek implements ApplicationRunner {
  // The seven sample days begin here; parallel reason arrays use the same day index.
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

  // Spring injects the database helper and the service that applies stock movements.
  AssignmentWeek(JdbcTemplate db, StockService stock) {
    this.db = db;
    this.stock = stock;
  }

  @Override
  // ApplicationRunner.run is called once during startup; the transaction groups
  // the checks, one-time claim, and sample ledger changes into one unit of work.
  @Transactional
  public void run(ApplicationArguments args) {
    // Refuse to write unless the connection points to the specifically expected database.
    if (!"stockly_preview_db_t41e".equals(db.queryForObject("SELECT current_database()", String.class)))
      throw new IllegalStateException("Unexpected assignment database");

    // Bring descriptions from an earlier version into line before creating new entries.
    updateLegacyDescriptions(db);

    // Claim this sample run once. The unique key and ON CONFLICT make repeated
    // application starts harmless; zero updated rows means another run already claimed it.
    int claimed = db.update("""
      INSERT INTO app_metadata(key,value) VALUES ('sample_week_2026_11_26','1')
      ON CONFLICT(key) DO NOTHING
      """);
    if (claimed == 0) return;

    // Lock the expected product row and require its known starting quantity.
    long id = db.queryForObject("""
      SELECT product_id FROM products WHERE sku='STA-NOT-008' AND is_active=1 AND quantity=24
      FOR UPDATE
      """, Long.class);

    // Verify the ledger agrees with the expected opening balance and predates the sample week.
    var last = db.queryForMap("""
      SELECT created_at, stock_after FROM stock_transactions WHERE product_id=?
      ORDER BY replace(created_at,'T',' ') DESC, transaction_id DESC LIMIT 1
      """, id);
    if (((Number)last.get("stock_after")).intValue() != 24 ||
        last.get("created_at").toString().compareTo("2026-11-26") >= 0)
      throw new IllegalStateException("Notebook ledger has changed since the verified export");

    // Matching positions describe each day's incoming and outgoing notebook units.
    int[] received = {6, 4, 8, 3, 5, 7, 2};
    int[] issued = {3, 7, 4, 6, 4, 5, 6};
    int balance = 24;
    for (int day = 0; day < received.length; day++) {
      LocalDate date = MOVEMENT_START.plusDays(day);
      // Record receipts in the morning, then issue stock at midday; moveAt returns
      // the resulting balance after each operation.
      stock.moveAt(id, received[day], true, RECEIPT_REASONS[day], date + " 09:00:00");
      balance = stock.moveAt(id, issued[day], false, ISSUE_REASONS[day], date + " 12:00:00");
    }
    // This final check ensures the sample week has no net change in stock.
    if (balance != 24) throw new IllegalStateException("Sample movements must balance");
  }

  // Replaces generic descriptions written by an earlier sample-data version.
  static int updateLegacyDescriptions(JdbcTemplate db) {
    // Restrict changes to this product, the sample-week date range, and the exact
    // legacy descriptions so unrelated transaction history is left untouched.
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
      // Convert the transaction date to a zero-based array index (day 0 is the start date).
      LocalDate date = LocalDate.parse(row.get("created_at").toString().substring(0, 10));
      int day = Math.toIntExact(date.toEpochDay() - MOVEMENT_START.toEpochDay());
      String type = row.get("transaction_type").toString();
      String oldReason = row.get("reason").toString();
      // Choose the new description based on the direction of the stock movement.
      String reason = switch (type) {
        case "STOCK_IN" -> RECEIPT_REASONS[day];
        case "STOCK_OUT" -> ISSUE_REASONS[day];
        default -> throw new IllegalStateException("Unexpected legacy transaction type: " + type);
      };
      // Bind values as SQL parameters; also require the old reason to still match,
      // guarding against an unexpected concurrent change.
      int updated = db.update(
        "UPDATE stock_transactions SET reason=? WHERE transaction_id=? AND reason=?",
        reason,
        row.get("transaction_id"),
        oldReason
      );
      // Exactly one row should have been updated for each selected transaction.
      if (updated != 1) throw new IllegalStateException("Legacy transaction description changed during update");
    }
    // Report how many legacy rows were examined and updated.
    return rows.size();
  }
}
