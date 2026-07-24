export interface StoryContent {
  readonly character: 'narrator' | 'tool_scraper' | 'tool_brush' | 'tool_sponge' | 'tool_roller' | 'client';
  readonly text: string;
  readonly portrait?: string;
  readonly voiceLine?: string;
}

export interface StoryReward {
  readonly type: 'coin' | 'collection' | 'tool_skin' | 'bgm' | 'dialogue';
  readonly id: string;
  readonly amount?: number;
}

export type StoryTrigger =
  | { readonly type: 'level_start'; readonly levelId: number }
  | { readonly type: 'coverage_reach'; readonly levelId: number; readonly percent: number }
  | { readonly type: 'level_complete'; readonly levelId: number; readonly stars: number }
  | { readonly type: 'tool_unlock'; readonly toolId: string; readonly stars: number }
  | { readonly type: 'collection_unlock'; readonly collectionId: string };

export interface StoryBeat {
  readonly id: string;
  readonly trigger: StoryTrigger;
  readonly content: StoryContent;
  readonly rewards?: readonly StoryReward[];
}

export class NarrativeEngine {
  private readonly beatsByTrigger: Map<string, StoryBeat[]>;
  private readonly seenBeats: Set<string> = new Set();

  constructor(allBeats: readonly StoryBeat[]) {
    this.beatsByTrigger = new Map();
    for (const beat of allBeats) {
      const key = this.triggerToKey(beat.trigger);
      const arr = this.beatsByTrigger.get(key) ?? [];
      arr.push(beat);
      this.beatsByTrigger.set(key, arr);
    }
  }

  private triggerToKey(trigger: StoryTrigger): string {
    switch (trigger.type) {
      case 'level_start': return `level_start:${trigger.levelId}`;
      case 'coverage_reach': return `coverage_reach:${trigger.levelId}:${trigger.percent}`;
      case 'level_complete': return `level_complete:${trigger.levelId}`;
      case 'tool_unlock': return `tool_unlock:${trigger.toolId}`;
      case 'collection_unlock': return `collection_unlock:${trigger.collectionId}`;
    }
  }

  getTriggeredBeats(trigger: StoryTrigger): readonly StoryBeat[] {
    const key = this.triggerToKey(trigger);
    const beats = this.beatsByTrigger.get(key) ?? [];
    const unseen = beats.filter(b => !this.seenBeats.has(b.id));
    // Auto-mark as seen after retrieval
    this.markBeatsSeen(unseen);
    return unseen;
  }

  markBeatsSeen(beats: readonly StoryBeat[]): void {
    for (const b of beats) this.seenBeats.add(b.id);
  }

  getSeenBeatIds(): readonly string[] {
    return [...this.seenBeats];
  }

  restoreSeenBeats(ids: readonly string[]): void {
    this.seenBeats.clear();
    for (const id of ids) this.seenBeats.add(id);
  }
}