import type { StoryBeat } from '../domain/narrative.ts';

/**
 * 故事节拍配置（单一真源）—— 剧本文案按章节组织。
 * 与 config/levels.ts 同级的 TS 配置约定：编译期类型校验、无资源加载竞态。
 * 注意：原 assets/resources/stories/*.json 与 GameApp 内联副本已合并至此。
 */

/** 按章节（关卡章节 1-5）组织的故事节拍 */
export const STORY_BEATS_BY_CHAPTER: Readonly<Record<number, readonly StoryBeat[]>> = {
  1: [
    {"id": "lv1_intro", "trigger": {"type": "level_start", "levelId": 1}, "content": {"character": "narrator", "text": "奶奶最爱在这做红烧肉，油烟十年积成了这层\"锦绣\"..."}},
    {"id": "lv1_mid_30", "trigger": {"type": "coverage_reach", "levelId": 1, "percent": 30}, "content": {"character": "tool_scraper", "text": "*刮刀轻哼*：这油污顽固，得顺着纹路来，别急..."}},
    {"id": "lv1_mid_60", "trigger": {"type": "coverage_reach", "levelId": 1, "percent": 60}, "content": {"character": "client", "text": "哎呀，这瓷砖底下藏着我画的小猫呢！轻点刮..."}},
    {"id": "lv1_outro", "trigger": {"type": "level_complete", "levelId": 1, "stars": 3}, "content": {"character": "narrator", "text": "油污退去，记忆浮现。奶奶的红烧肉，又可以做给孙子吃了。"}},
  ],
  2: [
    {"id": "lv2_intro", "trigger": {"type": "level_start", "levelId": 2}, "content": {"character": "client", "text": "这面墙是孩子画满贴纸又撕掉后留下的痕迹..."}},
    {"id": "lv2_mid_30", "trigger": {"type": "coverage_reach", "levelId": 2, "percent": 30}, "content": {"character": "tool_scraper", "text": "*轻轻铲起*：这层胶纸还挺结实..."}},
    {"id": "lv2_mid_60", "trigger": {"type": "coverage_reach", "levelId": 2, "percent": 60}, "content": {"character": "narrator", "text": "墙面上露出一张笑脸涂鸦——那是上次孩子画的。"}},
    {"id": "lv2_outro", "trigger": {"type": "level_complete", "levelId": 2, "stars": 3}, "content": {"character": "narrator", "text": "墙面重归平整，仿佛什么都没发生过。但记忆里的笑脸，谁也撕不掉。"}},
  ],
  3: [
    {"id": "lv3_intro", "trigger": {"type": "level_start", "levelId": 3}, "content": {"character": "narrator", "text": "阳台的铁架生了锈，风一吹就嘎吱作响..."}},
    {"id": "lv3_mid_30", "trigger": {"type": "coverage_reach", "levelId": 3, "percent": 30}, "content": {"character": "tool_brush", "text": "*刷毛摩擦声*：铁锈比想象中顽固呢。"}},
    {"id": "lv3_mid_60", "trigger": {"type": "coverage_reach", "levelId": 3, "percent": 60}, "content": {"character": "client", "text": "轻点轻点！这是我爷爷留下的花架..."}},
    {"id": "lv3_outro", "trigger": {"type": "level_complete", "levelId": 3, "stars": 3}, "content": {"character": "narrator", "text": "铁架重见光亮，锈迹下是祖父焊接时留下的痕迹。"}},
  ],
  4: [
    {"id": "lv4_intro", "trigger": {"type": "level_start", "levelId": 4}, "content": {"character": "narrator", "text": "厨房的瓷砖缝发黑发霉，油烟味挥之不去..."}},
    {"id": "lv4_mid_30", "trigger": {"type": "coverage_reach", "levelId": 4, "percent": 30}, "content": {"character": "tool_sponge", "text": "*泡沫声*：这霉斑有点深，得反复擦几次。"}},
    {"id": "lv4_mid_60", "trigger": {"type": "coverage_reach", "levelId": 4, "percent": 60}, "content": {"character": "client", "text": "咦，这底下居然还有我当年贴的蓝色小花..."}},
    {"id": "lv4_outro", "trigger": {"type": "level_complete", "levelId": 4, "stars": 3}, "content": {"character": "narrator", "text": "缝隙重归洁白，厨房又有了家的味道。"}},
  ],
  5: [
    {"id": "lv5_intro", "trigger": {"type": "level_start", "levelId": 5}, "content": {"character": "narrator", "text": "书房的木桌上刻满了岁月的痕迹..."}},
    {"id": "lv5_mid_30", "trigger": {"type": "coverage_reach", "levelId": 5, "percent": 30}, "content": {"character": "tool_scraper", "text": "*轻刮*：这层漆得小心，底下木纹是好料子。"}},
    {"id": "lv5_mid_60", "trigger": {"type": "coverage_reach", "levelId": 5, "percent": 60}, "content": {"character": "client", "text": "等等，桌子底下好像有字！是妈妈刻的。"}},
    {"id": "lv5_outro", "trigger": {"type": "level_complete", "levelId": 5, "stars": 3}, "content": {"character": "narrator", "text": "\"给最爱的小宝\" —— 那是妈妈用刀尖刻下的名字。"}},
  ],
};

/** 全部故事节拍（扁平视图，供 NarrativeEngine 使用） */
export const ALL_STORY_BEATS: readonly StoryBeat[] = Object.values(STORY_BEATS_BY_CHAPTER).flat();
