package app.stockly;

import java.util.*;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

// Exposes product-related HTTP endpoints under the common /api/products prefix.
@RestController
@RequestMapping("/api/products")
public class CatalogController {

  private final CatalogRepository catalog;
  private final CatalogService service;

  // Spring supplies these dependencies through constructor injection.
  public CatalogController(CatalogRepository catalog, CatalogService service) {
    this.catalog = catalog;
    this.service = service;
  }

  // GET /api/products: query parameters provide optional filtering and sorting.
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

  // GET /api/products/{id}: return one product, or translate a missing result to HTTP 404.
  @GetMapping("/{id}")
  public Map<String, Object> find(@PathVariable long id) {
    return catalog
      .find(id)
      .orElseThrow(() ->
        new ResponseStatusException(HttpStatus.NOT_FOUND, "Product not found")
      );
  }

  // POST creates a product; the response body contains its generated ID.
  @PostMapping
  @ResponseStatus(HttpStatus.CREATED)
  public Map<String, Long> create(@RequestBody CatalogService.Input input) {
    return Map.of("product_id", service.save(null, input));
  }

  // PUT /api/products/{id} updates product details using the shared service validation.
  @PutMapping("/{id}")
  public void edit(
    @PathVariable long id,
    @RequestBody CatalogService.Input input
  ) {
    service.save(id, input);
  }

  // DELETE is implemented as a soft archive, not as physical database deletion.
  @DeleteMapping("/{id}")
  public void archive(@PathVariable long id) {
    service.active(id, false);
  }

  // Restore an archived product by marking it active again.
  @PostMapping("/{id}/restore")
  public void restore(@PathVariable long id) {
    service.active(id, true);
  }
}
