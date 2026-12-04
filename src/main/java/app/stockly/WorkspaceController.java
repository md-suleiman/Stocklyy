package app.stockly;

import org.springframework.stereotype.Controller;
import org.springframework.web.bind.annotation.GetMapping;

// Serves the single-page frontend for its browser routes.
@Controller
class WorkspaceController {

  // These paths are frontend routes rather than separate server-rendered pages.
  @GetMapping({
    "/products",
    "/products/add",
    "/products/edit/{id}",
    "/stock",
    "/transactions",
    "/reports",
    "/settings",
  })
  String workspace() {
    // Forward internally to the frontend entry point without redirecting the browser.
    return "forward:/index.html";
  }
}
