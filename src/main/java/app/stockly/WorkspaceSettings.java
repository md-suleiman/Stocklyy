package app.stockly;

import java.util.Map;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

@RestController
@RequestMapping("/api/settings")
class WorkspaceSettings {

  private final JdbcTemplate db;

  WorkspaceSettings(JdbcTemplate db) {
    this.db = db;
  }

  public record Preference(String historyOrder) {}

  @GetMapping
  Map<String, Object> settings() {
    String order = db.query(
      "SELECT value FROM app_metadata WHERE key='history_order'",
      rs -> rs.next() ? rs.getString(1) : "DESC"
    );
    String storage = db.execute(
      (org.springframework.jdbc.core.ConnectionCallback<String>) c ->
        c.getMetaData().getDatabaseProductName()
    );
    return Map.of(
      "currency",
      "INR",
      "timezone",
      "Asia/Kolkata",
      "categories",
      CatalogService.CATEGORIES,
      "storage",
      storage,
      "version",
      "3.0",
      "historyOrder",
      order
    );
  }

  @PutMapping
  void save(@RequestBody Preference preference) {
    if (
      !"ASC".equals(preference.historyOrder()) &&
      !"DESC".equals(preference.historyOrder())
    ) throw new ResponseStatusException(
      HttpStatus.BAD_REQUEST,
      "Choose newest or oldest first"
    );
    db.update(
      "INSERT INTO app_metadata(key,value) VALUES('history_order',?) ON CONFLICT(key) DO UPDATE SET value=excluded.value",
      preference.historyOrder()
    );
  }
}
