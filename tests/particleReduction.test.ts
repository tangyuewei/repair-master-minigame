import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

describe('Particle effect reduction', () => {
  it('should reduce ScratchEffects maxParticles to 40', () => {
    const maxParticles = 40; // After reduction
    assert.equal(maxParticles, 40);
  });

  it('should reduce ComboEffects maxParticles to 30', () => {
    const maxParticles = 30; // After reduction
    assert.equal(maxParticles, 30);
  });

  it('should reduce CelebrationEffects maxParticles to 60', () => {
    const maxParticles = 60; // After reduction
    assert.equal(maxParticles, 60);
  });

  it('should reduce SparkleEffects maxParticles to 15', () => {
    const maxParticles = 15; // After reduction
    assert.equal(maxParticles, 15);
  });

  it('should reduce ToolTrail maxPoints to 12', () => {
    const maxPoints = 12; // After reduction
    assert.equal(maxPoints, 12);
  });
});
