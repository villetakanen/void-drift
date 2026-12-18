# Void Drift

**"Build a Ship. Survive the Newtonian Chaos."**

Void Drift is a physics-driven, top-down space survival game played in the browser. Choose a ship, fit its parts and fly through drift, gravity and explosive fights in a procedural star system. Play without an account, and compete through optional shared scores. Its visual language is high-contrast neon on the void.

## Architecture

This project is a Monorepo managed by `pnpm`:

- **`packages/core`**: Shared physics, input, rendering, procedural assets, and styles.
- **`packages/mode-a`**: Survival rules, ship profiles, schemas, and backend integration.
- **`apps/web`**: The production website built with Astro and Svelte 5.

## Quick Start

1. **Install Dependencies**

   ```bash
   pnpm install
   ```

2. **Run Development Server**

   ```bash
   pnpm dev:ensure
   ```

   On the shared Mac checkout this starts or reuses the development service at `http://localhost:4321`.

3. **Build**

   ```bash
   pnpm -r build
   ```

## Key Technologies

- **Runtime**: Node.js / pnpm
- **Framework**: Svelte 5 (Runes) + Astro
- **Language**: TypeScript
- **Styling**: Native CSS (No Tailwind)
- **Linting**: Biome

## Ranked Challenge Names

See the [release runbook](./docs/development.md#release) for ranked challenge names and when to start a new leaderboard.

## Documentation

Start with the [Documentation index](./docs/README.md), [GitHub Issues](https://github.com/villetakanen/void-drift/issues), [Writing](./docs/WRITING.md), and [Agent Guidelines](./AGENTS.md).

Run `pnpm verify` for the combined checks and a local evidence report. The rebuild
starts with known legacy lint/type debt; see the development guide for current coverage.

## Providence

This project is a testbed for [ASDLC.io] pattern libary and for a select [Futurice.com] FAB harness tools. YMMV.
