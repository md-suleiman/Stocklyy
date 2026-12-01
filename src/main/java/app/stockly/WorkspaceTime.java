package app.stockly;

import java.time.Clock;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.ZoneId;
import java.time.format.DateTimeFormatter;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

@Configuration
class WorkspaceTime {

  static final ZoneId ZONE = ZoneId.of("Asia/Kolkata");
  private static final DateTimeFormatter FORMAT = DateTimeFormatter.ofPattern(
    "yyyy-MM-dd HH:mm:ss"
  );

  @Bean
  Clock inventoryClock() {
    return Clock.system(ZONE);
  }

  static String timestamp(Clock clock) {
    return LocalDateTime.now(clock.withZone(ZONE)).format(FORMAT);
  }

  static LocalDate day(Clock clock) {
    return LocalDate.now(clock.withZone(ZONE));
  }
}
