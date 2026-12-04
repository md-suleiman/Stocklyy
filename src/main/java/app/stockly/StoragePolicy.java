package app.stockly;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

// Validate a deployment storage requirement when Spring creates this component.
@Component
class StoragePolicy {

  // @Value injects configuration properties; local environments may use other databases,
  // but a hosted Render workspace must use durable PostgreSQL storage.
  StoragePolicy(
    @Value("${RENDER:false}") boolean hosted,
    @Value("${spring.datasource.url}") String url
  ) {
    if (hosted && !url.startsWith("jdbc:postgresql:")) {
      // Fail fast at startup instead of silently running a hosted app on unsuitable storage.
      throw new IllegalStateException(
        "A Render workspace requires durable PostgreSQL storage."
      );
    }
  }
}
