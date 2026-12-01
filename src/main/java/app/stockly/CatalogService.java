package app.stockly;

import java.time.*;
import java.time.format.DateTimeFormatter;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

@Service
public class CatalogService {

  static final List<String> CATEGORIES = List.of(
    "Electronics",
    "Grocery",
    "Stationery",
    "Clothing",
    "Home & Living",
    "Other"
  );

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

  public CatalogService(JdbcTemplate db, java.time.Clock clock) {
    this.db = db;
    this.clock = clock;
  }

  @Transactional
  public long save(Long id, Input p) {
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
    String sku = p.sku().strip(),
      name = p.name().strip(),
      time = WorkspaceTime.timestamp(clock);
    // Serialize the case-insensitive uniqueness check for concurrent creates and renames.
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
    if (p.quantity() > 0) db.update(
      "INSERT INTO stock_transactions(product_id,transaction_type,quantity,stock_before,stock_after,reason,created_at) VALUES(?,'OPENING',?,0,?,'Opening stock',?)",
      created,
      p.quantity(),
      p.quantity(),
      time
    );
    return created;
  }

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

  private static void requireProduct(int count) {
    if (count == 0) throw new ResponseStatusException(
      HttpStatus.NOT_FOUND,
      "Product not found"
    );
  }
}
