package app.stockly;

import java.util.*;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

@RestController
@RequestMapping("/api/products")
public class CatalogController {

  private final CatalogRepository catalog;
  private final CatalogService service;

  public CatalogController(CatalogRepository catalog, CatalogService service) {
    this.catalog = catalog;
    this.service = service;
  }

  @GetMapping
  public List<Map<String, Object>> list(
    @RequestParam(defaultValue = "") String search,
    @RequestParam(defaultValue = "") String category,
    @RequestParam(defaultValue = "") String status,
    @RequestParam(defaultValue = "newest") String sort,
    @RequestParam(defaultValue = "false") boolean archived
  ) {
    return catalog.list(search, category, status, sort, archived);
  }

  @GetMapping("/{id}")
  public Map<String, Object> find(@PathVariable long id) {
    return catalog
      .find(id)
      .orElseThrow(() ->
        new ResponseStatusException(HttpStatus.NOT_FOUND, "Product not found")
      );
  }

  @PostMapping
  @ResponseStatus(HttpStatus.CREATED)
  public Map<String, Long> create(@RequestBody CatalogService.Input input) {
    return Map.of("product_id", service.save(null, input));
  }

  @PutMapping("/{id}")
  public void edit(
    @PathVariable long id,
    @RequestBody CatalogService.Input input
  ) {
    service.save(id, input);
  }

  @DeleteMapping("/{id}")
  public void archive(@PathVariable long id) {
    service.active(id, false);
  }

  @PostMapping("/{id}/restore")
  public void restore(@PathVariable long id) {
    service.active(id, true);
  }
}
