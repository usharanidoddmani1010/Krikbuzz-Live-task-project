import { describe, expect, it } from 'vitest';
import {
  describeDelivery, bucketFor, predictionPoints, applyDelivery, resetInnings,
  pickOutcome, localModerationBlocks, battingOrder, bowlingAttack,
} from '../services/cricket.js';

describe('cricket scoring helpers', () => {
  it('does not count wides or no-balls as legal deliveries', () => {
    expect(describeDelivery({ batterRuns: 0, extras: 1, extraType: 'wide' }).legal).toBe(false);
    expect(describeDelivery({ batterRuns: 2, extras: 1, extraType: 'no-ball' }).runs).toBe(3);
  });

  it('buckets over runs and awards prediction points', () => {
    expect(bucketFor(5)).toBe('0-5');
    expect(bucketFor(6)).toBe('6-10');
    expect(bucketFor(11)).toBe('11+');
    expect(predictionPoints('0-5', '6-10')).toBe(3);
    expect(predictionPoints('0-5', '11+')).toBe(0);
  });

  it('keeps byes legal, includes extras in team runs, and scores exact buckets', () => {
    const bye = describeDelivery({ batterRuns: 0, extras: 2, extraType: 'bye' });
    expect(bye.legal).toBe(true);
    expect(bye.runs).toBe(2);
    expect(predictionPoints('11+', '11+')).toBe(10);
  });
});

describe('delivery engine', () => {
  it('rotates strike on a single and changes bowler after six legal balls', () => {
    let state = resetInnings(1);
    const openers = [state.striker, state.nonStriker];
    const firstBowler = state.bowler;
    const single = describeDelivery({ batterRuns: 1 });
    state = applyDelivery(state, single).next;
    expect(state.striker).toBe(openers[1]);
    expect(state.legalBalls).toBe(1);
    for (let i = 0; i < 5; i++) state = applyDelivery(state, describeDelivery({ batterRuns: 0 })).next;
    expect(state.legalBalls).toBe(6);
    expect(state.bowler).not.toBe(firstBowler);
    expect(bowlingAttack(1)).toContain(state.bowler);
  });

  it('does not increment legal balls on a wide and keeps the same batter identities', () => {
    const state = resetInnings(1);
    const next = applyDelivery(state, describeDelivery({ batterRuns: 0, extras: 1, extraType: 'wide' })).next;
    expect(next.legalBalls).toBe(0);
    expect(next.totalRuns).toBe(1);
    expect(next.extras.wide).toBe(1);
    expect(next.striker).toBe(state.striker);
  });

  it('brings in the next batter on a wicket without wrapping the order', () => {
    const state = resetInnings(1);
    const applied = applyDelivery(state, describeDelivery({ batterRuns: 0, wicket: true, dismissal: 'bowled' }));
    expect(applied.next.wickets).toBe(1);
    expect(applied.dismissedPlayer).toBe(state.striker);
    expect(applied.next.striker).toBe(battingOrder(1)[2]);
  });

  it('ends an innings at ten wickets', () => {
    let state = resetInnings(1);
    for (let i = 0; i < 10; i++) {
      const applied = applyDelivery(state, describeDelivery({ batterRuns: 0, wicket: true, dismissal: 'bowled' }));
      state = applied.next;
      if (i === 9) expect(applied.inningsEnded).toBe(true);
    }
    expect(state.wickets).toBe(10);
  });

  it('picks only known delivery types', () => {
    for (let i = 0; i < 200; i++) {
      const described = describeDelivery(pickOutcome(() => i / 200));
      expect(described.runs).toBeGreaterThanOrEqual(0);
      expect(typeof described.legal).toBe('boolean');
    }
  });
});

describe('moderation fallback', () => {
  it('blocks obvious abuse and allows ordinary chat', () => {
    expect(localModerationBlocks('What a shot!')).toBe(false);
    expect(localModerationBlocks('kill yourself')).toBe(true);
  });
});
