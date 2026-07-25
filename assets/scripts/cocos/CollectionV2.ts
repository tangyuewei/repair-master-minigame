import { resources, JsonAsset } from 'cc';
import type { CollectionCard, ProgressData } from '../domain/types.ts';

export class CollectionV2 {
  private cards: CollectionCard[] = [];
  private unlocked: Set<string> = new Set();
  private loaded = false;

  async init(unlockedIds: readonly string[]): Promise<void> {
    return new Promise((resolve) => {
      resources.load('collections/cards', JsonAsset, (err, asset) => {
        if (!err && asset) {
          const json = (asset as JsonAsset).json as { cards: CollectionCard[] };
          this.cards = json.cards ?? [];
        } else {
          this.cards = [];
        }
        this.unlocked = new Set(unlockedIds);
        this.loaded = true;
        resolve();
      });
    });
  }

  isLoaded(): boolean {
    return this.loaded;
  }

  getAllCards(): readonly CollectionCard[] {
    return this.cards;
  }

  getUnlockedCards(): readonly CollectionCard[] {
    return this.cards.filter(c => this.unlocked.has(c.id));
  }

  getCardById(id: string): CollectionCard | undefined {
    return this.cards.find(c => c.id === id);
  }

  unlockCard(id: string): boolean {
    if (this.unlocked.has(id)) return false;
    this.unlocked.add(id);
    return true;
  }

  isUnlocked(id: string): boolean {
    return this.unlocked.has(id);
  }

  getUnlockedIds(): readonly string[] {
    return [...this.unlocked];
  }

  checkUnlocks(progress: ProgressData): string[] {
    const newlyUnlocked: string[] = [];
    for (const card of this.cards) {
      if (this.unlocked.has(card.id)) continue;
      if (this.evaluateCondition(card.unlockCondition, progress)) {
        this.unlocked.add(card.id);
        newlyUnlocked.push(card.id);
      }
    }
    return newlyUnlocked;
  }

  private evaluateCondition(condition: string, progress: ProgressData): boolean {
    if (condition.startsWith('通关 Lv')) {
      const levelId = parseInt(condition.match(/Lv(\d+)/)?.[1] ?? '0');
      return (progress.highestStarsByLevel[`${levelId}`] ?? 0) > 0;
    }
    if (condition === '无伤通关 5 关') {
      return Object.values(progress.highestStarsByLevel).filter(s => s >= 1 && s === 5).length >= 5;
    }
    if (condition === '全关卡 5 星') {
      return Object.values(progress.highestStarsByLevel).every(s => s >= 5);
    }
    if (condition === '好感度 100') {
      return false;
    }
    return false;
  }
}
