package app.stockly;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;

// Marks this class as the application's Spring Boot configuration and startup point.
@SpringBootApplication
public class Stockly {

  // Java starts the program here; Spring Boot then creates the application context
  // and starts the web server and other configured components.
  public static void main(String[] args) {
    SpringApplication.run(Stockly.class, args);
  }
}
