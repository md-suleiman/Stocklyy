package app.stockly;

import java.util.*;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;

// Encapsulates SQL reads for the product catalogue.
@Repository
public class CatalogRepository {

  private final JdbcTemplate db;

  // Spring supplies JdbcTemplate, which binds SQL parameters and maps query results.
  public CatalogRepository(JdbcTemplate db) {
    this.db = db;
  }

  public List<Map<String, Object>> list(
    String search,
    String category,
    String status,
    String sort,
    boolean archived
  ) {
    // Map user-facing sort options to fixed SQL fragments. Only these known
    // fragments are concatenated into SQL; request text is not used as a column name.
    String order = switch (sort) {
      case "name", "name_asc" -> "name ASC";
      case "name_desc" -> "name DESC";
      case "price", "price_low" -> "price ASC";
      case "price_high", "price_desc" -> "price DESC";
      case "quantity", "qty_low" -> "quantity ASC";
      case "qty_high", "quantity_desc" -> "quantity DESC";
      case "oldest", "created_at_asc" -> "created_at ASC";
      default -> "created_at DESC";
    };
    // Add a stock-status condition only for recognized filter values.
    String filter = switch (status) {
      case "low_stock" -> " AND quantity BETWEEN 1 AND reorder_level";
      case "out_of_stock" -> " AND quantity=0";
      case "in_stock" -> " AND quantity>reorder_level";
      default -> "";
    };
    // Escape the user's search as a LIKE substring and normalize case consistently.
    String term = "%" + search.trim().toLowerCase(Locale.ROOT) + "%";
    return db.queryForList(
      "SELECT * FROM products WHERE (is_active=1 OR ?=1) AND (?='' OR category=?) AND (lower(name) LIKE ? OR lower(sku) LIKE ?)" +
        filter +
        " ORDER BY " +
        order +
        ", product_id",
      archived ? 1 : 0,
      category,
      category,
      term,
      term
    );
  }

  // Optional represents zero-or-one result; the stream selects the first matching row.
  public Optional<Map<String, Object>> find(long id) {
    return db
      .queryForList("SELECT * FROM products WHERE product_id=?", id)
      .stream()
      .findFirst();
  }
}
