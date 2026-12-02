package app.stockly;

import java.time.*;
import java.util.*;
import org.springframework.http.*;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

@RestController
@RequestMapping("/api")
public class InsightsController {

  private final JdbcTemplate db;
  private final java.time.Clock clock;

  public InsightsController(JdbcTemplate db, java.time.Clock clock) {
    this.db = db;
    this.clock = clock;
  }

  private static final String LEDGER =
    "SELECT t.*, p.name, p.sku FROM stock_transactions t JOIN products p ON p.product_id=t.product_id";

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

  private List<Map<String, Object>> alerts() {
    return db.queryForList(
      "SELECT * FROM products WHERE is_active=1 AND quantity<=reorder_level ORDER BY quantity,name"
    );
  }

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

  @org.springframework.transaction.annotation.Transactional(readOnly = true)
  @GetMapping("/dashboard")
  public Map<String, Object> dashboard() {
    LocalDate end = WorkspaceTime.day(clock),
      start = end.minusDays(6);
    var days = new LinkedHashMap<String, long[]>();
    start
      .datesUntil(end.plusDays(1))
      .forEach(d -> days.put(d.toString(), new long[2]));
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
      db.queryForList(
        LEDGER +
          " ORDER BY replace(t.created_at,'T',' ') DESC,t.transaction_id DESC LIMIT 6"
      )
    );
  }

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
    if (
      date_from != null && date_to != null && date_from.isAfter(date_to)
    ) throw new ResponseStatusException(
      HttpStatus.BAD_REQUEST,
      "Invalid date range"
    );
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
      sql.append(
        " AND (lower(p.name) LIKE ? OR lower(p.sku) LIKE ? OR lower(t.reason) LIKE ?)"
      );
      args.addAll(
        Collections.nCopies(3, "%" + search.toLowerCase(Locale.ROOT) + "%")
      );
    }
    String order =
      sort.equalsIgnoreCase("ASC") || sort.equalsIgnoreCase("oldest")
        ? " ASC"
        : " DESC";
    sql.append(" ORDER BY replace(t.created_at,'T',' ')").append(order)
      .append(",t.transaction_id").append(order);
    if (page < 1 || (page_size != null && page_size < 1) || (page > 1 && page_size == null))
      throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Choose a positive page and page size");
    if (page_size != null) {
      sql.append(" LIMIT ? OFFSET ?");
      args.add(page_size);
      args.add((long) (page - 1) * page_size);
    }
    return db.queryForList(sql.toString(), args.toArray());
  }

  @GetMapping("/reports/export/{kind}")
  public ResponseEntity<String> export(@PathVariable String kind) {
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
    String csv = db.query(
      query,
      (org.springframework.jdbc.core.ResultSetExtractor<String>) rs -> {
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
            if (s.stripLeading().matches("(?s)^[=+@-].*")) s = "'" + s;
            cells.add("\"" + s.replace("\"", "\"\"") + "\"");
          }
          result.append(String.join(",", cells)).append("\r\n");
        }
        return result.toString();
      }
    );
    return ResponseEntity.ok()
      .header(
        "Content-Disposition",
        "attachment; filename=stockly_" + kind + ".csv"
      )
      .contentType(MediaType.parseMediaType("text/csv;charset=UTF-8"))
      .body(csv);
  }
}
