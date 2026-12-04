package app.stockly;

import org.junit.jupiter.api.condition.EnabledIfEnvironmentVariable;
import org.springframework.boot.test.context.SpringBootTest;

@EnabledIfEnvironmentVariable(
  named = "STOCKLY_RUN_LOCAL_PG_TEST",
  matches = "true"
)
@SpringBootTest(
  properties = {
    "spring.datasource.url=jdbc:postgresql://127.0.0.1:55439/postgres",
    "spring.datasource.username=stockly_test",
    "spring.datasource.password=",
    "spring.datasource.hikari.maximum-pool-size=1",
  }
)
// Reuse the catalog lifecycle scenarios against PostgreSQL when opt-in test settings are present.
class PostgresCatalogFlowTest extends CatalogFlowTest {}
