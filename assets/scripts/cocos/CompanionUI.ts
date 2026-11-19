import { _decorator, Component, Node, UITransform, Graphics, Color, Label, Button, v3, tween } from 'cc';
const { ccclass } = _decorator;

import type { ToolCompanion } from '../domain/companion.ts';

const UI_W = 120;
// 96 高才装得下 名字/等级/技能按钮/CD 四行（2026-11-19：原 80 高四行盒互叠 3~6px，
// 且 CD 行越过卡底 4px）。行距 4，自上而下 34/7/-18/-40。
const UI_H = 96;
const UI_2D = 1 << 25;

@ccclass('CompanionUI')
export class CompanionUI extends Component {
  private toolId = '';
  private companion: ToolCompanion | null = null;
  private cdTimerId: ReturnType<typeof setInterval> | undefined = undefined;

  private nameNode: Node | null = null;
  private levelNode: Node | null = null;
  private skillButton: Node | null = null;
  private skillCdLabel: Label | null = null;
  private skillEffectNode: Node | null = null;

  init(toolId: string, companion: ToolCompanion | null = null): void {
    this.toolId = toolId;
    this.companion = companion;

    if (!companion) {
      this.buildVisuals('');
      return;
    }

    const config = companion.getConfig();
    this.buildVisuals(config.name);
    this.refresh();
    if (config.skill.type === 'steamroll' && this.skillButton) {
      this.skillButton.active = true;
      this.skillButton.on('click', () => this.onSkillClick(), this);
    } else if (this.skillButton) {
      this.skillButton.active = false;
    }
  }

  private buildVisuals(name: string): void {
    const ut = this.node.getComponent(UITransform) || this.node.addComponent(UITransform);
    ut.setContentSize(UI_W, UI_H);

    // 背景卡片
    const bg = new Node('Bg');
    bg.setParent(this.node);
    bg.layer = UI_2D;
    const bgG = bg.addComponent(Graphics);
    bgG.roundRect(-UI_W / 2, -UI_H / 2, UI_W, UI_H, 8);
    bgG.fillColor = new Color(60, 50, 40, 200);
    bgG.fill();
    bgG.stroke();

    // 伙伴名字
    const nNode = new Node('Name');
    nNode.setParent(this.node);
    nNode.layer = UI_2D;
    nNode.setPosition(0, 34, 0); // 盒 [22, 46]
    const nUT = nNode.addComponent(UITransform);
    nUT.setContentSize(UI_W - 12, 28);
    const nLabel = nNode.addComponent(Label);
    nLabel.string = name;
    nLabel.fontSize = 20;
    nLabel.lineHeight = 24;
    nLabel.color = new Color(255, 240, 200);
    nLabel.horizontalAlign = 2;
    this.nameNode = nNode;

    // 等级标签
    const lNode = new Node('Level');
    lNode.setParent(this.node);
    lNode.layer = UI_2D;
    lNode.setPosition(0, 7, 0); // 盒 [-4, 18]
    const lUT = lNode.addComponent(UITransform);
    lUT.setContentSize(UI_W - 12, 22);
    const lLabel = lNode.addComponent(Label);
    lLabel.string = 'Lv.1';
    lLabel.fontSize = 16;
    lLabel.lineHeight = 20;
    lLabel.color = new Color(220, 200, 160);
    lLabel.horizontalAlign = 2;
    this.levelNode = lNode;

    // 技能特效节点（默认隐藏）
    const fx = new Node('SkillFX');
    fx.setParent(this.node);
    fx.layer = UI_2D;
    fx.setPosition(0, 0, 0);
    fx.active = false;
    const fxUT = fx.addComponent(UITransform);
    fxUT.setContentSize(UI_W, UI_H);
    const fxG = fx.addComponent(Graphics);
    fxG.roundRect(-UI_W / 2, -UI_H / 2, UI_W, UI_H, 8);
    fxG.fillColor = new Color(255, 220, 100, 120);
    fxG.fill();
    this.skillEffectNode = fx;

    // 蒸汽碾压技能按钮（仅 roller 工具显示）
    const btn = new Node('SkillBtn');
    btn.setParent(this.node);
    btn.layer = UI_2D;
    btn.setPosition(0, -18, 0); // 盒 [-28, -8]
    const btnUT = btn.addComponent(UITransform);
    btnUT.setContentSize(60, 20);
    const btnG = btn.addComponent(Graphics);
    btnG.roundRect(-30, -10, 60, 20, 4);
    btnG.fillColor = new Color(180, 130, 60);
    btnG.fill();
    btnG.stroke();
    btn.addComponent(Button);

    const btnLabel = new Node('BtnLabel');
    btnLabel.setParent(btn);
    btnLabel.layer = UI_2D;
    const btnLabelComp = btnLabel.addComponent(Label);
    btnLabelComp.string = '碾压';
    btnLabelComp.fontSize = 14;
    btnLabelComp.lineHeight = 18;
    btnLabelComp.color = new Color(255, 255, 255);
    this.skillButton = btn;

    const cdLabel = new Node('CdLabel');
    cdLabel.setParent(this.node);
    cdLabel.layer = UI_2D;
    cdLabel.setPosition(0, -40, 0); // 盒 [-48, -32]，贴卡底不再越出
    const cdUT = cdLabel.addComponent(UITransform);
    cdUT.setContentSize(60, 16);
    const cdComp = cdLabel.addComponent(Label);
    cdComp.string = '';
    cdComp.fontSize = 12;
    cdComp.lineHeight = 14;
    cdComp.color = new Color(255, 200, 100);
    this.skillCdLabel = cdComp;
  }

  refresh(): void {
    if (!this.companion) return;
    const p = this.companion.getProgress();
    if (this.levelNode) {
      const l = this.levelNode.getComponent(Label);
      if (l) l.string = `Lv.${p.level}`;
    }
    if (this.skillCdLabel) this.skillCdLabel.string = '';
  }

  onStroke(hitTarget: boolean): void {
    if (!this.companion) return;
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
    this.companion.addExp(50);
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
        this.cdTimerId = undefined;
        if (btnComp) btnComp.interactable = true;
        this.skillCdLabel && (this.skillCdLabel.string = '');
      }
    }, 1000);
  }

  private showSkillEffect(type: string): void {
    this.node.emit('skill-triggered', { toolId: this.toolId, type });
    if (this.skillEffectNode) {
      tween(this.skillEffectNode).stop();
      this.skillEffectNode.active = true;
      tween(this.skillEffectNode)
        .to(0.2, { scale: v3(1.15, 1.15, 1) }, { easing: 'backOut' })
        .delay(0.5)
        .to(0.2, { scale: v3(0.9, 0.9, 1) })
        .call(() => {
          if (this.skillEffectNode) this.skillEffectNode.active = false;
        })
        .start();
    }
  }

  onDestroy(): void {
    if (this.cdTimerId) {
      clearInterval(this.cdTimerId);
      this.cdTimerId = undefined;
    }
    tween(this.node).stop();
    if (this.skillEffectNode) tween(this.skillEffectNode).stop();
  }
}
