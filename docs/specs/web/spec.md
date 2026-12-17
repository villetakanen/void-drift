---
generated:
  by: openai-codex/gpt-6.2-sol
  at: "2026-12-17T12:06:57Z"
verified:
  - by: "human:ville-takanen"
    at: "2026-12-17T12:24:54Z"
---

# Web

## Context

`apps/web` is Void Drift's web application shell. It composes the player-facing game, the Field Guide, and the project's developer applications — Lab, Studies, Design system docs, and ShipCAD — into a single Astro site with one build and one static deployment.

Without a strict shell boundary, game screens, developer tools, and exploratory studies accumulate in the same application tree and tangle their dependencies. Treating `apps/web` purely as the host and router lets each game package and developer application live in its own workspace package with enforced import boundaries. All mounted applications still share one dev server, one build pipeline, and stable public URLs without leaking developer code or study media into the player-facing game.

## Blueprint

### Architecture

```mermaid
flowchart LR
    Shell["apps/web · Astro shell"] -->|mounts screens from| Games["Game packages · mode-a and future packages"]
    Shell -->|publishes| Guide["Field Guide"]
    Shell -->|mounts at /lab and below| Tools["ShipCAD · Design system docs · Lab · Studies"]
    Games -->|compose| Flight["Shared flight viewport"]
    Tools -->|Lab composes| Flight
    Shell -->|builds| Site["One static deployment"]
```

| Part | Location | Responsibility |
| --- | --- | --- |
| Document shell | [`apps/web/src/layouts/Layout.astro`](../../../apps/web/src/layouts/Layout.astro) | Frames mounted game screens in the HTML document and supplies its metadata. |
| Player routes | [`apps/web/src/pages/`](../../../apps/web/src/pages/) | Mount game screens, serve the [Field Guide](../game/field-guide/spec.md) index and articles, and expose the public [sitemap](../../../apps/web/src/pages/sitemap.xml.ts). |
| Content registration | [`apps/web/src/content.config.ts`](../../../apps/web/src/content.config.ts) | Registers the Field Guide collection and re-exports developer applications' collections where applicable. |
| Build and reporting | [`apps/web/astro.config.mjs`](../../../apps/web/astro.config.mjs) | Configures Astro and Vite for one static build of [the public site](https://void-drift-alpha.web.app). For the build and error reporting, `__APP_VERSION__` exposes the version from the workspace root `package.json` (kept in sync with `apps/web/package.json`), separate from the [ranked ruleset](../game/spec.md) named by `CHALLENGE`. `void-drift-browser-reporting` wires [Browser error reporting](../game/browser-error-reporting/spec.md) into opted-in builds and stamps worker sourcemaps with matching debug IDs; game packages install no second Sentry SDK. |
| Game packages | `@void-drift/mode-a`; future game packages such as `mode-b` and `mode-c` | Own their simulation, rules and Svelte screens. `mode-a` owns `FlightDeck`, `TitleScreen`, `ShipBuilder`, `Leaderboard`, `Settings` and `GameOver`. |
| Shared flight viewport | [Game boundary](../game/spec.md) | Owns `GameField`, `FlightLayers`, `FlightSky`, `Canvas`, `Controls`, `FlightContacts` and `TurbulentBloomFilter`. Game packages and Lab compose flight rendering and input through the public game package entry point that exports them. |
| Developer applications | [ShipCAD](../shipCAD/spec.md) (`@void-drift/ship-cad`), [Design system docs](../design-system/spec.md) (`@void-drift/design-system-docs`), [Lab](../lab/spec.md) (`@void-drift/lab`), [Studies](../studies/spec.md) (`@void-drift/studies`) | Each package owns its application and mounts routes via `injectRoute` in its Astro integration. For packages with static media, the integration serves it in development and copies it into the static build at the same canonical URLs. |

### Constraints

| Boundary | Rule |
| --- | --- |
| Dependency direction | `apps/web` may import workspace packages; workspace packages do not import from `apps/web`. The shell supplies live documentation examples at configuration time, for example through `designSystemDocs({ examples })`. |
| Game boundary | The shell mounts the game; it sets no world profile, arrival rules or geometry. [Mode A](../game/world/spec.md) selects the run profile and applies [ship arrivals](../game/spec.md#scenarios) to [Core geometry](../core/world/systems/spec.md). |
| Ownership | `apps/web` holds no developer-application or game-engine source. Removing a developer application's integration, collection registration, and cross-app discovery or collection references omits its published routes and pages from the build without breaking unrelated mounted routes. |
| Player isolation | Player-facing routes and game packages bundle no code or assets from `ship-cad`, `design-system-docs`, `lab` or `studies`, and request no developer-application media such as `/studies/...` at runtime. |
| Source resolution | The shell consumes workspace packages directly as source through public package entry points, resolved consistently by Astro and Vite in development, builds and verification, with no intermediate package builds, separate deployments or runtime module federation. |
| Document metadata | Viewport and mobile-web-app metadata frame full-viewport play. `theme-color` matches `--color-void` per the [Colour roles contract](../design-system/colour/spec.md). |
| Routes | The shell serves only canonical page routes (`/`, `/hangar`, `/leaderboard`, `/settings`, `/field-guide`, `/field-guide/[slug]`, `/lab` and mounted `/lab/*` routes) plus `/sitemap.xml`. The shell does not publish or redirect retired addresses such as `/builder`, `/credits`, `/lab/entities/ship` or retired [Design system](../design-system/spec.md) URLs. |

## Scenarios

```gherkin
Feature: Web

  Scenario: Open a mounted game screen directly
    Given the static site is deployed
    When a player opens /hangar directly on a mobile browser
    Then the game package's ShipBuilder opens in the full-viewport document shell
    And the document theme color matches the void background token

  Scenario: Build and play with developer applications mounted
    Given the developer applications are registered in the shell
    When Astro builds the site
    Then the same static output contains player and developer pages
    And bundles for player routes and game packages contain no developer-application code or assets
    When a player opens the built game and starts a flight
    Then the browser makes no requests for developer-application media such as /studies/...

  Scenario: Read a closed study in development and in the static build
    Given a closed study references versioned static media and JavaScript is disabled
    When a reader opens the study in development and then on the built site
    Then its media loads at the same canonical URLs in both environments

  Scenario: Remove a developer application from the site
    Given a mounted developer application publishes routes and collection pages that another app lists
    When the integration, collection registration and cross-app references are removed and the site is rebuilt
    Then the build publishes neither its routes nor its collection pages
    And the other mounted applications still work at their canonical routes

  Scenario: Supply a live documentation example
    Given the shell passes a live example to the Design system docs integration
    When a developer opens the documentation page that uses it
    Then the page renders the supplied example without the docs package importing the shell

  Scenario: Publish a new web version with the same ranked ruleset
    Given the web release version changes and CHALLENGE stays the same
    When the site is built and deployed
    Then the title screen and leaderboard show the new web release version
    And ranked play still uses the same board
```
