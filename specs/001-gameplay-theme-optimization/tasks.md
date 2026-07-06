# Tasks: 游戏体验与主题匹配度整体优化

**Input**: Design documents from `specs/001-gameplay-theme-optimization/`
**Prerequisites**: plan.md (required), spec.md (required), research.md, data-model.md, quickstart.md

**Tests**: Tests are included — the spec requires TDD for domain layer changes (FR-005 scoring), and config validation tests for effects/theme changes.

**Organization**: Tasks are grouped by user story to enable independent implementation and testing of each story.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Can run in parallel (different files, no dependencies)
- **[Story]**: Which user story this task belongs to (e.g., US1, US2, US3)
- Include exact file paths in descriptions

## Path Conventions

- **Source**: `assets/scripts/`
- **Tests**: `tests/`
- **Domain layer**: `assets/scripts/domain/` (pure TS, no Cocos deps)
- **Effects layer**: `assets/scripts/cocos/effects/` (Cocos components)
- **Config layer**: `assets/scripts/config/` (static data)

---

## Phase 1: Setup (Shared Infrastructure)

**Purpose**: Prepare test infrastructure and validate existing scene configs

- [ ] T001 Verify all 21 sceneConfigs have valid stainPalette with RGB diff ≥ 30 between same-theme levels in `assets/scripts/cocos/scene/sceneConfigs.ts`
- [ ] T002 [P] Verify all 21 levels have scene-appropriate decorations in `assets/scripts/cocos/scene/sceneConfigs.ts` and `assets/scripts/cocos/scene/decorationDrawers.ts`

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: Theme color constants that all effect tasks depend on

- [ ] T003 Add `THEME_CELEBRATION_COLORS` (6 themes × 2-3 colors) and `THEME_COMBO_GRADIENTS` (6 themes × 4 levels) constants in `assets/scripts/cocos/theme/themeColors.ts`

**Checkpoint**: Theme color constants ready — US2 and US3 can now begin

---

## Phase 3: User Story 1 — 主题感知体验 (Priority: P1) 🎯 MVP

**Goal**: 每个关卡拥有与场景描述匹配的污渍配色和装饰元素

**Independent Test**: 随机选择两个同主题关卡（如 Lv1 厨房 和 Lv17 别墅外墙），验证污渍 RGB 差值 ≥ 30 且装饰元素与场景标题一致

### Implementation for User Story 1

- [ ] T004 [US1] Audit and fix stainPalette color distances in `assets/scripts/cocos/scene/sceneConfigs.ts` — ensure same-theme levels have RGB diff ≥ 30 in baseColor (covers FR-001, FR-002)
- [ ] T005 [US1] Audit and fix decoration elements in `assets/scripts/cocos/scene/sceneConfigs.ts` — ensure each level's decorations match its scenario title (e.g., kitchen levels have stove/potRack) (covers FR-003)
- [ ] T006 [US1] Audit mechanicHint text per theme in `assets/scripts/config/levels.ts` — ensure hints match scene descriptions (e.g., kitchen level doesn't say "小心壁纸") (covers FR-008)

**Checkpoint**: All 21 levels have unique, scene-matching visual configs and correct hint text

---

## Phase 4: User Story 2 — 难度平滑过渡 (Priority: P2)

**Goal**: 前 10 关学习曲线平滑，3 星门槛放宽，第 2 章解锁条件降低

**Independent Test**: 新玩家从 Lv1 连续玩到 Lv10，每关都能获得至少 3 星，且第 2 章在 2 星即可解锁

### Tests for User Story 2 ⚠️

> **NOTE: Write these tests FIRST, ensure they FAIL before implementation**

- [ ] T007 [P] [US2] Write scoring tests for first-10-levels 3-star relaxation — verify Lv1-10 use timeRatio ≤0.95 and mistakeMultiplier ≤2.0 in `tests/scoring.test.ts` (new file)
- [ ] T008 [P] [US2] Write unlock condition tests — verify chapter 2 levels (Lv6-10) unlock at ≥2★ and chapter 3-4 remain at ≥4★/≥5★ in `tests/domain.test.ts`

### Implementation for User Story 2

- [ ] T009 [US2] Modify `scoreLevel()` in `assets/scripts/domain/scoring.ts` — add `EASY_THREE_STAR` params (timeRatio: 0.95, mistakeMultiplier: 2.0) for levels with chapter ≤ 2, keep existing 3-star params for chapter > 2 (covers FR-005)
- [ ] T010 [US2] Modify `checkLevelUnlock()` in `assets/scripts/domain/progress.ts` — add chapter 2 easy unlock path (minStars 2 instead of 3) OR adjust level configs directly (covers FR-005 related)
- [ ] T011 [US2] Update chapter 2 unlock requirements in `assets/scripts/config/levels.ts` — change `unlock([lv(4), lv(5)], 3)` to `unlock([lv(4), lv(5)], 2)` for Lv6 and Lv7, and similar for Lv8-10 (covers FR-005 related)
- [ ] T012 [US2] Add difficulty rating adjacency validation test — verify all adjacent level pairs have |rating_diff| ≤ 2 in `tests/levelConfig.test.ts` (new file) (covers FR-006)

**Checkpoint**: Scoring relaxed for first 10 levels, chapter 2 unlocks at ≥2★, all tests pass

---

## Phase 5: User Story 3 — 场景化反馈一致性 (Priority: P2)

**Goal**: 粒子颜色、连击特效、通关庆祝与关卡主题保持一致

**Independent Test**: 静音状态下观看 Lv1（厨房）和 Lv6（浴室），仅通过粒子颜色和特效就能区分场景

### Tests for User Story 3 ⚠️

> **NOTE: Write these tests FIRST, ensure they FAIL before implementation**

- [ ] T013 [P] [US3] Update scratch effects tests — verify particle colors come from stainPalette.baseColor/blobColor instead of THEME_DIRTY_COLORS in `tests/scratchEffects.test.ts`
- [ ] T014 [P] [US3] Update combo effects tests — verify each theme uses its own color gradient from THEME_COMBO_GRADIENTS in `tests/comboEffects.test.ts`
- [ ] T015 [P] [US3] Update celebration effects tests — verify each theme uses its own firework colors from THEME_CELEBRATION_COLORS in `tests/celebrationEffects.test.ts`

### Implementation for User Story 3

- [ ] T016 [US3] Modify `ScratchEffects` in `assets/scripts/cocos/effects/ScratchEffects.ts` — accept `stainPalette` in config, use `stainPalette.baseColor` as primary particle color and `stainPalette.blobColor` as secondary, fallback to `THEME_DIRTY_COLORS` when not provided (covers FR-004)
- [ ] T017 [US3] Modify `ComboEffects` in `assets/scripts/cocos/effects/ComboEffects.ts` — accept `theme` in config, use `THEME_COMBO_GRADIENTS[theme]` for combo color tiers instead of fixed white→gold→orange→red (covers FR-010)
- [ ] T018 [US3] Modify `CelebrationEffects` in `assets/scripts/cocos/effects/CelebrationEffects.ts` — accept `theme` in config, use `THEME_CELEBRATION_COLORS[theme]` for firework colors instead of fixed 6-color palette (covers FR-009)
- [ ] T019 [US3] Update `ScratchBoard.ts` in `assets/scripts/cocos/ScratchBoard.ts` — pass `sceneConfig.stainPalette` to `ScratchEffects` during setup
- [ ] T020 [US3] Update `GameApp.ts` in `assets/scripts/cocos/GameApp.ts` — pass `levelConfig.theme` to `ComboEffects` and `CelebrationEffects` during level initialization, pass `sceneConfig.stainPalette` to `ScratchBoard`

**Checkpoint**: All effects theme-aware, particle colors match stain palettes, tests pass

---

## Phase 6: User Story 4 — 关卡叙事连贯性 (Priority: P3)

**Goal**: 每个章节的关卡在场景上形成合理的"修复之旅"，场景递进有升级感

**Independent Test**: 玩家完成第 1 章后能感知到场景从厨房→儿童房→客厅→地板→家具的递进

### Implementation for User Story 4

- [ ] T021 [US4] Add narrative coherence validation test — verify chapter progression has logical scene flow (chapter 1 = home indoor, chapter 2 = expanded home/outdoor, chapter 3 = professional, chapter 4 = master/epic) in `tests/levelConfig.test.ts`
- [ ] T022 [US4] Verify and adjust scene config bgColors across chapters — ensure later chapters have visually distinct atmosphere from earlier ones (darker/richer backgrounds for master chapters) in `assets/scripts/cocos/scene/sceneConfigs.ts`

**Checkpoint**: Chapter progression feels natural, visual atmosphere escalates

---

## Phase 7: Polish & Cross-Cutting Concerns

**Purpose**: Improvements that affect multiple user stories

- [ ] T023 [P] Run full test suite (`npm test`) — verify all existing + new tests pass, no regressions
- [ ] T024 [P] Verify performance — ensure particle count stays ≤ 240 and 60fps with new color logic in `assets/scripts/cocos/effects/ParticleSystem.ts`
- [ ] T025 Update `CLAUDE.md` agent context reference to point to this plan file between `<!-- SPECKIT START -->` and `<!-- SPECKIT END -->` markers
- [ ] T026 Run quickstart.md validation — execute all 18 verification steps from `specs/001-gameplay-theme-optimization/quickstart.md`

---

## Dependencies & Execution Order

### Phase Dependencies

- **Setup (Phase 1)**: No dependencies — can start immediately
- **Foundational (Phase 2)**: Depends on Setup — creates theme color constants needed by US3
- **US1 (Phase 3)**: Depends on Setup — works on scene configs independently
- **US2 (Phase 4)**: Depends on Setup — works on scoring/config independently
- **US3 (Phase 5)**: Depends on Foundational (T003) — needs theme color constants
- **US4 (Phase 6)**: Depends on US1 (T004, T005) — builds on scene config changes
- **Polish (Phase 7)**: Depends on all user stories being complete

### User Story Dependencies

- **US1 (P1)**: Can start after Setup — no dependency on other stories
- **US2 (P2)**: Can start after Setup — no dependency on other stories
- **US3 (P2)**: Can start after Foundational (T003) — depends on theme color constants
- **US4 (P3)**: Can start after US1 — validates scene config changes from US1

### Within Each User Story

- Tests (T007-T008, T013-T015) MUST be written and FAIL before implementation
- Config/data tasks before integration tasks
- Story complete before moving to next priority

### Parallel Opportunities

- T001 and T002 can run in parallel (both audit, different aspects)
- T007 and T008 can run in parallel (different test files)
- T013, T014, T015 can run in parallel (different test files)
- T016, T017, T018 can run in parallel (different effect files, after tests)
- T023 and T024 can run in parallel (test suite + performance check)
- US1 and US2 can run in parallel (different files, no overlap)

---

## Implementation Strategy

### MVP First (US1 + US2)

1. Complete Phase 1: Setup (audit existing configs)
2. Complete Phase 2: Foundational (theme color constants)
3. Complete Phase 3: US1 (scene config validation/fixes)
4. Complete Phase 4: US2 (scoring + unlock adjustments)
5. **STOP and VALIDATE**: Run `npm test`, verify in Cocos Creator
6. Deploy/demo if ready

### Incremental Delivery

1. Complete Setup + Foundational → Theme infrastructure ready
2. Add US1 → Scene configs validated → Visual differentiation works
3. Add US2 → Difficulty smoothed → New player experience improved
4. Add US3 → Effects theme-aware → Full visual immersion
5. Add US4 → Narrative validated → Chapter progression feels right
6. Each story adds value without breaking previous stories

### Parallel Team Strategy

With multiple developers:

1. Team completes Setup + Foundational together
2. Once Foundational phase completes:
   - Developer A: US1 (scene configs) + US4 (narrative)
   - Developer B: US2 (scoring/unlock)
   - Developer C: US3 (effects theme)
3. Stories complete and integrate independently

---

## Notes

- [P] tasks = different files, no dependencies
- [Story] label maps task to specific user story for traceability
- Each user story should be independently completable and testable
- Verify tests fail before implementing
- Commit after each task or logical group
- Stop at any checkpoint to validate story independently
- All changes are config/effect layer — no core engine modifications
- Backward compatible: all new fields are optional with fallbacks
