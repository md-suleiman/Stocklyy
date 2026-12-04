package app.stockly;

import java.time.*;
import java.time.format.DateTimeFormatter;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

// Contains product-write rules and coordinates the related database operations.
@Service
public class CatalogService {

  // Categories accepted by validation and shared with the settings response.
  static final List<String> CATEGORIES = List.of(
    "Electronics",
    "Grocery",
    "Stationery",
    "Clothing",
    "Home & Living",
    "Other"
  );

  // Java record: immutable request data with generated accessors such as name().
  public record Input(
    String name,
    String sku,
    String category,
    Double price,
    int quantity,
    int reorder_level
  ) {}

  private final JdbcTemplate db;
  private final java.time.Clock clock;

  // Spring injects the database helper and the app's configured clock.
  public CatalogService(JdbcTemplate db, java.time.Clock clock) {
    this.db = db;
    this.clock = clock;
  }

  // A null ID means create; a non-null ID means update. The transaction keeps
  // product and opening-ledger writes together if either operation fails.
  @Transactional
  public long save(Long id, Input p) {
    // Reject invalid fields before making database changes. New products may have
    // an opening quantity, while edits leave stock changes to the stock workflow.
    if (
      p.name() == null ||
      p.name().isBlank() ||
      p.name().strip().length() > 200 ||
      p.sku() == null ||
      p.sku().isBlank() ||
      p.sku().strip().length() > 50 ||
      p.category() == null ||
      !CATEGORIES.contains(p.category()) ||
      p.price() == null ||
      !Double.isFinite(p.price()) ||
      p.price() < 0 ||
      (id == null && p.quantity() < 0) ||
      p.reorder_level() < 0
    ) throw new ResponseStatusException(
      HttpStatus.BAD_REQUEST,
      "Check name, SKU, category, price and stock levels"
    );
    // Trim user-entered identifiers and use one consistent timestamp for this save.
    String sku = p.sku().strip(),
      name = p.name().strip(),
      time = WorkspaceTime.timestamp(clock);

    // Serialize the case-insensitive uniqueness check for concurrent creates and renames.
    // PostgreSQL advisory locks coordinate requests for the same normalized SKU.
    boolean postgres = db.execute(
      (org.springframework.jdbc.core.ConnectionCallback<Boolean>) c ->
        c.getMetaData().getDatabaseProductName().equals("PostgreSQL")
    );
    if (postgres) {
      db.query(
        "SELECT pg_advisory_xact_lock(hashtext(upper(?)))",
        (org.springframework.jdbc.core.RowCallbackHandler) row -> {},
        sku
      );
    } else {
      db.update("UPDATE products SET sku=sku WHERE 1=0");
    }
    // Exclude the current product during an edit; -1 ensures a create matches none.
    if (
      db.queryForObject(
        "SELECT count(*) FROM products WHERE upper(sku)=upper(?) AND product_id<>?",
        Integer.class,
        sku,
        id == null ? -1 : id
      ) > 0
    ) throw new ResponseStatusException(
      HttpStatus.CONFLICT,
      "SKU already in use"
    );
    if (id != null) {
      // Update descriptive fields only; stock is changed through StockService.
      requireProduct(
        db.update(
          "UPDATE products SET name=?,sku=?,category=?,price=?,reorder_level=?,updated_at=? WHERE product_id=?",
          name,
          sku,
          p.category(),
          p.price(),
          p.reorder_level(),
          time,
          id
        )
      );
      return id;
    }
    // Insert a new active product and retrieve its generated primary key.
    long created = db.queryForObject(
      "INSERT INTO products(name,sku,category,price,quantity,reorder_level,is_active,created_at,updated_at) VALUES(?,?,?,?,?,?,1,?,?) RETURNING product_id",
      Long.class,
      name,
      sku,
      p.category(),
      p.price(),
      p.quantity(),
      p.reorder_level(),
      time,
      time
    );
    // Opening stock is also entered in the transaction ledger so the initial
    // balance has a recorded source, just like later stock movements.
    if (p.quantity() > 0) db.update(
      "INSERT INTO stock_transactions(product_id,transaction_type,quantity,stock_before,stock_after,reason,created_at) VALUES(?,'OPENING',?,0,?,'Opening stock',?)",
      created,
      p.quantity(),
      p.quantity(),
      time
    );
    return created;
  }

  // Toggle active status for archive/restore; requireProduct reports a missing ID.
  public void active(long id, boolean active) {
    requireProduct(
      db.update(
        "UPDATE products SET is_active=?,updated_at=? WHERE product_id=?",
        active ? 1 : 0,
        WorkspaceTime.timestamp(clock),
        id
      )
    );
  }

  // JdbcTemplate update methods return affected-row count; zero means no such product.
  private static void requireProduct(int count) {
    if (count == 0) throw new ResponseStatusException(
      HttpStatus.NOT_FOUND,
      "Product not found"
    );
  }
}
