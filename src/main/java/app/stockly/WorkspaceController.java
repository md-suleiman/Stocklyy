package app.stockly;

import org.springframework.stereotype.Controller;
import org.springframework.web.bind.annotation.GetMapping;

@Controller
class WorkspaceController {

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
    return "forward:/index.html";
  }
}
