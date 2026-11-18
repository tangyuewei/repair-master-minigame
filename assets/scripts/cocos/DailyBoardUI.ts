import { _decorator, Component, Node, Label, Button, ScrollView, Prefab, instantiate, v3 } from 'cc';
const { ccclass, property } = _decorator;

import type { DailyBoard, DailyCommission, CommissionType, CommissionTemplate } from '../domain/dailyBoard.ts';

@ccclass('DailyBoardUI')
export class DailyBoardUI extends Component {
  @property(ScrollView) scrollView: ScrollView | null = null;
  @property(Prefab) commissionItemPrefab: Prefab | null = null;
  @property(Node) emptyNode: Node | null = null;

  private board: DailyBoard | null = null;
  private commissions: DailyCommission[] = [];

  async init(board: DailyBoard): Promise<void> {
    this.board = board;
    await this.refresh();
  }

  async refresh(): Promise<void> {
    if (!this.board) return;
    const today = new Date().toISOString().slice(0, 10);
    this.commissions = this.board.generateCommissions(today);
    this.render();
  }

  private render(): void {
    const content = this.scrollView?.content;
    if (!content || !this.commissionItemPrefab) return;
    content.destroyAllChildren();

    if (this.commissions.length === 0) {
      if (this.emptyNode) this.emptyNode.active = true;
      return;
    }
    if (this.emptyNode) this.emptyNode.active = false;

    for (const commission of this.commissions) {
      const item = instantiate(this.commissionItemPrefab);
      content.addChild(item);
      this.setupItem(item, commission);
    }
  }

  private setupItem(item: Node, commission: DailyCommission): void {
    const typeLabel = item.getChildByName('TypeLabel')?.getComponent(Label);
    const rewardLabel = item.getChildByName('RewardLabel')?.getComponent(Label);
    const acceptBtn = item.getChildByName('AcceptBtn')?.getComponent(Button);
    const claimedMark = item.getChildByName('ClaimedMark');

    typeLabel && (typeLabel.string = this.getTypeLabel(commission.template.type));
    rewardLabel && (rewardLabel.string = `金币 ${commission.rewards.coins} | 经验 ${commission.rewards.companionExp}`);

    if (commission.completed && !commission.claimed) {
      acceptBtn && (acceptBtn.node.active = true);
      acceptBtn?.node.once('click', () => this.onClaim(commission));
      if (claimedMark) claimedMark.active = false;
    } else if (commission.claimed) {
      acceptBtn && (acceptBtn.node.active = false);
      if (claimedMark) claimedMark.active = true;
    } else {
      acceptBtn && (acceptBtn.node.active = true);
      acceptBtn?.node.once('click', () => this.onAccept(commission));
      if (claimedMark) claimedMark.active = false;
    }
  }

  private getTypeLabel(type: CommissionType): string {
    switch (type) {
      case 'normal': return '日常清理';
      case 'timed': return '限时挑战';
      case 'restricted': return '特殊要求';
      case 'tool_specific': return '伙伴指定';
      default: return '日常清理';
    }
  }

  private onAccept(commission: DailyCommission): void {
    this.node.emit('commission-accepted', commission);
  }

  private onClaim(commission: DailyCommission): void {
    this.node.emit('commission-claim', commission);
  }
}