import type { LevelConfig, RepairTheme } from '../domain/types.ts';

const themes: readonly RepairTheme[] = ['wall', 'sticker', 'hole', 'floor', 'furniture', 'phone'];

const titleByTheme: Record<RepairTheme, string> = {
  wall: '旧墙翻新',
  sticker: '贴纸清理',
  hole: '墙洞修补',
  floor: '木地板护理',
  furniture: '家具翻新',
  phone: '手机屏幕清洁',
};

/** 前 19 关按标准难度曲线生成 */
const standardLevels: readonly LevelConfig[] = Array.from({ length: 19 }, (_, index) => {
  const number = index + 1;
  const chapter = Math.floor(index / 5) + 1;
  const theme = themes[index % themes.length];
  const id = `level.${String(number).padStart(2, '0')}`;

  return {
    id,
    chapter,
    title: `${titleByTheme[theme]} ${number}`,
    theme,
    beforeAsset: `textures/levels/${id}/before`,
    maskAsset: `textures/levels/${id}/mask`,
    afterAsset: `textures/levels/${id}/after`,
    shareCardAsset: `textures/share/${id}`,
    targetCoverage: 0.70 + (index * 0.15) / 18, // 第1关70%, 第19关85%
    timeLimitSeconds: 90 + chapter * 12,
    allowedTools: chapter === 1 ? ['scraper', 'brush'] : ['scraper', 'brush', 'sponge', 'roller'],
    maxMistakesForFiveStars: Math.max(1, 5 - chapter),
    reward: {
      stars: 5,
      toolSkins: number % 4 === 0 ? [`tool.skin.chapter${chapter}.${number}`] : [],
      albumEntries: [`album.${id}`],
      sceneUnlocks: number % 5 === 0 ? [`scene.chapter.${chapter + 1}`] : [],
    },
  };
});

/**
 * 第 20 关：极难关卡
 * - 覆盖率要求 95%
 * - 限时 75 秒
 * - 仅允许使用基础刮刀（无高级工具辅助）
 * - 零失误才能 5 星
 * - 完成解锁隐藏关 #21
 */
const level20: LevelConfig = {
  id: 'level.20',
  chapter: 4,
  title: '终极考验 - 神殿修复',
  theme: 'wall',
  beforeAsset: 'textures/levels/level.20/before',
  maskAsset: 'textures/levels/level.20/mask',
  afterAsset: 'textures/levels/level.20/after',
  shareCardAsset: 'textures/share/level.20',
  targetCoverage: 0.95,           // 95% — 几乎全屏
  timeLimitSeconds: 75,           // 极短时限
  allowedTools: ['scraper'],      // 只有基础刮刀
  maxMistakesForFiveStars: 0,     // 零失误
  reward: {
    stars: 5,
    toolSkins: ['tool.skin.master.scraper'],
    albumEntries: ['album.level.20', 'album.secret'],
    sceneUnlocks: ['scene.chapter.final', 'scene.hidden_sanctuary'],
  },
};

/**
 * 第 21 关：隐藏关卡（十万分之一通过率）
 * - 覆盖率要求 99.5% — 近乎完美
 * - 限时 30 秒 — 飞快操作
 * - 仅基础刮刀
 * - 零失误、零冗余划动
 * - 通过率设计：~0.001%
 */
const level21Secret: LevelConfig = {
  id: 'level.21',
  chapter: 5,                     // 隐藏章节
  title: '神之一手',
  theme: 'phone',
  beforeAsset: 'textures/levels/level.21/before',
  maskAsset: 'textures/levels/level.21/mask',
  afterAsset: 'textures/levels/level.21/after',
  shareCardAsset: 'textures/share/level.21',
  targetCoverage: 0.995,          // 99.5% — 几乎不可能
  timeLimitSeconds: 30,           // 30秒 — 闪电般速度
  allowedTools: ['scraper'],      // 只有基础刮刀
  maxMistakesForFiveStars: 0,     // 零失误
  reward: {
    stars: 5,
    toolSkins: ['tool.skin.legend.divine_scraper'],
    albumEntries: ['album.level.21', 'album.ultimate'],
    sceneUnlocks: ['scene.god_tier'],
  },
};

export const levelConfigs: readonly LevelConfig[] = [
  ...standardLevels,
  level20,
  level21Secret,
];

export function getLevelConfig(levelId: string): LevelConfig {
  const level = levelConfigs.find((candidate) => candidate.id === levelId);
  if (!level) {
    throw new Error(`Unknown level config: ${levelId}`);
  }

  return level;
}
