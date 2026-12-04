package app.stockly;

import java.time.Clock;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.ZoneId;
import java.time.format.DateTimeFormatter;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

// Provides the app-wide timezone and an injectable clock for consistent date handling.
@Configuration
class WorkspaceTime {

  // Inventory timestamps and reporting days are interpreted in this business timezone.
  static final ZoneId ZONE = ZoneId.of("Asia/Kolkata");
  // Database timestamps use a sortable year-month-day and 24-hour time format.
  private static final DateTimeFormatter FORMAT = DateTimeFormatter.ofPattern(
    "yyyy-MM-dd HH:mm:ss"
  );

  // Expose a Clock bean so services can receive time through dependency injection.
  @Bean
  Clock inventoryClock() {
    return Clock.system(ZONE);
  }

  // Format the current instant in the configured zone for database writes.
  static String timestamp(Clock clock) {
    return LocalDateTime.now(clock.withZone(ZONE)).format(FORMAT);
  }

  // Return today's date according to the same configured clock and zone.
  static LocalDate day(Clock clock) {
    return LocalDate.now(clock.withZone(ZONE));
  }
}
