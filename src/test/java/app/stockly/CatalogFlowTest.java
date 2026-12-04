package app.stockly;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.web.servlet.MockMvc;

@SpringBootTest(
  properties = {
    "spring.datasource.url=jdbc:sqlite:file:catalog-flow?mode=memory&cache=shared",
    "spring.datasource.hikari.maximum-pool-size=1",
  }
)
@AutoConfigureMockMvc
// End-to-end Spring test for the product API and related dashboard/report routes.
class CatalogFlowTest {

  // Direct database setup creates a small isolated schema for this test.
  @Autowired
  JdbcTemplate db;

  // MockMvc sends HTTP requests through Spring without starting a real web server.
  @Autowired
  MockMvc http;

  // Exercise product creation, validation, stock, archive/restore and dependent views.
  @Test
  void catalogLifecycleAcrossDashboardHistoryAndReports() throws Exception {
    // Choose the identity syntax supported by the configured test database.
    String idColumn = db
      .getDataSource()
      .unwrap(com.zaxxer.hikari.HikariDataSource.class)
      .getJdbcUrl()
      .startsWith("jdbc:postgresql:")
      ? "BIGSERIAL PRIMARY KEY"
      : "INTEGER PRIMARY KEY";
    db.execute(
      "CREATE TEMP TABLE products(product_id " +
        idColumn +
        ",sku TEXT UNIQUE,name TEXT,category TEXT,price REAL,quantity INTEGER,reorder_level INTEGER,is_active INTEGER,created_at TEXT,updated_at TEXT)"
    );
    db.execute(
      "CREATE TEMP TABLE stock_transactions(transaction_id " +
        idColumn +
        ",product_id INTEGER REFERENCES products(product_id),transaction_type TEXT,quantity INTEGER,stock_before INTEGER,stock_after INTEGER,reason TEXT,created_at TEXT)"
    );
    db.execute(
      "CREATE TEMP TABLE app_metadata(key TEXT PRIMARY KEY,value TEXT NOT NULL)"
    );
    // Reuse a JSON request payload to keep the catalog requests consistent.
    String product = """
    {"name":"=Cable","sku":"C-1","category":"Electronics","price":4.5,"quantity":3,"reorder_level":2}
    """;
    // Create a valid product, then verify duplicate SKU and invalid category errors.
    http
      .perform(
        post("/api/products").contentType("application/json").content(product)
      )
      .andExpect(status().isCreated());
    // Editing price does not overwrite existing stock quantity.
    http
      .perform(
        post("/api/products")
          .contentType("application/json")
          .content(product.replace("C-1", "c-1"))
      )
      .andExpect(status().isConflict());
    // A stock issue updates quantity and makes the product appear in low-stock views.
    http
      .perform(
        post("/api/products")
          .contentType("application/json")
          .content(product.replace("Electronics", "Unknown"))
      )
      .andExpect(status().isBadRequest());
    http
      .perform(
        put("/api/products/1")
          .contentType("application/json")
          .content(product.replace("4.5", "5.5").replace(":3", ":9"))
      )
      .andExpect(status().isOk());
    http
      .perform(get("/api/products/1"))
      .andExpect(jsonPath("$.quantity").value(3));
    http
      .perform(
        post("/api/stock/out")
          .contentType("application/json")
          .content("{\"productId\":1,\"quantity\":2,\"reason\":\"issue\"}")
      )
      .andExpect(status().isOk());
    http
      .perform(
        get("/api/products?category=Electronics&search=c-1&status=low_stock")
      )
      .andExpect(jsonPath("$[0].quantity").value(1));
    http
      .perform(get("/api/dashboard"))
      .andExpect(jsonPath("$.summary.low").value(1))
      .andExpect(jsonPath("$.recent[0].stock_after").value(1));
    http
      .perform(get("/api/transactions?type=OPENING"))
      .andExpect(jsonPath("$[0].quantity").value(3));
    http
      .perform(get("/api/reports"))
      .andExpect(jsonPath("$.summary.value").value(5.5))
      .andExpect(jsonPath("$.alerts[0].sku").value("C-1"));
    // CSV export prefixes formula-like text so spreadsheet software treats it as data.
    http
      .perform(get("/api/reports/export/products"))
      .andExpect(
        content().string(org.hamcrest.Matchers.containsString("'=Cable"))
      );
    http
      .perform(get("/api/settings"))
      .andExpect(jsonPath("$.currency").value("INR"));
    http.perform(delete("/api/products/1")).andExpect(status().isOk());
    http
      .perform(get("/api/products"))
      .andExpect(jsonPath("$.length()").value(0));
    http.perform(post("/api/products/1/restore")).andExpect(status().isOk());
    http
      .perform(get("/api/products"))
      .andExpect(jsonPath("$[0].quantity").value(1));
  }
}
