import type { LevelConfig, RepairTheme } from '../domain/types.ts';

const themes: readonly RepairTheme[] = ['wall', 'sticker', 'hole', 'floor', 'furniture', 'phone'];

export const levelConfigs: readonly LevelConfig[] = Array.from({ length: 20 }, (_, index) => {
  const number = index + 1;
  const chapter = Math.floor(index / 5) + 1;
  const theme = themes[index % themes.length];
  const id = `level.${String(number).padStart(2, '0')}`;
  const titleByTheme: Record<RepairTheme, string> = {
    wall: '旧墙翻新',
    sticker: '贴纸清理',
    hole: '墙洞修补',
    floor: '木地板护理',
    furniture: '家具翻新',
    phone: '手机屏幕清洁',
  };

  return {
    id,
    chapter,
    title: `${titleByTheme[theme]} ${number}`,
    theme,
    beforeAsset: `textures/levels/${id}/before`,
    maskAsset: `textures/levels/${id}/mask`,
    afterAsset: `textures/levels/${id}/after`,
    shareCardAsset: `textures/share/${id}`,
    targetCoverage: 0.78 + Math.min(0.12, index * 0.004),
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

export function getLevelConfig(levelId: string): LevelConfig {
  const level = levelConfigs.find((candidate) => candidate.id === levelId);
  if (!level) {
    throw new Error(`Unknown level config: ${levelId}`);
  }

  return level;
}
