import {
  _decorator,
  Component,
} from 'cc';
import { GameFlowCore, isValidTransition } from '../domain/gameFlow.ts';
import { GameState, type StateChangeCallback } from '../domain/gameFlow.ts';
const { ccclass } = _decorator;

@ccclass('GameFlowController')
export class GameFlowController extends Component {
  private core: GameFlowCore = new GameFlowCore();

  public getState(): GameState {
    return this.core.getState();
  }

  public changeState(newState: GameState): void {
    this.core.changeState(newState);
  }

  public onStateChange(listener: StateChangeCallback): () => void {
    return this.core.onStateChange(listener);
  }

  public isInState(state: GameState): boolean {
    return this.core.isInState(state);
  }

  // 静态导出以便外部使用
  public static isValidTransition = isValidTransition;
}

export { GameState, isValidTransition };