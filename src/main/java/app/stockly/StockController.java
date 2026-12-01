package app.stockly;

import java.util.Map;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.web.bind.annotation.*;

@RestController
public class StockController {

  private final StockService stock;
  private final JdbcTemplate db;

  public StockController(StockService stock, JdbcTemplate db) {
    this.stock = stock;
    this.db = db;
  }

  public record Movement(long productId, int quantity, String reason) {}

  @PostMapping("/api/stock/in")
  public Map<String, Integer> receive(@RequestBody Movement m) {
    return Map.of(
      "quantity",
      stock.move(m.productId(), m.quantity(), true, m.reason())
    );
  }

  @PostMapping("/api/stock/out")
  public Map<String, Integer> issue(@RequestBody Movement m) {
    return Map.of(
      "quantity",
      stock.move(m.productId(), m.quantity(), false, m.reason())
    );
  }

  @GetMapping("/health")
  public Map<String, String> health() {
    db.queryForObject(
      "SELECT count(*) FROM (SELECT product_id FROM products LIMIT 1) probe",
      Integer.class
    );
    return Map.of("status", "UP");
  }
}
