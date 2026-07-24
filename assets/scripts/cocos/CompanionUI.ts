import { _decorator, Component, Node, Sprite, Label, Button, UITransform, v3, tween, director } from 'cc';
const { ccclass, property } = _decorator;

import type { ToolCompanion, CompanionConfig, CompanionSkillType } from '../../domain/companion.ts';

@ccclass('CompanionUI')
export class CompanionUI extends Component {
  @property(Sprite) avatar: Sprite | null = null;
  @property(Label) nameLabel: Label | null = null;
  @property(Label) levelLabel: Label | null = null;
  @property(Node) skillButton: Node | null = null;
  @property(Label) skillCdLabel: Label | null = null;
  @property(Node) skillEffectNode: Node | null = null;

  private toolId: string = '';
  private companion: ToolCompanion | null = null;
  private cdTimerId: number = 0;

  init(toolId: string, companion: ToolCompanion): void {
    this.toolId = toolId;
    this.companion = companion;
    const config = companion.getConfig();
    this.nameLabel && (this.nameLabel.string = config.name);
    this.refresh();

    if (config.skill.type === 'steamroll' && this.skillButton) {
      this.skillButton.active = true;
      this.skillButton.once('click', () => this.onSkillClick());
    } else if (this.skillButton) {
      this.skillButton.active = false;
    }
  }

  refresh(): void {
    if (!this.companion) return;
    const p = this.companion.getProgress();
    this.levelLabel && (this.levelLabel.string = `Lv.${p.level}`);
    if (this.skillCdLabel) this.skillCdLabel.string = '';
  }

  onStroke(hitTarget: boolean): void {
    if (!this.companion) return;
    this.companion.recordStroke(hitTarget);
    if (this.companion.checkSkillTrigger()) {
      this.showSkillEffect('precision');
    }
  }

  onComboReach(combo: number): void {
    if (!this.companion) return;
    if (this.companion.checkSpreadTrigger(combo)) {
      this.showSkillEffect('spread');
    }
  }

  onForbiddenHit(): boolean {
    if (!this.companion) return false;
    return this.companion.consumeBufferCharge();
  }

  private onSkillClick(): void {
    if (!this.companion?.canUseSteamroll()) return;
    this.node.emit('steamroll-request', { toolId: this.toolId });
    this.startCd();
  }

  private startCd(): void {
    if (!this.companion || !this.skillButton || !this.skillCdLabel) return;
    const cd = this.companion.getConfig().skill.params.cooldownSeconds ?? 60;
    const btnComp = this.skillButton.getComponent(Button);
    if (btnComp) btnComp.interactable = false;
    let remain = cd;
    this.skillCdLabel.string = `${remain}s`;

    this.cdTimerId = setInterval(() => {
      remain--;
      this.skillCdLabel && (this.skillCdLabel.string = `${remain}s`);
      if (remain <= 0) {
        clearInterval(this.cdTimerId);
        this.cdTimerId = 0;
        if (btnComp) btnComp.interactable = true;
        this.skillCdLabel && (this.skillCdLabel.string = '');
      }
    }, 1000);
  }

  private showSkillEffect(type: string): void {
    this.node.emit('skill-triggered', { toolId: this.toolId, type });
    if (this.skillEffectNode) {
      this.skillEffectNode.active = true;
      tween(this.skillEffectNode)
        .to(0.2, { scale: v3(1.2, 1.2, 1) }, { easing: 'backOut' })
        .delay(0.5)
        .to(0.2, { scale: v3(0.8, 0.8, 1), opacity: 0 })
        .call(() => {
          this.skillEffectNode!.active = false;
          this.skillEffectNode!.opacity = 255;
        })
        .start();
    }
  }

  onDestroy(): void {
    if (this.cdTimerId) {
      clearInterval(this.cdTimerId);
      this.cdTimerId = 0;
    }
  }
}