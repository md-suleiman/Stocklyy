# A1.1 · Comparing two enterprise programming paradigms

Consider a storekeeper issuing six cables. Two different decisions have to be made. What action did the storekeeper request? Under what conditions can six units leave the stockroom?

| Question | Object-oriented programming | Event-driven programming |
|---|---|---|
| What organizes the program? | Objects own responsibilities and collaborate through methods. | A listener runs when an event occurs. The sequence depends on the user's actions. |
| Stockly evidence | StockController receives a Movement request. Its constructor receives a StockService, whose move method owns the stock rule and ledger write. | The submit listener in workspace.js reads the form and calls the API. Before submission, input events call updateStockInspector in page-controls.js to display the estimated balance. |
| Enterprise application | A warehouse service can enforce one issuing rule for every caller. | A warehouse console can respond immediately as an operator changes a quantity or submits a receipt. |
| Advantage | Both receipt and issue share a single transaction boundary and the same balance checks. Tests can supply an isolated database and clock. | Previewing a balance requires no database write. A later server response can display success or explain a refusal. |
| Trade-off | Splitting every query into another class would make a short workflow harder to follow. Stockly keeps simple report queries in InsightsController. | A slow response can arrive after navigation. The render function compares a request counter before replacing page content. |

**Where they meet.** A browser submit event initiates a request. Java objects decide the outcome. Even a client that bypasses the form faces the same stock checks. Spring constructs collaborating objects through constructor injection, and the DOM dispatches events to registered listeners. [Spring dependency injection](https://docs.spring.io/spring-framework/reference/core/beans/dependencies/factory-collaborators.html) · [MDN event listeners](https://developer.mozilla.org/en-US/docs/Web/API/EventTarget/addEventListener)

**Scope of the claim.** Java uses sequential steps inside methods, and JavaScript uses ordinary functions. InsightsController.dashboard uses a date stream and a JDBC row callback; neither makes the system a functional architecture. The legacy Python utilities illustrate procedural decomposition in the earlier project. The two paradigms defended here are evidenced by [StockController](../src/main/java/app/stockly/StockController.java), [StockService](../src/main/java/app/stockly/StockService.java), and [workspace.js](../src/main/resources/static/workspace.js).
