package app.stockly;

import java.util.*;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;

@Repository
public class CatalogRepository {

  private final JdbcTemplate db;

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
    String filter = switch (status) {
      case "low_stock" -> " AND quantity BETWEEN 1 AND reorder_level";
      case "out_of_stock" -> " AND quantity=0";
      case "in_stock" -> " AND quantity>reorder_level";
      default -> "";
    };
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

  public Optional<Map<String, Object>> find(long id) {
    return db
      .queryForList("SELECT * FROM products WHERE product_id=?", id)
      .stream()
      .findFirst();
  }
}
