import type { LevelConfig, RepairTheme, ThemeRule, UnlockRequirement } from '../domain/types.ts';

/** 关卡 ID 快捷构造器 */
const lv = (n: number) => `level.${String(n).padStart(2, '0')}`;

/** 解锁要求快捷构造器 */
function unlock(levelIds: string[], minStars: number, minTotalStars?: number): UnlockRequirement {
  return { levelIds, minStarsPerLevel: minStars, minTotalStars };
}

/** 主题规则定义 — 每个主题的独特玩法规则 */
const themeRules: Record<RepairTheme, ThemeRule> = {
  wall: {
    theme: 'wall',
    multiStage: true,
    directionConstraint: 'none',
    sensitivePenaltyMultiplier: 1.0,
    mechanicHint: '注意避开插座和装饰物！',
  },
  sticker: {
    theme: 'sticker',
    multiStage: true,
    directionConstraint: 'none',
    sensitivePenaltyMultiplier: 1.5,
    mechanicHint: '小心不要刮到贴纸外的表面！',
  },
  hole: {
    theme: 'hole',
    multiStage: true,
    directionConstraint: 'none',
    sensitivePenaltyMultiplier: 1.0,
    mechanicHint: '先清理洞口，再填充打磨！',
  },
  floor: {
    theme: 'floor',
    multiStage: true,
    directionConstraint: 'horizontal',
    sensitivePenaltyMultiplier: 1.2,
    mechanicHint: '顺着木地板纹理方向刮！',
  },
  furniture: {
    theme: 'furniture',
    multiStage: false,
    directionConstraint: 'none',
    sensitivePenaltyMultiplier: 2.0,
    mechanicHint: '雕花和把手不能刮！',
  },
  phone: {
    theme: 'phone',
    multiStage: true,
    directionConstraint: 'none',
    sensitivePenaltyMultiplier: 2.5,
    mechanicHint: '摄像头和听筒是敏感区域！',
  },
};

/** 区域快捷构造器 */
function zone(id: string, type: 'target' | 'forbidden' | 'sensitive' | 'preserve', polygon: readonly { x: number; y: number }[], label?: string, weight?: number) {
  return { id, type, polygon, label: label ?? id, mistakeWeight: weight } as const;
}

/** 阶段快捷构造器 */
function stage(stageId: string, name: string, tools: readonly ('scraper' | 'brush' | 'sponge' | 'roller')[], target: number, switchTool: ('scraper' | 'brush' | 'sponge' | 'roller'), hint?: string) {
  return { stageId, name, allowedTools: tools, targetCoverage: target, switchToTool: switchTool, hint } as const;
}

/**
 * 第 1 章：入门 (Lv1-Lv5) — 引入基础机制
 */
const chapter1Levels: readonly LevelConfig[] = [
  // Lv1: 厨房油污大战 — 简单单阶段，无区域限制
  // 修复考古最小切片：显影内容=小猫涂鸦（兑现 storyBeats「瓷砖底下藏着我画的小猫」承诺），
  // 完成门槛 90%（尾段 10% 最枯燥，砍掉。[PLACEHOLDER] 验证路径：对比 100% 版本的完成率）
  {
    id: 'level.01',
    chapter: 1,
    title: '厨房油污大战',
    scenarioName: '厨房油污大战',
    theme: 'wall',
    difficultyRating: 1,
    beforeAsset: 'textures/levels/level.01/before',
    maskAsset: 'textures/levels/level.01/mask',
    afterAsset: 'textures/levels/level.01/after',
    shareCardAsset: 'textures/share/level.01',
    targetCoverage: 0.9,
    timeLimitSeconds: 90,
    allowedTools: ['scraper', 'brush'],
    maxMistakesForFiveStars: 10,
    revealArt: 'kitten',
    themeRule: themeRules.wall,
    newMechanic: 'basic_scratch',
    reward: { stars: 5, toolSkins: [], albumEntries: ['album.level.01'], sceneUnlocks: [] },
  },
  // Lv2: 熊孩子的贴纸杰作 — 引入 forbbiden zone（贴纸边缘外不能刮）
  {
    id: 'level.02',
    chapter: 1,
    title: '熊孩子的贴纸杰作',
    scenarioName: '熊孩子的贴纸杰作',
    theme: 'sticker',
    difficultyRating: 2,
    beforeAsset: 'textures/levels/level.02/before',
    maskAsset: 'textures/levels/level.02/mask',
    afterAsset: 'textures/levels/level.02/after',
    shareCardAsset: 'textures/share/level.02',
    targetCoverage: 1.0,
    timeLimitSeconds: 80,
    allowedTools: ['scraper', 'brush'],
    maxMistakesForFiveStars: 9,
    zones: [
      zone('target-area', 'target', [
        { x: 0.2, y: 0.15 }, { x: 0.8, y: 0.15 }, { x: 0.8, y: 0.85 }, { x: 0.2, y: 0.85 },
      ], '贴纸区域'),
      zone('wall-surface', 'forbidden', [
        { x: 0, y: 0 }, { x: 1, y: 0 }, { x: 1, y: 0.12 }, { x: 0, y: 0.12 },
      ], '贴纸上方墙面', 2),
      zone('wall-bottom', 'sensitive', [
        { x: 0, y: 0.88 }, { x: 1, y: 0.88 }, { x: 1, y: 1 }, { x: 0, y: 1 },
      ], '贴纸下方墙面', 1),
    ],
    themeRule: themeRules.sticker,
    newMechanic: 'zone_mechanic',
    reward: { stars: 5, toolSkins: [], albumEntries: ['album.level.02'], sceneUnlocks: [] },
  },
  // Lv3: 墙上的神秘窟窿 — 引入多阶段 + sensitive zone
  {
    id: 'level.03',
    chapter: 1,
    title: '墙上的神秘窟窿',
    scenarioName: '墙上的神秘窟窿',
    theme: 'hole',
    difficultyRating: 2,
    beforeAsset: 'textures/levels/level.03/before',
    maskAsset: 'textures/levels/level.03/mask',
    afterAsset: 'textures/levels/level.03/after',
    shareCardAsset: 'textures/share/level.03',
    targetCoverage: 1.0,
    timeLimitSeconds: 80,
    allowedTools: ['scraper', 'brush', 'sponge'],
    maxMistakesForFiveStars: 9,
    zones: [
      zone('wall-ok', 'target', [
        { x: 0.25, y: 0.25 }, { x: 0.75, y: 0.25 }, { x: 0.75, y: 0.75 }, { x: 0.25, y: 0.75 },
      ], '洞口区域'),
      zone('wall-surround', 'sensitive', [
        { x: 0, y: 0 }, { x: 0.25, y: 0 }, { x: 0.25, y: 1 }, { x: 0, y: 1 },
      ], '左侧墙面', 1),
    ],
    stages: [
      stage('clean', '清理洞口', ['scraper'], 0.35, 'scraper', '用刮刀清理洞口边缘松动部分'),
      stage('fill', '填充修补', ['brush', 'sponge'], 0.72, 'brush', '用刷子将填充物均匀涂抹'),
    ],
    themeRule: themeRules.hole,
    newMechanic: 'multi_stage',
    reward: { stars: 5, toolSkins: [], albumEntries: ['album.level.03'], sceneUnlocks: [] },
  },
  // Lv4: 客厅地板的岁月痕迹 — forbidden zone（地板接缝）
  {
    id: 'level.04',
    chapter: 1,
    title: '客厅地板的岁月痕迹',
    scenarioName: '客厅地板的岁月痕迹',
    theme: 'floor',
    difficultyRating: 3,
    beforeAsset: 'textures/levels/level.04/before',
    maskAsset: 'textures/levels/level.04/mask',
    afterAsset: 'textures/levels/level.04/after',
    shareCardAsset: 'textures/share/level.04',
    targetCoverage: 1.0,
    timeLimitSeconds: 75,
    allowedTools: ['scraper', 'brush', 'sponge'],
    maxMistakesForFiveStars: 8,
    zones: [
      zone('plank-1', 'target', [{ x: 0, y: 0.05 }, { x: 1, y: 0.05 }, { x: 1, y: 0.3 }, { x: 0, y: 0.3 }], '地板条1'),
      zone('plank-2', 'target', [{ x: 0, y: 0.35 }, { x: 1, y: 0.35 }, { x: 1, y: 0.6 }, { x: 0, y: 0.6 }], '地板条2'),
      zone('plank-3', 'target', [{ x: 0, y: 0.65 }, { x: 1, y: 0.65 }, { x: 1, y: 0.95 }, { x: 0, y: 0.95 }], '地板条3'),
      zone('seam-1', 'forbidden', [{ x: 0, y: 0.3 }, { x: 1, y: 0.3 }, { x: 1, y: 0.35 }, { x: 0, y: 0.35 }], '地板接缝', 2),
      zone('seam-2', 'forbidden', [{ x: 0, y: 0.6 }, { x: 1, y: 0.6 }, { x: 1, y: 0.65 }, { x: 0, y: 0.65 }], '地板接缝', 2),
    ],
    themeRule: themeRules.floor,
    newMechanic: undefined,
    reward: { stars: 5, toolSkins: [], albumEntries: ['album.level.04'], sceneUnlocks: [] },
  },
  // Lv5: 爷爷的老藤椅 — preserve zone（雕花和把手不能刮）
  {
    id: 'level.05',
    chapter: 1,
    title: '爷爷的老藤椅',
    scenarioName: '爷爷的老藤椅',
    theme: 'furniture',
    difficultyRating: 3,
    beforeAsset: 'textures/levels/level.05/before',
    maskAsset: 'textures/levels/level.05/mask',
    afterAsset: 'textures/levels/level.05/after',
    shareCardAsset: 'textures/share/level.05',
    targetCoverage: 1.0,
    timeLimitSeconds: 75,
    allowedTools: ['scraper', 'brush', 'sponge'],
    maxMistakesForFiveStars: 8,
    zones: [
      zone('seat-main', 'target', [{ x: 0.15, y: 0.15 }, { x: 0.85, y: 0.15 }, { x: 0.85, y: 0.8 }, { x: 0.15, y: 0.8 }], '椅面'),
      zone('carving-top', 'preserve', [{ x: 0.35, y: 0 }, { x: 0.65, y: 0 }, { x: 0.65, y: 0.12 }, { x: 0.35, y: 0.12 }], '顶部雕花', 3),
      zone('handle-l', 'preserve', [{ x: 0.05, y: 0.3 }, { x: 0.15, y: 0.3 }, { x: 0.15, y: 0.55 }, { x: 0.05, y: 0.55 }], '左扶手', 3),
      zone('handle-r', 'preserve', [{ x: 0.85, y: 0.3 }, { x: 0.95, y: 0.3 }, { x: 0.95, y: 0.55 }, { x: 0.85, y: 0.55 }], '右扶手', 3),
    ],
    themeRule: themeRules.furniture,
    newMechanic: 'preserve_zones',
    reward: { stars: 5, toolSkins: [], albumEntries: ['album.level.05'], sceneUnlocks: ['scene.chapter.2'] },
  },
];

/**
 * 第 2 章：进阶 (Lv6-Lv10) — 引入多阶段
 */
const chapter2Levels: readonly LevelConfig[] = [
  // Lv6: 浴室瓷砖翻新 — 需Lv4、Lv5均≥2★
  {
    id: lv(6),
    chapter: 2,
    title: '浴室瓷砖翻新',
    scenarioName: '浴室瓷砖翻新',
    theme: 'wall',
    difficultyRating: 4,
    unlockRequirement: unlock([lv(4), lv(5)], 2),
    beforeAsset: 'textures/levels/level.06/before',
    maskAsset: 'textures/levels/level.06/mask',
    afterAsset: 'textures/levels/level.06/after',
    shareCardAsset: 'textures/share/level.06',
    targetCoverage: 1.0,
    timeLimitSeconds: 75,
    allowedTools: ['scraper', 'brush', 'sponge', 'roller'],
    maxMistakesForFiveStars: 8,
    zones: [
      zone('tile-area', 'target', [{ x: 0.1, y: 0.1 }, { x: 0.9, y: 0.1 }, { x: 0.9, y: 0.85 }, { x: 0.1, y: 0.85 }], '瓷砖区域'),
      zone('faucet', 'preserve', [{ x: 0.75, y: 0.5 }, { x: 0.9, y: 0.5 }, { x: 0.9, y: 0.7 }, { x: 0.75, y: 0.7 }], '水龙头', 3),
    ],
    stages: [
      stage('scrape', '刮除旧渍', ['scraper'], 0.35, 'scraper', '刮掉瓷砖上的顽固污渍'),
      stage('polish', '抛光打亮', ['sponge'], 0.66, 'sponge', '用海绵抛光瓷砖表面'),
    ],
    themeRule: themeRules.wall,
    newMechanic: undefined,
    reward: { stars: 5, toolSkins: [], albumEntries: ['album.level.06'], sceneUnlocks: [] },
  },
  // Lv7: 车窗贴纸大清理 — 需Lv4、Lv5均≥2★
  {
    id: 'level.07',
    chapter: 2,
    title: '车窗贴纸大清理',
    scenarioName: '车窗贴纸大清理',
    theme: 'sticker',
    difficultyRating: 4,
    unlockRequirement: unlock([lv(4), lv(5)], 2),
    beforeAsset: 'textures/levels/level.07/before',
    maskAsset: 'textures/levels/level.07/mask',
    afterAsset: 'textures/levels/level.07/after',
    shareCardAsset: 'textures/share/level.07',
    targetCoverage: 1.0,
    timeLimitSeconds: 70,
    allowedTools: ['scraper', 'brush', 'sponge', 'roller'],
    maxMistakesForFiveStars: 8,
    zones: [
      zone('sticker', 'target', [{ x: 0.15, y: 0.15 }, { x: 0.85, y: 0.15 }, { x: 0.85, y: 0.8 }, { x: 0.15, y: 0.8 }], '贴纸'),
      zone('frame-top', 'forbidden', [{ x: 0, y: 0 }, { x: 1, y: 0 }, { x: 1, y: 0.12 }, { x: 0, y: 0.12 }], '车窗上框', 2),
      zone('frame-bot', 'forbidden', [{ x: 0, y: 0.85 }, { x: 1, y: 0.85 }, { x: 1, y: 1 }, { x: 0, y: 1 }], '车窗下框', 2),
    ],
    stages: [
      stage('peel', '撕除贴纸', ['scraper'], 0.4, 'scraper', '小心撕掉贴纸主体'),
      stage('clean', '清理残胶', ['brush'], 0.68, 'brush', '用刷子清理残留胶水'),
    ],
    themeRule: themeRules.sticker,
    newMechanic: undefined,
    reward: { stars: 5, toolSkins: [], albumEntries: ['album.level.07'], sceneUnlocks: [] },
  },
  // Lv8: 老房子的裂缝修补 — 需Lv4-Lv6均≥2★
  {
    id: 'level.08',
    chapter: 2,
    title: '老房子的裂缝修补',
    scenarioName: '老房子的裂缝修补',
    theme: 'hole',
    difficultyRating: 5,
    unlockRequirement: unlock([lv(4), lv(5), lv(6)], 2),
    beforeAsset: 'textures/levels/level.08/before',
    maskAsset: 'textures/levels/level.08/mask',
    afterAsset: 'textures/levels/level.08/after',
    shareCardAsset: 'textures/share/level.08',
    targetCoverage: 1.0,
    timeLimitSeconds: 145,
    allowedTools: ['scraper', 'brush', 'sponge', 'roller'],
    maxMistakesForFiveStars: 8,
    zones: [
      zone('crack', 'target', [{ x: 0.35, y: 0.1 }, { x: 0.65, y: 0.1 }, { x: 0.65, y: 0.9 }, { x: 0.35, y: 0.9 }], '裂缝'),
      zone('wall-left', 'sensitive', [{ x: 0, y: 0 }, { x: 0.3, y: 0 }, { x: 0.3, y: 1 }, { x: 0, y: 1 }], '左墙面', 1),
      zone('wall-right', 'sensitive', [{ x: 0.7, y: 0 }, { x: 1, y: 0 }, { x: 1, y: 1 }, { x: 0.7, y: 1 }], '右墙面', 1),
    ],
    stages: [
      stage('clean', '清理裂缝', ['scraper'], 0.3, 'scraper', '清理裂缝中的松动部分'),
      stage('fill', '填充修补', ['brush'], 0.55, 'brush', '将填充物填入裂缝'),
      stage('smooth', '打磨平整', ['sponge'], 0.68, 'sponge', '打磨表面使其平整'),
    ],
    themeRule: themeRules.hole,
    newMechanic: undefined,
    reward: { stars: 5, toolSkins: [], albumEntries: ['album.level.08'], sceneUnlocks: ['scene.chapter.3'] },
  },
  // Lv9: 阳台木地板重生 — 需Lv8≥2★
  {
    id: 'level.09',
    chapter: 2,
    title: '阳台木地板重生',
    scenarioName: '阳台木地板重生',
    theme: 'floor',
    difficultyRating: 5,
    unlockRequirement: unlock([lv(8)], 2),
    beforeAsset: 'textures/levels/level.09/before',
    maskAsset: 'textures/levels/level.09/mask',
    afterAsset: 'textures/levels/level.09/after',
    shareCardAsset: 'textures/share/level.09',
    targetCoverage: 1.0,
    timeLimitSeconds: 145,
    allowedTools: ['scraper', 'brush', 'sponge', 'roller'],
    maxMistakesForFiveStars: 8,
    zones: [
      zone('plank-main', 'target', [{ x: 0.05, y: 0.05 }, { x: 0.95, y: 0.05 }, { x: 0.95, y: 0.9 }, { x: 0.05, y: 0.9 }], '地板主面'),
      zone('drain', 'preserve', [{ x: 0.42, y: 0.42 }, { x: 0.58, y: 0.42 }, { x: 0.58, y: 0.58 }, { x: 0.42, y: 0.58 }], '排水口', 3),
    ],
    stages: [
      stage('scrape', '刮除旧漆', ['scraper'], 0.35, 'scraper', '刮掉地板上的旧漆层'),
      stage('wax', '打蜡抛光', ['sponge'], 0.68, 'sponge', '均匀打蜡使地板重生'),
    ],
    themeRule: themeRules.floor,
    newMechanic: undefined,
    reward: { stars: 5, toolSkins: [], albumEntries: ['album.level.09'], sceneUnlocks: [] },
  },
  // Lv10: 古董梳妆台修复 — 需Lv6-Lv9均≥2★
  {
    id: 'level.10',
    chapter: 2,
    title: '古董梳妆台修复',
    scenarioName: '古董梳妆台修复',
    theme: 'furniture',
    difficultyRating: 6,
    unlockRequirement: unlock([lv(6), lv(7), lv(8), lv(9)], 2),
    beforeAsset: 'textures/levels/level.10/before',
    maskAsset: 'textures/levels/level.10/mask',
    afterAsset: 'textures/levels/level.10/after',
    shareCardAsset: 'textures/share/level.10',
    targetCoverage: 1.0,
    timeLimitSeconds: 140,
    allowedTools: ['scraper', 'brush', 'sponge', 'roller'],
    maxMistakesForFiveStars: 8,
    zones: [
      zone('surface', 'target', [{ x: 0.08, y: 0.12 }, { x: 0.92, y: 0.12 }, { x: 0.92, y: 0.82 }, { x: 0.08, y: 0.82 }], '梳妆台表面'),
      zone('mirror', 'preserve', [{ x: 0.3, y: 0 }, { x: 0.7, y: 0 }, { x: 0.7, y: 0.1 }, { x: 0.3, y: 0.1 }], '镜面', 3),
      zone('carving', 'forbidden', [{ x: 0.4, y: 0.85 }, { x: 0.6, y: 0.85 }, { x: 0.6, y: 1 }, { x: 0.4, y: 1 }], '底部雕花', 2),
    ],
    stages: [
      stage('scrape', '刮除旧漆', ['scraper'], 0.4, 'scraper', '小心刮除旧漆，避开雕花！'),
      stage('polish', '打磨抛光', ['sponge'], 0.68, 'sponge', '用海绵轻柔打磨'),
    ],
    themeRule: themeRules.furniture,
    newMechanic: undefined,
    reward: { stars: 5, toolSkins: [], albumEntries: ['album.level.10'], sceneUnlocks: [] },
  },
];

/**
 * 第 3 章：精通 (Lv11-Lv15) — 多机制叠加
 */
const chapter3Levels: readonly LevelConfig[] = [
  // Lv11: 手机碎屏急救 — 需总星数≥25且Lv8-Lv10均≥4★
  {
    id: 'level.11',
    chapter: 3,
    title: '手机碎屏急救',
    scenarioName: '手机碎屏急救',
    theme: 'phone',
    difficultyRating: 6,
    unlockRequirement: unlock([lv(8), lv(9), lv(10)], 4, 25),
    beforeAsset: 'textures/levels/level.11/before',
    maskAsset: 'textures/levels/level.11/mask',
    afterAsset: 'textures/levels/level.11/after',
    shareCardAsset: 'textures/share/level.11',
    targetCoverage: 1.0,
    timeLimitSeconds: 80,
    allowedTools: ['scraper', 'brush', 'sponge', 'roller'],
    maxMistakesForFiveStars: 3,
    zones: [
      zone('screen', 'target', [{ x: 0.1, y: 0.08 }, { x: 0.9, y: 0.08 }, { x: 0.9, y: 0.92 }, { x: 0.1, y: 0.92 }], '屏幕'),
      zone('camera', 'preserve', [{ x: 0.4, y: 0 }, { x: 0.6, y: 0 }, { x: 0.6, y: 0.06 }, { x: 0.4, y: 0.06 }], '摄像头', 4),
      zone('speaker', 'sensitive', [{ x: 0.3, y: 0.06 }, { x: 0.7, y: 0.06 }, { x: 0.7, y: 0.08 }, { x: 0.3, y: 0.08 }], '听筒', 2),
    ],
    stages: [
      stage('clean', '粗清洁', ['scraper'], 0.4, 'scraper', '刮除屏幕上的大块污渍'),
      stage('fine', '精清洁', ['brush'], 0.8, 'brush', '用刷子精细清洁，注意避开摄像头！'),
    ],
    themeRule: themeRules.phone,
    newMechanic: undefined,
    reward: { stars: 5, toolSkins: [], albumEntries: ['album.level.11'], sceneUnlocks: [] },
  },
  // Lv12: 外墙涂鸦清除 — 需总星数≥28且Lv11≥4★
  {
    id: 'level.12',
    chapter: 3,
    title: '外墙涂鸦清除',
    scenarioName: '外墙涂鸦清除',
    theme: 'wall',
    difficultyRating: 7,
    unlockRequirement: unlock([lv(11)], 4, 28),
    beforeAsset: 'textures/levels/level.12/before',
    maskAsset: 'textures/levels/level.12/mask',
    afterAsset: 'textures/levels/level.12/after',
    shareCardAsset: 'textures/share/level.12',
    targetCoverage: 1.0,
    timeLimitSeconds: 75,
    allowedTools: ['scraper', 'brush', 'sponge', 'roller'],
    maxMistakesForFiveStars: 2,
    zones: [
      zone('graffiti', 'target', [{ x: 0.15, y: 0.15 }, { x: 0.85, y: 0.15 }, { x: 0.85, y: 0.8 }, { x: 0.15, y: 0.8 }], '涂鸦区域'),
      zone('ac-unit', 'preserve', [{ x: 0.7, y: 0.6 }, { x: 0.9, y: 0.6 }, { x: 0.9, y: 0.85 }, { x: 0.7, y: 0.85 }], '空调外机', 3),
      zone('window-sill', 'forbidden', [{ x: 0.05, y: 0.82 }, { x: 0.6, y: 0.82 }, { x: 0.6, y: 0.92 }, { x: 0.05, y: 0.92 }], '窗台', 2),
    ],
    stages: [
      stage('scrape', '刮除涂鸦', ['scraper'], 0.35, 'scraper', '刮掉外墙上的涂鸦'),
      stage('wash', '清洗墙面', ['brush'], 0.6, 'brush', '用刷子清洗涂鸦残留'),
      stage('touch', '细节修饰', ['sponge'], 0.8, 'sponge', '用海绵做最后的修饰'),
    ],
    themeRule: themeRules.wall,
    newMechanic: undefined,
    reward: { stars: 5, toolSkins: [], albumEntries: ['album.level.12'], sceneUnlocks: [] },
  },
  // Lv13: 冰箱贴纸大作战 — 需Lv11-Lv12均≥4★
  {
    id: 'level.13',
    chapter: 3,
    title: '冰箱贴纸大作战',
    scenarioName: '冰箱贴纸大作战',
    theme: 'sticker',
    difficultyRating: 7,
    unlockRequirement: unlock([lv(11), lv(12)], 4),
    beforeAsset: 'textures/levels/level.13/before',
    maskAsset: 'textures/levels/level.13/mask',
    afterAsset: 'textures/levels/level.13/after',
    shareCardAsset: 'textures/share/level.13',
    targetCoverage: 1.0,
    timeLimitSeconds: 75,
    allowedTools: ['scraper', 'brush', 'sponge', 'roller'],
    maxMistakesForFiveStars: 2,
    zones: [
      zone('sticker-main', 'target', [{ x: 0.1, y: 0.1 }, { x: 0.9, y: 0.1 }, { x: 0.9, y: 0.85 }, { x: 0.1, y: 0.85 }], '贴纸'),
      zone('door-handle', 'preserve', [{ x: 0.02, y: 0.3 }, { x: 0.08, y: 0.3 }, { x: 0.08, y: 0.65 }, { x: 0.02, y: 0.65 }], '门把手', 3),
      zone('seal', 'sensitive', [{ x: 0.92, y: 0.1 }, { x: 1, y: 0.1 }, { x: 1, y: 0.85 }, { x: 0.92, y: 0.85 }], '密封条', 2),
    ],
    stages: [
      stage('peel', '撕除贴纸', ['scraper'], 0.4, 'scraper', '小心撕掉贴纸，别碰门把手！'),
      stage('clean', '清理冰箱面', ['brush'], 0.8, 'brush', '清理冰箱表面的残胶'),
    ],
    themeRule: themeRules.sticker,
    newMechanic: undefined,
    reward: { stars: 5, toolSkins: [], albumEntries: ['album.level.13'], sceneUnlocks: [] },
  },
  // Lv14: 天花板漏水修补 — 需Lv11-Lv13均≥4★
  {
    id: 'level.14',
    chapter: 3,
    title: '天花板漏水修补',
    scenarioName: '天花板漏水修补',
    theme: 'hole',
    difficultyRating: 8,
    unlockRequirement: unlock([lv(11), lv(12), lv(13)], 4),
    beforeAsset: 'textures/levels/level.14/before',
    maskAsset: 'textures/levels/level.14/mask',
    afterAsset: 'textures/levels/level.14/after',
    shareCardAsset: 'textures/share/level.14',
    targetCoverage: 1.0,
    timeLimitSeconds: 70,
    allowedTools: ['scraper', 'brush', 'sponge', 'roller'],
    maxMistakesForFiveStars: 2,
    zones: [
      zone('leak-area', 'target', [{ x: 0.25, y: 0.25 }, { x: 0.75, y: 0.25 }, { x: 0.75, y: 0.7 }, { x: 0.25, y: 0.7 }], '漏水区域'),
      zone('light', 'preserve', [{ x: 0.42, y: 0.72 }, { x: 0.58, y: 0.72 }, { x: 0.58, y: 0.88 }, { x: 0.42, y: 0.88 }], '灯具', 3),
      zone('wire', 'sensitive', [{ x: 0.78, y: 0.3 }, { x: 0.85, y: 0.3 }, { x: 0.85, y: 0.7 }, { x: 0.78, y: 0.7 }], '电线', 2),
    ],
    stages: [
      stage('clean', '清理漏水区', ['scraper'], 0.3, 'scraper', '清理松动和发霉部分'),
      stage('fill', '填充修补', ['brush'], 0.55, 'brush', '填充修补材料'),
      stage('smooth', '打磨上漆', ['sponge'], 0.82, 'sponge', '打磨表面并上色'),
    ],
    themeRule: themeRules.hole,
    newMechanic: undefined,
    reward: { stars: 5, toolSkins: [], albumEntries: ['album.level.14'], sceneUnlocks: ['scene.chapter.4'] },
  },
  // Lv15: 楼梯扶手翻新 — 需Lv11-Lv14均≥4★
  {
    id: 'level.15',
    chapter: 3,
    title: '楼梯扶手翻新',
    scenarioName: '楼梯扶手翻新',
    theme: 'furniture',
    difficultyRating: 8,
    unlockRequirement: unlock([lv(11), lv(12), lv(13), lv(14)], 4),
    beforeAsset: 'textures/levels/level.15/before',
    maskAsset: 'textures/levels/level.15/mask',
    afterAsset: 'textures/levels/level.15/after',
    shareCardAsset: 'textures/share/level.15',
    targetCoverage: 1.0,
    timeLimitSeconds: 70,
    allowedTools: ['scraper', 'brush', 'sponge', 'roller'],
    maxMistakesForFiveStars: 2,
    zones: [
      zone('railing', 'target', [{ x: 0.05, y: 0.1 }, { x: 0.95, y: 0.1 }, { x: 0.95, y: 0.85 }, { x: 0.05, y: 0.85 }], '扶手'),
      zone('carving-1', 'forbidden', [{ x: 0.2, y: 0.88 }, { x: 0.3, y: 0.88 }, { x: 0.3, y: 1 }, { x: 0.2, y: 1 }], '雕花柱1', 2),
      zone('carving-2', 'forbidden', [{ x: 0.45, y: 0.88 }, { x: 0.55, y: 0.88 }, { x: 0.55, y: 1 }, { x: 0.45, y: 1 }], '雕花柱2', 2),
      zone('carving-3', 'forbidden', [{ x: 0.7, y: 0.88 }, { x: 0.8, y: 0.88 }, { x: 0.8, y: 1 }, { x: 0.7, y: 1 }], '雕花柱3', 2),
      zone('top-decor', 'preserve', [{ x: 0.45, y: 0 }, { x: 0.55, y: 0 }, { x: 0.55, y: 0.08 }, { x: 0.45, y: 0.08 }], '顶部装饰', 3),
    ],
    stages: [
      stage('scrape', '刮除旧漆', ['scraper'], 0.4, 'scraper', '刮掉扶手上的旧漆'),
      stage('polish', '打磨上光', ['sponge'], 0.82, 'sponge', '打磨扶手使其光滑'),
    ],
    themeRule: themeRules.furniture,
    newMechanic: undefined,
    reward: { stars: 5, toolSkins: [], albumEntries: ['album.level.15'], sceneUnlocks: [] },
  },
];

/**
 * 第 4 章：大师 (Lv16-Lv20) — 极限挑战
 */
const chapter4Levels: readonly LevelConfig[] = [
  // Lv16: 平板电脑深度清洁 — 需总星数≥40且Lv11-Lv15均≥5★
  {
    id: 'level.16',
    chapter: 4,
    title: '平板电脑深度清洁',
    scenarioName: '平板电脑深度清洁',
    theme: 'phone',
    difficultyRating: 8,
    unlockRequirement: unlock([lv(11), lv(12), lv(13), lv(14), lv(15)], 5, 40),
    beforeAsset: 'textures/levels/level.16/before',
    maskAsset: 'textures/levels/level.16/mask',
    afterAsset: 'textures/levels/level.16/after',
    shareCardAsset: 'textures/share/level.16',
    targetCoverage: 1.0,
    timeLimitSeconds: 65,
    allowedTools: ['scraper', 'brush', 'sponge', 'roller'],
    maxMistakesForFiveStars: 2,
    zones: [
      zone('screen', 'target', [{ x: 0.08, y: 0.06 }, { x: 0.92, y: 0.06 }, { x: 0.92, y: 0.94 }, { x: 0.08, y: 0.94 }], '屏幕'),
      zone('camera', 'preserve', [{ x: 0.44, y: 0 }, { x: 0.56, y: 0 }, { x: 0.56, y: 0.05 }, { x: 0.44, y: 0.05 }], '摄像头', 4),
      zone('fingerprint', 'sensitive', [{ x: 0.44, y: 0.94 }, { x: 0.56, y: 0.94 }, { x: 0.56, y: 1 }, { x: 0.44, y: 1 }], '指纹传感器', 2),
      zone('speaker-top', 'sensitive', [{ x: 0.3, y: 0.05 }, { x: 0.7, y: 0.05 }, { x: 0.7, y: 0.06 }, { x: 0.3, y: 0.06 }], '听筒', 2),
    ],
    stages: [
      stage('rough', '粗清洁', ['scraper'], 0.3, 'scraper', '刮除屏幕上的大块污渍'),
      stage('fine', '精细清洁', ['brush'], 0.6, 'brush', '用刷子精细清洁'),
      stage('polish', '抛光', ['sponge'], 0.84, 'sponge', '用海绵抛光屏幕'),
    ],
    themeRule: themeRules.phone,
    newMechanic: undefined,
    reward: { stars: 5, toolSkins: [], albumEntries: ['album.level.16'], sceneUnlocks: [] },
  },
  // Lv17: 别墅外墙大翻新 — 需Lv16≥4★且总星数≥45
  {
    id: 'level.17',
    chapter: 4,
    title: '别墅外墙大翻新',
    scenarioName: '别墅外墙大翻新',
    theme: 'wall',
    difficultyRating: 9,
    unlockRequirement: unlock([lv(16)], 4, 45),
    beforeAsset: 'textures/levels/level.17/before',
    maskAsset: 'textures/levels/level.17/mask',
    afterAsset: 'textures/levels/level.17/after',
    shareCardAsset: 'textures/share/level.17',
    targetCoverage: 1.0,
    timeLimitSeconds: 60,
    allowedTools: ['scraper', 'brush', 'sponge', 'roller'],
    maxMistakesForFiveStars: 1,
    zones: [
      zone('wall-main', 'target', [{ x: 0.05, y: 0.05 }, { x: 0.95, y: 0.05 }, { x: 0.95, y: 0.95 }, { x: 0.05, y: 0.95 }], '墙面'),
      zone('window-1', 'preserve', [{ x: 0.1, y: 0.15 }, { x: 0.3, y: 0.15 }, { x: 0.3, y: 0.45 }, { x: 0.1, y: 0.45 }], '窗户1', 3),
      zone('window-2', 'preserve', [{ x: 0.7, y: 0.15 }, { x: 0.9, y: 0.15 }, { x: 0.9, y: 0.45 }, { x: 0.7, y: 0.45 }], '窗户2', 3),
      zone('window-3', 'preserve', [{ x: 0.35, y: 0.6 }, { x: 0.55, y: 0.6 }, { x: 0.55, y: 0.85 }, { x: 0.35, y: 0.85 }], '窗户3', 3),
      zone('balcony', 'forbidden', [{ x: 0.15, y: 0.88 }, { x: 0.75, y: 0.88 }, { x: 0.75, y: 0.98 }, { x: 0.15, y: 0.98 }], '阳台', 2),
    ],
    stages: [
      stage('scrape', '刮除旧漆', ['scraper'], 0.35, 'scraper', '刮掉外墙上的旧漆层'),
      stage('prime', '刷底漆', ['brush'], 0.6, 'brush', '刷上底漆'),
      stage('paint', '滚涂新漆', ['sponge'], 0.84, 'sponge', '均匀涂抹新漆'),
    ],
    themeRule: themeRules.wall,
    newMechanic: undefined,
    reward: { stars: 5, toolSkins: [], albumEntries: ['album.level.17'], sceneUnlocks: [] },
  },
  // Lv18: 全屋木地板翻新 — 需Lv12-Lv17均≥4★
  {
    id: 'level.18',
    chapter: 4,
    title: '全屋木地板翻新',
    scenarioName: '全屋木地板翻新',
    theme: 'floor',
    difficultyRating: 9,
    unlockRequirement: unlock([lv(12), lv(13), lv(14), lv(15), lv(16), lv(17)], 4),
    beforeAsset: 'textures/levels/level.18/before',
    maskAsset: 'textures/levels/level.18/mask',
    afterAsset: 'textures/levels/level.18/after',
    shareCardAsset: 'textures/share/level.18',
    targetCoverage: 1.0,
    timeLimitSeconds: 60,
    allowedTools: ['scraper', 'brush', 'sponge', 'roller'],
    maxMistakesForFiveStars: 1,
    zones: [
      zone('floor-main', 'target', [{ x: 0.05, y: 0.05 }, { x: 0.95, y: 0.05 }, { x: 0.95, y: 0.92 }, { x: 0.05, y: 0.92 }], '地板主面'),
      zone('threshold-1', 'preserve', [{ x: 0.4, y: 0.93 }, { x: 0.6, y: 0.93 }, { x: 0.6, y: 1 }, { x: 0.4, y: 1 }], '门槛1', 3),
      zone('threshold-2', 'preserve', [{ x: 0, y: 0 }, { x: 0.2, y: 0 }, { x: 0.2, y: 0.05 }, { x: 0, y: 0.05 }], '门槛2', 3),
      zone('heat-vent', 'sensitive', [{ x: 0.75, y: 0.4 }, { x: 0.85, y: 0.4 }, { x: 0.85, y: 0.55 }, { x: 0.75, y: 0.55 }], '地暖口', 2),
    ],
    stages: [
      stage('scrape', '刮除旧漆', ['scraper'], 0.35, 'scraper', '刮掉旧漆层，注意避开地暖口'),
      stage('wax', '打蜡', ['brush'], 0.6, 'brush', '均匀打蜡'),
      stage('polish', '抛光', ['sponge'], 0.84, 'sponge', '抛光地板'),
    ],
    themeRule: themeRules.floor,
    newMechanic: undefined,
    reward: { stars: 5, toolSkins: [], albumEntries: ['album.level.18'], sceneUnlocks: [] },
  },
  // Lv19: 百年古宅修复 — 需Lv12/Lv14/Lv15/Lv16/Lv18均≥5★且总星数≥55
  {
    id: 'level.19',
    chapter: 4,
    title: '百年古宅修复',
    scenarioName: '百年古宅修复',
    theme: 'furniture',
    difficultyRating: 10,
    unlockRequirement: unlock([lv(12), lv(14), lv(15), lv(16), lv(18)], 5, 55),
    beforeAsset: 'textures/levels/level.19/before',
    maskAsset: 'textures/levels/level.19/mask',
    afterAsset: 'textures/levels/level.19/after',
    shareCardAsset: 'textures/share/level.19',
    targetCoverage: 1.0,
    timeLimitSeconds: 55,
    allowedTools: ['scraper', 'brush', 'sponge', 'roller'],
    maxMistakesForFiveStars: 1,
    zones: [
      zone('surface-main', 'target', [{ x: 0.1, y: 0.1 }, { x: 0.9, y: 0.1 }, { x: 0.9, y: 0.85 }, { x: 0.1, y: 0.85 }], '古宅表面'),
      zone('carving-1', 'forbidden', [{ x: 0.15, y: 0.88 }, { x: 0.25, y: 0.88 }, { x: 0.25, y: 1 }, { x: 0.15, y: 1 }], '雕花1', 2),
      zone('carving-2', 'forbidden', [{ x: 0.35, y: 0.88 }, { x: 0.45, y: 0.88 }, { x: 0.45, y: 1 }, { x: 0.35, y: 1 }], '雕花2', 2),
      zone('carving-3', 'forbidden', [{ x: 0.55, y: 0.88 }, { x: 0.65, y: 0.88 }, { x: 0.65, y: 1 }, { x: 0.55, y: 1 }], '雕花3', 2),
      zone('carving-4', 'forbidden', [{ x: 0.75, y: 0.88 }, { x: 0.85, y: 0.88 }, { x: 0.85, y: 1 }, { x: 0.75, y: 1 }], '雕花4', 2),
      zone('carving-5', 'forbidden', [{ x: 0.4, y: 0 }, { x: 0.6, y: 0 }, { x: 0.6, y: 0.08 }, { x: 0.4, y: 0.08 }], '雕花5', 2),
      zone('lock', 'preserve', [{ x: 0.45, y: 0.4 }, { x: 0.55, y: 0.4 }, { x: 0.55, y: 0.55 }, { x: 0.45, y: 0.55 }], '古董锁', 3),
      zone('inlay', 'sensitive', [{ x: 0.2, y: 0.3 }, { x: 0.35, y: 0.3 }, { x: 0.35, y: 0.5 }, { x: 0.2, y: 0.5 }], '镶嵌装饰', 2),
    ],
    stages: [
      stage('scrape', '刮除旧漆', ['scraper'], 0.35, 'scraper', '小心刮除，5处雕花不能碰！'),
      stage('restore', '修复表面', ['brush'], 0.6, 'brush', '用刷子修复表面'),
      stage('polish', '抛光打蜡', ['sponge'], 0.86, 'sponge', '最后抛光使古宅重现光彩'),
    ],
    themeRule: themeRules.furniture,
    newMechanic: undefined,
    reward: { stars: 5, toolSkins: [], albumEntries: ['album.level.19'], sceneUnlocks: [] },
  },
  // Lv20: 神殿壁画修复 — 高难关卡，需Lv1-Lv18均≥3★（原5★门槛过高形成内容墙）
  {
    id: 'level.20',
    chapter: 4,
    title: '神殿壁画修复',
    scenarioName: '神殿壁画修复',
    theme: 'wall',
    difficultyRating: 10,
    unlockRequirement: unlock(
      [lv(1), lv(2), lv(3), lv(4), lv(5), lv(6), lv(7), lv(8), lv(9), lv(10), lv(11), lv(12), lv(13), lv(14), lv(15), lv(16), lv(17), lv(18)],
      3,
    ),
    beforeAsset: 'textures/levels/level.20/before',
    maskAsset: 'textures/levels/level.20/mask',
    afterAsset: 'textures/levels/level.20/after',
    shareCardAsset: 'textures/share/level.20',
    targetCoverage: 1.0,
    timeLimitSeconds: 90,
    allowedTools: ['scraper'],
    maxMistakesForFiveStars: 0,
    zones: [
      zone('wall-area', 'target', [{ x: 0.05, y: 0.05 }, { x: 0.95, y: 0.05 }, { x: 0.95, y: 0.95 }, { x: 0.05, y: 0.95 }], '墙面'),
      zone('mural-l', 'preserve', [{ x: 0.05, y: 0.2 }, { x: 0.3, y: 0.2 }, { x: 0.3, y: 0.7 }, { x: 0.05, y: 0.7 }], '壁画·左', 3),
      zone('mural-c', 'preserve', [{ x: 0.35, y: 0.15 }, { x: 0.65, y: 0.15 }, { x: 0.65, y: 0.75 }, { x: 0.35, y: 0.75 }], '壁画·中', 3),
      zone('mural-r', 'preserve', [{ x: 0.7, y: 0.2 }, { x: 0.95, y: 0.2 }, { x: 0.95, y: 0.7 }, { x: 0.7, y: 0.7 }], '壁画·右', 3),
      zone('gold-top', 'forbidden', [{ x: 0.2, y: 0 }, { x: 0.8, y: 0 }, { x: 0.8, y: 0.05 }, { x: 0.2, y: 0.05 }], '金箔·上', 2),
      zone('gold-bot', 'forbidden', [{ x: 0.2, y: 0.95 }, { x: 0.8, y: 0.95 }, { x: 0.8, y: 1 }, { x: 0.2, y: 1 }], '金箔·下', 2),
    ],
    stages: [
      stage('scrape', '刮除旧漆层', ['scraper'], 0.3, 'scraper', '小心刮除，避开壁画！'),
      stage('prime', '刷底漆', ['scraper'], 0.55, 'scraper', '涂抹底漆'),
      stage('paint', '滚涂新漆', ['scraper'], 0.75, 'scraper', '均匀涂刷新漆'),
      stage('detail', '细节修饰', ['scraper'], 0.88, 'scraper', '最后的修饰，不能有任何失误！'),
    ],
    themeRule: themeRules.wall,
    newMechanic: undefined,
    reward: { stars: 5, toolSkins: ['tool.skin.master.scraper'], albumEntries: ['album.level.20', 'album.secret'], sceneUnlocks: ['scene.chapter.final', 'scene.hidden_sanctuary'] },
  },
];

/**
 * 第 21 关：隐藏关卡 — 芯片级屏幕修复
 */
const level21Secret: LevelConfig = {
  id: 'level.21',
  chapter: 5,
  title: '芯片级屏幕修复',
  scenarioName: '芯片级屏幕修复',
  theme: 'phone',
  difficultyRating: 10,
  beforeAsset: 'textures/levels/level.21/before',
  maskAsset: 'textures/levels/level.21/mask',
  afterAsset: 'textures/levels/level.21/after',
  shareCardAsset: 'textures/share/level.21',
  targetCoverage: 1.0,
  timeLimitSeconds: 60,
  allowedTools: ['scraper'],
  maxMistakesForFiveStars: 0,
  zones: [
    zone('screen-main', 'target', [{ x: 0.08, y: 0.05 }, { x: 0.92, y: 0.05 }, { x: 0.92, y: 0.95 }, { x: 0.08, y: 0.95 }], '屏幕主面'),
    zone('micro-camera-1', 'preserve', [{ x: 0.2, y: 0 }, { x: 0.3, y: 0 }, { x: 0.3, y: 0.04 }, { x: 0.2, y: 0.04 }], '微摄像头1', 4),
    zone('micro-camera-2', 'preserve', [{ x: 0.7, y: 0 }, { x: 0.8, y: 0 }, { x: 0.8, y: 0.04 }, { x: 0.7, y: 0.04 }], '微摄像头2', 4),
    zone('sensor-1', 'sensitive', [{ x: 0.35, y: 0.04 }, { x: 0.5, y: 0.04 }, { x: 0.5, y: 0.05 }, { x: 0.35, y: 0.05 }], '超声波传感器1', 2),
    zone('sensor-2', 'sensitive', [{ x: 0.5, y: 0.04 }, { x: 0.65, y: 0.04 }, { x: 0.65, y: 0.05 }, { x: 0.5, y: 0.05 }], '超声波传感器2', 2),
    zone('sensor-3', 'sensitive', [{ x: 0.35, y: 0.95 }, { x: 0.5, y: 0.95 }, { x: 0.5, y: 0.96 }, { x: 0.35, y: 0.96 }], '超声波传感器3', 2),
    zone('sensor-4', 'sensitive', [{ x: 0.5, y: 0.95 }, { x: 0.65, y: 0.95 }, { x: 0.65, y: 0.96 }, { x: 0.5, y: 0.96 }], '超声波传感器4', 2),
  ],
  stages: [
    stage('rough', '粗清洁', ['scraper'], 0.25, 'scraper', '小心刮除表面污渍'),
    stage('fine', '精细清洁', ['scraper'], 0.55, 'scraper', '避开所有传感器！'),
    stage('polish', '抛光', ['scraper'], 0.8, 'scraper', '完美抛光'),
    stage('detail', '极致细节', ['scraper'], 0.9, 'scraper', '零失误修饰，神之一手！'),
  ],
  themeRule: themeRules.phone,
  newMechanic: undefined,
  reward: { stars: 5, toolSkins: ['tool.skin.legend.divine_scraper'], albumEntries: ['album.level.21', 'album.ultimate'], sceneUnlocks: ['scene.god_tier'] },
};

export const levelConfigs: readonly LevelConfig[] = [
  ...chapter1Levels,
  ...chapter2Levels,
  ...chapter3Levels,
  ...chapter4Levels,
  level21Secret,
];

export function getLevelConfig(levelId: string): LevelConfig {
  const level = levelConfigs.find((candidate) => candidate.id === levelId);
  if (!level) {
    throw new Error(`Unknown level config: ${levelId}`);
  }
  return level;
}
