package app.stockly;

import java.util.Map;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.web.bind.annotation.*;

// HTTP adapter for stock movement requests and the basic health check.
@RestController
public class StockController {

  private final StockService stock;
  private final JdbcTemplate db;

  // Dependencies are supplied by Spring rather than created inside the controller.
  public StockController(StockService stock, JdbcTemplate db) {
    this.stock = stock;
    this.db = db;
  }

  // Request-body shape for stock in/out: product ID, units, and an audit reason.
  public record Movement(long productId, int quantity, String reason) {}

  // POST /api/stock/in increases stock and returns the resulting balance.
  @PostMapping("/api/stock/in")
  public Map<String, Integer> receive(@RequestBody Movement m) {
    return Map.of(
      "quantity",
      stock.move(m.productId(), m.quantity(), true, m.reason())
    );
  }

  // POST /api/stock/out decreases stock; StockService checks availability.
  @PostMapping("/api/stock/out")
  public Map<String, Integer> issue(@RequestBody Movement m) {
    return Map.of(
      "quantity",
      stock.move(m.productId(), m.quantity(), false, m.reason())
    );
  }

  // GET /health checks database connectivity before reporting the app as UP.
  @GetMapping("/health")
  public Map<String, String> health() {
    db.queryForObject(
      "SELECT count(*) FROM (SELECT product_id FROM products LIMIT 1) probe",
      Integer.class
    );
    return Map.of("status", "UP");
  }
}
