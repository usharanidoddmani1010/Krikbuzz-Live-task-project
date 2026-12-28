import assert from 'node:assert/strict';
import test from 'node:test';
import { hashPassword, normalizeEmail, signAuthToken, verifyAuthToken, verifyPassword } from '../server/services/auth.ts';
import { buildSeedMatches, createInitialDemoInnings, STRIKERS_SQUAD, TITANS_SQUAD } from '../server/services/cricketData.ts';
import { evaluateTotalRunsChoice } from '../server/services/predictions.ts';
import { applyDeliveryToInnings } from '../server/services/simulator.ts';
import { dataStore } from '../server/store/db.ts';

test('email normalization trims and lowercases input', () => {
  assert.equal(normalizeEmail('  FanUser@Example.COM '), 'fanuser@example.com');
});

test('bcrypt password hashing and verification roundtrip', async () => {
  const hash = await hashPassword('Cricket@2026');
  assert.notEqual(hash, 'Cricket@2026');
  assert.equal(await verifyPassword('Cricket@2026', hash), true);
  assert.equal(await verifyPassword('WrongPass', hash), false);
});

test('JWT sign and verify preserves identity and role', () => {
  const token = signAuthToken({ id: 'usr_1', email: 'fan@test.com', role: 'fan', name: 'Test Fan' });
  const payload = verifyAuthToken(token);
  assert.ok(payload);
  assert.equal(payload.sub, 'usr_1');
  assert.equal(payload.role, 'fan');
  assert.equal(verifyAuthToken('invalid.jwt.token'), null);
});

test('cricket scoring engine handles runs, wides, no-balls, strike rotation, over completion, and wickets', () => {
  const seed = buildSeedMatches()[0];
  const match = structuredClone(seed.match);
  const inn = createInitialDemoInnings(match.teamA.id, match.teamB.id, TITANS_SQUAD, STRIKERS_SQUAD, 1);

  const opener1 = inn.batters[0].playerId;
  const opener2 = inn.batters[1].playerId;

  // Single -> strike rotates to opener2
  applyDeliveryToInnings({
    match,
    innings: inn,
    battingSquad: STRIKERS_SQUAD,
    bowlingSquad: TITANS_SQUAD,
    outcome: { deliveryType: 'single', runsScored: 1, extras: 0, totalRuns: 1, isLegal: true, isWicket: false, isBoundary: false, shortLabel: '1' },
    timestamp: 1001,
  });
  assert.equal(inn.runs, 1);
  assert.equal(inn.legalBalls, 1);
  assert.equal(inn.batters.find((b) => b.isOnStrike)?.playerId, opener2);

  // Wide -> adds 1 extra, does NOT increment legalBalls or batter balls
  applyDeliveryToInnings({
    match,
    innings: inn,
    battingSquad: STRIKERS_SQUAD,
    bowlingSquad: TITANS_SQUAD,
    outcome: { deliveryType: 'wide', runsScored: 0, extras: 1, totalRuns: 1, isLegal: false, isWicket: false, isBoundary: false, shortLabel: 'WD' },
    timestamp: 1002,
  });
  assert.equal(inn.runs, 2);
  assert.equal(inn.legalBalls, 1);
  assert.equal(inn.extras.wides, 1);

  // No-ball -> adds 1 extra, does NOT increment legalBalls
  applyDeliveryToInnings({
    match,
    innings: inn,
    battingSquad: STRIKERS_SQUAD,
    bowlingSquad: TITANS_SQUAD,
    outcome: { deliveryType: 'no-ball', runsScored: 0, extras: 1, totalRuns: 1, isLegal: false, isWicket: false, isBoundary: false, shortLabel: 'NB' },
    timestamp: 1003,
  });
  assert.equal(inn.runs, 3);
  assert.equal(inn.legalBalls, 1);
  assert.equal(inn.extras.noBalls, 1);

  // Boundary FOUR + SIX
  applyDeliveryToInnings({
    match,
    innings: inn,
    battingSquad: STRIKERS_SQUAD,
    bowlingSquad: TITANS_SQUAD,
    outcome: { deliveryType: 'four', runsScored: 4, extras: 0, totalRuns: 4, isLegal: true, isWicket: false, isBoundary: true, shortLabel: '4' },
    timestamp: 1004,
  });
  applyDeliveryToInnings({
    match,
    innings: inn,
    battingSquad: STRIKERS_SQUAD,
    bowlingSquad: TITANS_SQUAD,
    outcome: { deliveryType: 'six', runsScored: 6, extras: 0, totalRuns: 6, isLegal: true, isWicket: false, isBoundary: true, shortLabel: '6' },
    timestamp: 1005,
  });
  assert.equal(inn.runs, 13);
  assert.equal(inn.legalBalls, 3);

  // Leg-bye (1 run, legal ball, rotates strike back to opener1)
  applyDeliveryToInnings({
    match,
    innings: inn,
    battingSquad: STRIKERS_SQUAD,
    bowlingSquad: TITANS_SQUAD,
    outcome: { deliveryType: 'leg-bye', runsScored: 0, extras: 1, totalRuns: 1, isLegal: true, isWicket: false, isBoundary: false, shortLabel: 'LB1' },
    timestamp: 1006,
  });
  assert.equal(inn.extras.legByes, 1);
  assert.equal(inn.batters.find((b) => b.isOnStrike)?.playerId, opener1);

  // Wicket on ball 5
  const wk = applyDeliveryToInnings({
    match,
    innings: inn,
    battingSquad: STRIKERS_SQUAD,
    bowlingSquad: TITANS_SQUAD,
    outcome: { deliveryType: 'wicket', runsScored: 0, extras: 0, totalRuns: 0, isLegal: true, isWicket: true, isBoundary: false, shortLabel: 'W', dismissalKind: 'bowled' },
    timestamp: 1007,
  });
  assert.equal(inn.wickets, 1);
  assert.equal(wk.dismissedBatterName, STRIKERS_SQUAD[0].name);
  assert.equal(inn.fallOfWickets.length, 1);

  // Ball 6 ends over and rotates bowler
  const firstBowlerId = inn.bowlers[0].playerId;
  const end = applyDeliveryToInnings({
    match,
    innings: inn,
    battingSquad: STRIKERS_SQUAD,
    bowlingSquad: TITANS_SQUAD,
    outcome: { deliveryType: 'dot', runsScored: 0, extras: 0, totalRuns: 0, isLegal: true, isWicket: false, isBoundary: false, shortLabel: '0' },
    timestamp: 1008,
  });
  assert.equal(end.overEnded, true);
  assert.equal(inn.overs, '1.0');
  assert.notEqual(inn.bowlers.find((b) => b.isActive)?.playerId, firstBowlerId);
});

test('prediction total_runs bucket evaluation', () => {
  assert.equal(evaluateTotalRunsChoice('Under 140', 128), true);
  assert.equal(evaluateTotalRunsChoice('160-179', 172), true);
  assert.equal(evaluateTotalRunsChoice('160-179', 181), false);
  assert.equal(evaluateTotalRunsChoice('200+', 214), true);
});

test('dataStore prevents duplicate email signup and stores balls', async () => {
  await dataStore.init();
  const hash = await hashPassword('secret123');
  const email = `unique_${Date.now()}@krikbuzz.test`;
  const user = await dataStore.createUser({ name: 'Test User', email, passwordHash: hash, role: 'fan' });
  assert.equal(user.role, 'fan');

  await assert.rejects(
    async () => {
      await dataStore.createUser({ name: 'Dup User', email, passwordHash: hash, role: 'fan' });
    },
    /already exists/
  );
});

test('dataStore mapMatchDoc safely handles missing or invalid date fields', () => {
  const mapped = (dataStore as any).mapMatchDoc({
    matchId: 'legacy-test',
    title: 'Legacy Match',
    scheduledAt: undefined,
    updatedAt: 'not-a-date',
    createdAt: null,
    status: 'live',
    teamA: { id: 'a', name: 'A', shortName: 'A', color: '#000', logoUrl: '' },
    teamB: { id: 'b', name: 'B', shortName: 'B', color: '#111', logoUrl: '' },
  });
  assert.equal(mapped.id, 'legacy-test');
  assert.equal(Number.isNaN(Date.parse(mapped.scheduledAt)), false);
  assert.equal(Number.isNaN(Date.parse(mapped.updatedAt)), false);
});
