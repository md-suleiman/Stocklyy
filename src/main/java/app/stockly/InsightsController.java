package app.stockly;

import java.time.*;
import java.util.*;
import org.springframework.http.*;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

// Read-only reporting APIs and CSV export endpoints live under /api.
@RestController
@RequestMapping("/api")
public class InsightsController {

  private final JdbcTemplate db;
  private final java.time.Clock clock;

  // Injected database access and clock keep queries and date windows consistent.
  public InsightsController(JdbcTemplate db, java.time.Clock clock) {
    this.db = db;
    this.clock = clock;
  }

  // Shared join for ledger rows enriched with product name and SKU.
  private static final String LEDGER =
    "SELECT t.*, p.name, p.sku FROM stock_transactions t JOIN products p ON p.product_id=t.product_id";

  // Aggregate active-product counts, stock value, depleted items, and low stock.
  private Map<String, Object> totals() {
    return db.queryForMap(
      """
      SELECT count(*) AS products, coalesce(sum(quantity),0) AS units,
        coalesce(sum(price*quantity),0) AS value,
        count(CASE WHEN quantity=0 THEN 1 END) AS depleted,
        count(CASE WHEN quantity BETWEEN 1 AND reorder_level THEN 1 END) AS low
      FROM products WHERE is_active=1
      """
    );
  }

  // Products at or below their reorder threshold are surfaced as alerts.
  private List<Map<String, Object>> alerts() {
    return db.queryForList(
      "SELECT * FROM products WHERE is_active=1 AND quantity<=reorder_level ORDER BY quantity,name"
    );
  }

  // GET /api/reports: read-only report summary, alerts, and per-category totals.
  @org.springframework.transaction.annotation.Transactional(readOnly = true)
  @GetMapping("/reports")
  public Map<String, Object> reports() {
    return Map.of(
      "summary",
      totals(),
      "alerts",
      alerts(),
      "categories",
      db.queryForList(
        "SELECT category,count(*) AS products,sum(quantity) AS units,sum(price*quantity) AS value FROM products WHERE is_active=1 GROUP BY category ORDER BY value DESC"
      )
    );
  }

  // GET /api/dashboard: combine current totals with a seven-day movement chart
  // and the six most recent ledger entries.
  @org.springframework.transaction.annotation.Transactional(readOnly = true)
  @GetMapping("/dashboard")
  public Map<String, Object> dashboard() {
    // Build an entry for every day, including days with no stock movements.
    LocalDate end = WorkspaceTime.day(clock),
      start = end.minusDays(6);
    var days = new LinkedHashMap<String, long[]>();
    start
      .datesUntil(end.plusDays(1))
      .forEach(d -> days.put(d.toString(), new long[2]));
    // Aggregate daily stock-in and stock-out units, then fill the matching
    // two-element array: index 0 is received, index 1 is issued.
    db.query(
      """
      SELECT substr(created_at,1,10) AS day,transaction_type,sum(quantity) AS units FROM stock_transactions
      WHERE substr(created_at,1,10) BETWEEN ? AND ? AND transaction_type IN ('STOCK_IN','STOCK_OUT')
      GROUP BY substr(created_at,1,10),transaction_type
      """,
      (org.springframework.jdbc.core.RowCallbackHandler) r -> {
        days.get(r.getString("day"))[
          r.getString("transaction_type").equals("STOCK_IN") ? 0 : 1
        ] = r.getLong("units");
      },
      start.toString(),
      end.toString()
    );
    return Map.of(
      "summary",
      totals(),
      "alerts",
      alerts(),
      "movement",
      days,
      "recent",
      // Normalize the timestamp separator, then break ties by transaction ID.
      db.queryForList(
        LEDGER +
          " ORDER BY replace(t.created_at,'T',' ') DESC,t.transaction_id DESC LIMIT 6"
      )
    );
  }

  // GET /api/transactions: apply optional filters, sorting, and pagination.
  @GetMapping("/transactions")
  public List<Map<String, Object>> transactions(
    @RequestParam(required = false) Long product_id,
    @RequestParam(defaultValue = "") String type,
    @RequestParam(required = false) LocalDate date_from,
    @RequestParam(required = false) LocalDate date_to,
    @RequestParam(defaultValue = "") String search,
    @RequestParam(defaultValue = "DESC") String sort,
    @RequestParam(defaultValue = "1") int page,
    @RequestParam(required = false) Integer page_size
  ) {
    // Validate the date range before constructing the query.
    if (
      date_from != null && date_to != null && date_from.isAfter(date_to)
    ) throw new ResponseStatusException(
      HttpStatus.BAD_REQUEST,
      "Invalid date range"
    );
    // Use bind parameters for values so user input is not inserted into SQL text.
    StringBuilder sql = new StringBuilder(LEDGER + " WHERE 1=1");
    List<Object> args = new ArrayList<>();
    if (product_id != null) {
      sql.append(" AND t.product_id=?");
      args.add(product_id);
    }
    if (!type.isBlank()) {
      sql.append(" AND t.transaction_type=?");
      args.add(type);
    }
    if (date_from != null) {
      sql.append(" AND substr(t.created_at,1,10)>=?");
      args.add(date_from.toString());
    }
    if (date_to != null) {
      sql.append(" AND substr(t.created_at,1,10)<=?");
      args.add(date_to.toString());
    }
    if (!search.isBlank()) {
      // Search product name, SKU, or transaction reason with the same pattern.
      sql.append(
        " AND (lower(p.name) LIKE ? OR lower(p.sku) LIKE ? OR lower(t.reason) LIKE ?)"
      );
      args.addAll(
        Collections.nCopies(3, "%" + search.toLowerCase(Locale.ROOT) + "%")
      );
    }
    // User input selects only ascending or descending order; all other values default
    // to descending, avoiding direct insertion of arbitrary SQL sort text.
    String order =
      sort.equalsIgnoreCase("ASC") || sort.equalsIgnoreCase("oldest")
        ? " ASC"
        : " DESC";
    sql.append(" ORDER BY replace(t.created_at,'T',' ')").append(order)
      .append(",t.transaction_id").append(order);
    // Pagination requires positive values; requesting a later page also requires
    // an explicit page size so the offset can be calculated.
    if (page < 1 || (page_size != null && page_size < 1) || (page > 1 && page_size == null))
      throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Choose a positive page and page size");
    if (page_size != null) {
      sql.append(" LIMIT ? OFFSET ?");
      args.add(page_size);
      args.add((long) (page - 1) * page_size);
    }
    // Convert the collected parameters to the Object[] expected by JdbcTemplate.
    return db.queryForList(sql.toString(), args.toArray());
  }

  // GET /api/reports/export/{kind}: select one supported CSV data set.
  @GetMapping("/reports/export/{kind}")
  public ResponseEntity<String> export(@PathVariable String kind) {
    // The path chooses between fixed queries; unknown export types return HTTP 404.
    String query = switch (kind) {
      case "products" -> """
      SELECT product_id AS "Product ID", sku AS "Product Code (SKU)", name AS "Name",
             category AS "Category", price AS "Price", quantity AS "Quantity", reorder_level AS "Reorder Level",
             CASE WHEN is_active=1 THEN 'Active' ELSE 'Archived' END AS "Status",
             CASE WHEN quantity=0 THEN 'Out Of Stock' WHEN quantity<=reorder_level THEN 'Low Stock' ELSE 'In Stock' END AS "Stock Status",
             created_at AS "Created", updated_at AS "Updated"
      FROM products ORDER BY created_at DESC, product_id DESC
      """;
      case "transactions" -> """
      SELECT t.transaction_id AS "Transaction ID", t.created_at AS "Date", p.name AS "Product", p.sku AS "SKU",
             t.transaction_type AS "Type", t.quantity AS "Quantity", t.stock_before AS "Stock Before",
             t.stock_after AS "Stock After", t.reason AS "Reason"
      FROM stock_transactions t JOIN products p ON t.product_id=p.product_id
      ORDER BY replace(t.created_at,'T',' ') DESC,t.transaction_id DESC
      """;
      default -> throw new ResponseStatusException(
        HttpStatus.NOT_FOUND,
        "Unknown export"
      );
    };
    // ResultSetExtractor processes the whole result so it can build one CSV string.
    String csv = db.query(
      query,
      (org.springframework.jdbc.core.ResultSetExtractor<String>) rs -> {
        // Column labels become the first CSV row.
        var meta = rs.getMetaData();
        var result = new StringBuilder();
        var cells = new ArrayList<String>();
        for (int i = 1; i <= meta.getColumnCount(); i++) cells.add(
          meta.getColumnLabel(i)
        );
        result.append(String.join(",", cells)).append("\r\n");
        while (rs.next()) {
          cells.clear();
          for (int i = 1; i <= meta.getColumnCount(); i++) {
            String s = Objects.toString(rs.getObject(i), "");
            // Prefix formula-like cell values to reduce spreadsheet formula injection risk.
            if (s.stripLeading().matches("(?s)^[=+@-].*")) s = "'" + s;
            // Quote each cell and double embedded quotes per CSV escaping rules.
            cells.add("\"" + s.replace("\"", "\"\"") + "\"");
          }
          result.append(String.join(",", cells)).append("\r\n");
        }
        return result.toString();
      }
    );
    // Return CSV with a download filename and UTF-8 content type.
    return ResponseEntity.ok()
      .header(
        "Content-Disposition",
        "attachment; filename=stockly_" + kind + ".csv"
      )
      .contentType(MediaType.parseMediaType("text/csv;charset=UTF-8"))
      .body(csv);
  }
}
