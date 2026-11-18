export const GameState = {
  Loading: 'Loading',
  Menu: 'Menu',
  Playing: 'Playing',
  Paused: 'Paused',
  Result: 'Result',
  Collection: 'Collection',
  Settings: 'Settings',
} as const;

export type GameState = typeof GameState[keyof typeof GameState];

// 定义状态转换规则
const VALID_TRANSITIONS: Record<GameState, readonly GameState[]> = {
  Loading: ['Menu'],
  Menu: ['Playing', 'Settings', 'Collection'],
  Playing: ['Paused', 'Result'],
  Paused: ['Playing', 'Menu'],
  Result: ['Menu', 'Collection', 'Playing'],
  Collection: ['Menu'],
  Settings: ['Menu', 'Playing'],
};

export function isValidTransition(from: GameState, to: GameState): boolean {
  return VALID_TRANSITIONS[from]?.includes(to) ?? false;
}

export type StateChangeCallback = (state: GameState) => void;

export class GameFlowCore {
  private _state: GameState = 'Loading';
  private _listeners: StateChangeCallback[] = [];

  getState(): GameState {
    return this._state;
  }

  changeState(newState: GameState): void {
    if (this._state === newState) return;

    if (!isValidTransition(this._state, newState)) {
      throw new Error(`无效的状态转换: ${this._state} -> ${newState}`);
    }

    this._state = newState;
    this._listeners.forEach(cb => cb(newState));
  }

  onStateChange(listener: StateChangeCallback): () => void {
    this._listeners.push(listener);
    return () => {
      const index = this._listeners.indexOf(listener);
      if (index !== -1) {
        this._listeners.splice(index, 1);
      }
    };
  }

  isInState(state: GameState): boolean {
    return this._state === state;
  }
}
