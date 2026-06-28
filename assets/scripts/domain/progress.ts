import type { LevelConfig, LevelResult, ProgressData, ToolConfig } from './types.ts';

export const emptyProgress: ProgressData = {
  completedLevels: {},
  unlockedToolSkins: ['tool.scraper.default'],
  unlockedAlbumEntries: [],
  unlockedScenes: ['scene.wall.basic'],
  highestStarsByLevel: {},
  totalStars: 0,
};

export interface ProgressUnlocks {
  readonly newToolSkins: readonly string[];
  readonly newAlbumEntries: readonly string[];
  readonly newScenes: readonly string[];
}

export function applyLevelResult(
  progress: ProgressData,
  level: LevelConfig,
  result: LevelResult,
  tools: readonly ToolConfig[],
): { readonly progress: ProgressData; readonly unlocks: ProgressUnlocks } {
  if (!result.completed) {
    return { progress, unlocks: emptyUnlocks() };
  }

  const previousStars = progress.highestStarsByLevel[level.id] ?? 0;
  const nextStars = Math.max(previousStars, result.stars);
  const highestStarsByLevel = {
    ...progress.highestStarsByLevel,
    [level.id]: nextStars,
  };
  const totalStars = Object.values(highestStarsByLevel).reduce((sum, stars) => sum + stars, 0);

  const completedLevels = {
    ...progress.completedLevels,
    [level.id]: result,
  };

  const rewardToolSkins = level.reward.toolSkins;
  const starToolSkins = tools
    .filter((tool) => tool.unlockStars <= totalStars)
    .map((tool) => tool.skinId);
  const unlockedToolSkins = unique([
    ...progress.unlockedToolSkins,
    ...rewardToolSkins,
    ...starToolSkins,
  ]);
  const unlockedAlbumEntries = unique([
    ...progress.unlockedAlbumEntries,
    ...level.reward.albumEntries,
  ]);
  const unlockedScenes = unique([
    ...progress.unlockedScenes,
    ...level.reward.sceneUnlocks,
  ]);

  const nextProgress: ProgressData = {
    completedLevels,
    highestStarsByLevel,
    totalStars,
    unlockedToolSkins,
    unlockedAlbumEntries,
    unlockedScenes,
  };

  return {
    progress: nextProgress,
    unlocks: {
      newToolSkins: diff(unlockedToolSkins, progress.unlockedToolSkins),
      newAlbumEntries: diff(unlockedAlbumEntries, progress.unlockedAlbumEntries),
      newScenes: diff(unlockedScenes, progress.unlockedScenes),
    },
  };
}

export function isLevelUnlocked(progress: ProgressData, level: LevelConfig): boolean {
  // 隐藏关卡：必须完成第 20 关才能解锁
  if (level.id === 'level.21') {
    const level20Result = progress.completedLevels['level.20'];
    return level20Result !== undefined && level20Result.completed;
  }

  if (level.chapter === 1) {
    return true;
  }

  return progress.totalStars >= (level.chapter - 1) * 8;
}

function unique(values: readonly string[]): readonly string[] {
  return [...new Set(values)];
}

function diff(nextValues: readonly string[], previousValues: readonly string[]): readonly string[] {
  const previous = new Set(previousValues);
  return nextValues.filter((value) => !previous.has(value));
}

function emptyUnlocks(): ProgressUnlocks {
  return {
    newToolSkins: [],
    newAlbumEntries: [],
    newScenes: [],
  };
}
