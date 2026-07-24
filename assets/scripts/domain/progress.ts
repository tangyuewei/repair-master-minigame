import type { LevelConfig, LevelResult, ProgressData, ToolConfig, UnlockRequirement } from './types.ts';

export const emptyProgress: ProgressData = {
  completedLevels: {},
  unlockedToolSkins: ['tool.scraper.default'],
  unlockedAlbumEntries: [],
  unlockedScenes: ['scene.wall.basic'],
  highestStarsByLevel: {},
  totalStars: 0,
  unlockedLevelIds: [],
  coins: 0,
  dailyChallenges: {},
  endlessHighScore: 0,
  totalComboRecord: 0,
  purchasedItems: [],
  collectionCards: [],
  seenBeatIds: [],
  companionProgress: {},
  dailyCommissions: [],
};

export interface ProgressUnlocks {
  readonly newToolSkins: readonly string[];
  readonly newAlbumEntries: readonly string[];
  readonly newScenes: readonly string[];
  readonly newLevelUnlocks: readonly string[];
}

export function applyLevelResult(
  progress: ProgressData,
  level: LevelConfig,
  result: LevelResult,
  tools: readonly ToolConfig[],
  allLevels?: readonly LevelConfig[],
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

  // 扫描所有关卡，将新满足解锁条件的加入 unlockedLevelIds
  const tempProgress: ProgressData = {
    completedLevels,
    highestStarsByLevel,
    totalStars,
    unlockedToolSkins,
    unlockedAlbumEntries,
    unlockedScenes,
    unlockedLevelIds: progress.unlockedLevelIds,
    coins: progress.coins,
    dailyChallenges: progress.dailyChallenges,
    endlessHighScore: progress.endlessHighScore,
    totalComboRecord: progress.totalComboRecord,
    purchasedItems: progress.purchasedItems,
  };
  const newlyUnlocked: string[] = [];
  if (allLevels) {
    for (const candidate of allLevels) {
      if (progress.unlockedLevelIds.includes(candidate.id)) {
        continue; // already unlocked, never lock back
      }
      if (checkLevelUnlock(tempProgress, candidate)) {
        newlyUnlocked.push(candidate.id);
      }
    }
  }
  const unlockedLevelIds = unique([...progress.unlockedLevelIds, ...newlyUnlocked]);

  const nextProgress: ProgressData = {
    completedLevels,
    highestStarsByLevel,
    totalStars,
    unlockedToolSkins,
    unlockedAlbumEntries,
    unlockedScenes,
    unlockedLevelIds,
    coins: progress.coins,
    dailyChallenges: progress.dailyChallenges,
    endlessHighScore: progress.endlessHighScore,
    totalComboRecord: Math.max(progress.totalComboRecord, result.longestCombo),
    purchasedItems: progress.purchasedItems,
  };

  return {
    progress: nextProgress,
    unlocks: {
      newToolSkins: diff(unlockedToolSkins, progress.unlockedToolSkins),
      newAlbumEntries: diff(unlockedAlbumEntries, progress.unlockedAlbumEntries),
      newScenes: diff(unlockedScenes, progress.unlockedScenes),
      newLevelUnlocks: newlyUnlocked,
    },
  };
}

/**
 * 获取解锁要求描述文本
 */
export function getUnlockDescription(level: LevelConfig): string {
  if (level.id === 'level.21') {
    return '完成第20关且获得5星';
  }

  const req = level.unlockRequirement;
  if (!req) {
    const chapterStars = (level.chapter - 1) * 8;
    if (chapterStars > 0) {
      return `累计获得${chapterStars}★`;
    }
    return '';
  }

  const parts: string[] = [];
  if (req.levelIds.length > 0) {
    // 超过5个关卡时，使用范围简写（如 Lv1-Lv19）
    const levelNums = req.levelIds.map((id) => parseInt(id.replace('level.', ''), 10)).sort((a, b) => a - b);
    const levelList = levelNums.length > 5
      ? `Lv${levelNums[0]}-Lv${levelNums[levelNums.length - 1]}`
      : levelNums.map((n) => `Lv${n}`).join('、');
    parts.push(`${levelList}均≥${req.minStarsPerLevel}★`);
  }
  if (req.minTotalStars) {
    parts.push(`累计≥${req.minTotalStars}★`);
  }
  return parts.join('，');
}

export function isLevelUnlocked(progress: ProgressData, level: LevelConfig): boolean {
  // 已解锁的关卡永远不会被锁回
  if (progress.unlockedLevelIds.includes(level.id)) {
    return true;
  }

  return checkLevelUnlock(progress, level);
}

/**
 * 检查一个关卡是否满足解锁条件（不考虑历史记录）
 */
function checkLevelUnlock(progress: ProgressData, level: LevelConfig): boolean {
  // 隐藏关卡：必须完成第 20 关且获得 5 星才能解锁
  if (level.id === 'level.21') {
    const level20Result = progress.completedLevels['level.20'];
    return level20Result !== undefined && level20Result.completed && level20Result.stars >= 5;
  }

  // 第1章始终解锁
  if (level.chapter === 1) {
    return true;
  }

  // 有自定义解锁要求
  if (level.unlockRequirement) {
    return checkUnlockRequirement(progress, level.unlockRequirement);
  }

  // 默认按章节星数解锁
  return progress.totalStars >= (level.chapter - 1) * 3;
}

function checkUnlockRequirement(progress: ProgressData, req: UnlockRequirement): boolean {
  // 检查每个指定关卡的星数
  for (const levelId of req.levelIds) {
    const stars = progress.highestStarsByLevel[levelId] ?? 0;
    if (stars < req.minStarsPerLevel) {
      return false;
    }
  }

  // 如果还有总星数要求，一并检查
  if (req.minTotalStars && progress.totalStars < req.minTotalStars) {
    return false;
  }

  return true;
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
    newLevelUnlocks: [],
  };
}