# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

**万能修复大师 (Repair Master)** — A Cocos Creator 3.8 LTS + TypeScript WeChat mini-game. A治愈-style repair simulation game where players scratch off stains to restore surfaces.

**Status**: v1.2.0 — 20+1 levels, 4 tool types, collection/achievement/daily-challenge/shop/endless systems, analytics, and ad monetization (pre-configured, disabled by default). Architecture: GameApp orchestrates 7 view classes over a core/ infrastructure layer with a design-token system.

## Quick Start

### Verify Changes

```bash
npm run check         # typecheck + test (run before every commit)
npm run typecheck     # tsc -p tsconfig.check.json (cc types via temp/declarations)
npm test              # run all tests (301 tests, 40 files)
npm test -- --verbose # run with verbose output
```

Tests use Node's built-in `--test` framework with type stripping. **Tests passing does not mean types are clean** — `node --test` does not type-check; always run `npm run typecheck` too.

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
├── core/             # Infrastructure (pure logic, testable)
│   ├── EventBus.ts       # Cross-module messaging (event names in events.ts)
│   ├── events.ts         # Event name catalog — never use raw strings
│   ├── UIManager.ts      # View/popup show-hide management
│   ├── ObjectPool.ts     # Pool for high-frequency effect nodes
│   ├── Boot.ts / DeviceTier.ts / RemoteConfig.ts
├── domain/           # Pure logic — ZERO Cocos dependency
│   ├── types.ts          # Shared types/interfaces
│   ├── levelRunner.ts    # Game state machine (start → stroke → finish)
│   ├── scratchCoverage.ts# Grid-based coverage calculation (96x96)
│   ├── scoring.ts        # Star rating SINGLE SOURCE OF TRUTH (scoreLevel + explainScore)
│   └── progress.ts       # Progress model & level unlock logic
├── cocos/            # Cocos components (have 'cc' imports)
│   ├── GameApp.ts        # Orchestrator (~770 lines) + state machine
│   ├── views/            # 7 view classes (MenuView/PlayView/ModalHost/ResultView/
│   │                     #   PauseView/CollectionView/SettingsView)
│   ├── ui/               # uiPrimitives (createLabel/Button), ScrollList,
│   │                     #   scrollMath + layoutMath (pure-function layout contracts)
│   ├── design/           # DesignTokens.ts (color/font/space/radius truth source),
│   │                     #   IconDrawer.ts (27 vector icons, zero cc dependency)
│   ├── ScratchBoard.ts   # Scratch panel — 54x54 visual grid rendering
│   ├── effects/          # Particle/Scratch/Combo/Celebration/Sparkle/ToolTrail
│   └── scene/            # SceneRenderer + sceneConfigs (21 levels) + decorationDrawers
├── platform/         # PlatformBridge interface + WeChatBridge + OpenDataContext
├── services/         # Analytics (6 events), ProgressStore (debounced persistence)
├── config/           # levels.ts, tools.ts, achievements.ts, storyBeats.ts, monetization.ts
└── monetization/     # AdService (disabled by default)
```

### Key Design Patterns

**Domain/Presentation Split**: The `domain/` layer is pure TypeScript with no Cocos dependencies and is unit-tested with Node's `--test` directly.

**Platform Bridge Pattern**: `PlatformBridge` interface abstracts vibrate/share/storage. `GameContext.detectPlatform()` auto-selects `WeChatBridge` or `BrowserPlatformBridge` at runtime.

**Programmatic UI with Design Tokens**: All UI is built via code (`Graphics`, `Label`, `Node` APIs), not prefabs. Design resolution: 720×1280. All colors/typography/spacing come from `design/DesignTokens.ts` — never hardcode `new Color(...)`.

**Layout Contracts**: Vertical layouts are computed by pure functions in `ui/layoutMath.ts` (`labelHeight(fs) = fs + 10`, MIN_GAP = 8px, `rowsClear()` overlap assertions), locked by `tests/popupLayout.test.ts`. Scrollable lists use `ui/ScrollList.ts` with strict full-item culling (`scrollMath.ts`).

**Game State Machine**: `GameApp` manages 7 states: Loading → Menu → Playing → Paused → Result → Collection → Settings. Cross-module communication goes through `EventBus`.

**Scratch Rendering**: Uses a 54×54 visual grid (`ScratchBoard.ts`) instead of Cocos Mask components for 100% controllable rendering across platforms. Coverage calculation uses a separate 96×96 logic grid (`ScratchCoverage.ts`).

## Important Conventions

- **TypeScript strict mode** (`tsconfig.json`: `strict: true`, `moduleResolution: "Bundler"`)
- **Export paths use `.ts` extension** (e.g., `from '../config/levels.ts'`)
- **No TS parameter properties** (`constructor(private x)`) in testable modules — node's type stripping doesn't support them; assign fields explicitly
- **Immutable data patterns** — `ProgressData`, `LevelResult`, etc. are all `readonly`
- **No external npm runtime dependencies** — Cocos Creator provides all runtime APIs
- **Node 22+** for testing (built-in `--test` with type stripping)

## Cocos UI Hard Rules

1. Never `addComponent` the same component type twice on one Node (second call returns `null` → TypeError)
2. Always `setParent(parent)` after creating a Node — missing parent = silently invisible UI
3. y-axis points **up**; `Graphics.rect(x, y, w, h)` — `y` is the **bottom** edge
4. Nodes receiving touch events must have `UITransform` (or `_sortPointerEventProcessorList` crashes); `createButton()` adds it automatically
5. Before `destroyAllChildren()`, remove touch listeners first (use `safeDestroyAllChildren`); inside event callbacks, defer destroy with `scheduleOnce`

## Game Logic Quick Reference

- **Target coverage**: scratch-off threshold per level triggers auto-complete
- **Star rating**: `domain/scoring.ts` — based on time, mistakes, and combo (5-star max); `explainScore` produces the verdict text
- **Level unlock**: Requires stars from previous chapter
- **Combo system**: Consecutive correct scratches; mistakes reset combo
- **Undo**: 3 undos per level
- **Secret level 21**: Unlocked by completing level 20 with all 5 stars

## Testing

Tests live in `tests/` and use Node's native test runner (`tests/helpers/cc-shim.mjs` mocks `cc` for importable cocos modules):

```bash
npm test                              # all tests (301)
npm test -- tests/popupLayout.test.ts # single test file
npm test -- --test-name-pattern="coverage"  # filter by name
```

Coverage highlights: domain logic, scoring, zone coverage, narrative, companion, daily board, progress store migration/debounce, event bus, UI manager, object pool, scroll/layout math, icon drawer, effects, scene renderer.

When adding features, write tests in the domain layer first (TDD), then wire up in Cocos view classes. For UI layout, add pure-function rows to `layoutMath.ts` and lock them with tests before touching view code.

<!-- SPECKIT START -->
For additional context about technologies to be used, project structure,
shell commands, and other important information, read the current plan
at `specs/001-gameplay-theme-optimization/plan.md`.
Related artifacts: `specs/001-gameplay-theme-optimization/tasks.md`,
`specs/001-gameplay-theme-optimization/spec.md`.
<!-- SPECKIT END -->
