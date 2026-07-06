# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

**万能修复大师 (Repair Master)** — A Cocos Creator 3.8 LTS + TypeScript WeChat mini-game. A治愈-style repair simulation game where players scratch off stains to restore surfaces.

**Status**: Fully functional v1.0.0 with 20+1 levels, 4 tool types, collection system, analytics, and ad monetization (pre-configured, disabled by default).

## Quick Start

### Run Tests

```bash
npm test              # run all tests
npm test -- --verbose # run with verbose output
```

Tests use Node's built-in `--test` framework (15 tests covering domain logic, platform integration, ad logic, progress persistence).

### Run in Cocos Creator

1. Open project in Cocos Creator 3.8
2. Double-click `assets/scenes/main.scene`
3. Click the ▶ play button

### Build for WeChat Mini-Game

1. Cocos Creator → 项目 → 构建发布
2. Platform: 微信小游戏
3. Fill in AppID → 构建
4. Open `build/wechatgame/` in WeChat DevTools

## Architecture

### Layered Structure

```
assets/scripts/
├── domain/           # Pure logic — ZERO Cocos dependency
│   ├── types.ts          # Shared types/interfaces
│   ├── levelRunner.ts    # Game state machine (start → stroke → finish)
│   ├── scratchCoverage.ts# Grid-based coverage calculation (96x96)
│   ├── scoring.ts        # Star rating (1-5 stars)
│   └── progress.ts       # Progress model & level unlock logic
├── cocos/            # Cocos components (have 'cc' imports)
│   ├── GameApp.ts        # Main controller — programmatic UI, state machine
│   ├── ScratchBoard.ts   # Scratch panel — 54x54 visual grid rendering
│   ├── GameContext.ts    # Service integration layer (platform, analytics, ads)
│   ├── AudioManager.ts   # Audio manager
│   └── RepairGameRoot.ts # Prototype entry point (minimal, for testing)
├── platform/         # Platform abstraction
│   ├── PlatformBridge.ts # Interface (vibrate, share, storage)
│   └── WeChatBridge.ts   # WeChat mini-game implementation
├── services/         # Cross-cutting services
│   ├── Analytics.ts      # Event tracking (6 core events)
│   └── ProgressStore.ts  # Persistence wrapper
├── config/           # Static configuration
│   ├── levels.ts         # 20+1 level definitions
│   ├── tools.ts          # 4 tool configurations
│   └── monetization.ts   # Ad config (disabled by default)
└── monetization/
    └── AdService.ts      # Rewarded video & interstitial
```

### Key Design Patterns

**Domain/Presentation Split**: The `domain/` layer is pure TypeScript with no Cocos dependencies. `LevelRunner`, `ScratchCoverage`, `scoring`, and `progress` can be unit-tested with Node's `--test` directly.

**Platform Bridge Pattern**: `PlatformBridge` interface abstracts vibrate/share/storage. `GameContext.detectPlatform()` auto-selects `WeChatBridge` or `BrowserPlatformBridge` at runtime.

**Programmatic UI**: All UI in `GameApp` is built via code (`Graphics`, `Label`, `Node` APIs), not Cocos prefabs or scene editor. Design resolution: 720×1280.

**Game State Machine**: `GameApp` manages 7 states: Loading → Menu → Playing → Paused → Result → Collection → Settings.

**Scratch Rendering**: Uses a 54×54 visual grid (`ScratchBoard.ts`) instead of Cocos Mask components for 100% controllable rendering across platforms. Coverage calculation uses a separate 96×96 logic grid (`ScratchCoverage.ts`).

## Important Conventions

- **TypeScript strict mode** (`tsconfig.json`: `strict: true`, `moduleResolution: "Bundler"`)
- **No external npm dependencies** — Cocos Creator provides all runtime APIs
- **Node 22+** for testing (uses built-in `--test` with type stripping)
- **Immutable data patterns** — `ProgressData`, `LevelResult`, etc. are all `readonly`
- **Export paths use `.ts` extension** (e.g., `from '../config/levels.ts'`)

## Game Logic Quick Reference

- **Target coverage**: 70% scratch-off triggers auto-complete
- **Star rating**: Based on time, mistakes, and combo (5-star max)
- **Level unlock**: Requires stars from previous chapter (8 stars per chapter)
- **Combo system**: Consecutive correct scratches; mistakes reset combo
- **Undo**: 3 undos per level (tracked in `GameApp`)
- **Secret level 21**: Unlocked by completing level 20

## Testing

Tests live in `tests/` and use Node's native test runner:

```bash
npm test                    # all tests
npm test -- tests/domain.test.ts   # single test file
npm test -- --test-name-pattern="coverage"  # filter by name
```

Test files:
- `tests/domain.test.ts` — Domain logic (coverage, scoring, progress)
- `tests/integration.test.ts` — Platform integration, ads, progress store

When adding features, write tests in the domain layer first (TDD), then wire up in Cocos components.

<!-- SPECKIT START -->
For additional context about technologies to be used, project structure,
shell commands, and other important information, read the current plan
at `specs/001-gameplay-theme-optimization/plan.md`.
Related artifacts: `specs/001-gameplay-theme-optimization/tasks.md`,
`specs/001-gameplay-theme-optimization/spec.md`.
<!-- SPECKIT END -->
