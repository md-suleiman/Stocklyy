package app.stockly;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

@Component
class StoragePolicy {

  StoragePolicy(
    @Value("${RENDER:false}") boolean hosted,
    @Value("${spring.datasource.url}") String url
  ) {
    if (hosted && !url.startsWith("jdbc:postgresql:")) {
      throw new IllegalStateException(
        "A Render workspace requires durable PostgreSQL storage."
      );
    }
  }
}
