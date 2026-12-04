package app.stockly;

import java.util.Map;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

// Settings API for reading workspace metadata and saving the history sort preference.
@RestController
@RequestMapping("/api/settings")
class WorkspaceSettings {

  private final JdbcTemplate db;

  // Spring injects the database helper used by both endpoints.
  WorkspaceSettings(JdbcTemplate db) {
    this.db = db;
  }

  // Request body for updating the transaction-history ordering preference.
  public record Preference(String historyOrder) {}

  // GET /api/settings returns fixed workspace settings plus database-backed values.
  @GetMapping
  Map<String, Object> settings() {
    // Use DESC when no preference has yet been stored.
    String order = db.query(
      "SELECT value FROM app_metadata WHERE key='history_order'",
      rs -> rs.next() ? rs.getString(1) : "DESC"
    );
    // Identify the database engine from connection metadata for the UI.
    String storage = db.execute(
      (org.springframework.jdbc.core.ConnectionCallback<String>) c ->
        c.getMetaData().getDatabaseProductName()
    );
    // Map.of builds the JSON response fields returned by Spring.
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

  // PUT /api/settings accepts only the two supported sort directions.
  @PutMapping
  void save(@RequestBody Preference preference) {
    if (
      !"ASC".equals(preference.historyOrder()) &&
      !"DESC".equals(preference.historyOrder())
    ) throw new ResponseStatusException(
      HttpStatus.BAD_REQUEST,
      "Choose newest or oldest first"
    );
    // Insert a preference if new, otherwise update the existing value for this key.
    db.update(
      "INSERT INTO app_metadata(key,value) VALUES('history_order',?) ON CONFLICT(key) DO UPDATE SET value=excluded.value",
      preference.historyOrder()
    );
  }
}
