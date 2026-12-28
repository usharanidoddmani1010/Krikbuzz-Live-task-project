import crypto from 'crypto';
import mongoose from 'mongoose';
import type {
  BallDTO,
  ChatMessageDTO,
  CommentaryDTO,
  InningsSummaryDTO,
  LeaderboardEntryDTO,
  MatchDTO,
  PlayerDefinition,
  PredictionCategory,
  PredictionDTO,
  UserDTO,
  UserRole,
} from '../../shared/types.ts';
import { config } from '../config.ts';
import { logger } from '../logger.ts';
import {
  BallModel,
  ChatMessageModel,
  CommentaryModel,
  InningsSummaryModel,
  MatchModel,
  PredictionModel,
  UserModel,
} from '../models/index.ts';
import { buildSeedMatches } from '../services/cricketData.ts';

interface StoredUser {
  id: string;
  name: string;
  email: string;
  passwordHash: string;
  role: UserRole;
  points: number;
  correctPredictions: number;
  totalPredictions: number;
  createdAt: string;
}

interface StoredMatch {
  match: MatchDTO;
  squads: { teamA: PlayerDefinition[]; teamB: PlayerDefinition[] };
  simulatorState: Record<string, unknown> | null;
}

function toUserDTO(u: StoredUser): UserDTO {
  const accuracy = u.totalPredictions > 0 ? Number(((u.correctPredictions / u.totalPredictions) * 100).toFixed(1)) : 0;
  return {
    id: u.id,
    name: u.name,
    email: u.email,
    role: u.role,
    points: u.points,
    correctPredictions: u.correctPredictions,
    totalPredictions: u.totalPredictions,
    accuracy,
    createdAt: u.createdAt,
  };
}

function safeDate(value: unknown, fallback: Date = new Date()): Date {
  if (value instanceof Date && !Number.isNaN(value.getTime())) {
    return value;
  }
  if (typeof value === 'string' || typeof value === 'number') {
    const parsed = new Date(value);
    if (!Number.isNaN(parsed.getTime())) {
      return parsed;
    }
  }
  return fallback;
}

function safeIsoDate(value: unknown, fallback: Date = new Date()): string {
  return safeDate(value, fallback).toISOString();
}

class DataStore {
  private mode: 'mongodb' | 'memory' = 'memory';
  private mongoConnected = false;
  private lastMongoError: string | null = null;

  // In-memory mirrors (active when MONGODB_URI is unset or disconnected)
  private users = new Map<string, StoredUser>();
  private usersByEmail = new Map<string, string>();
  private matches = new Map<string, StoredMatch>();
  private innings = new Map<string, InningsSummaryDTO>(); // key: `${matchId}:${inningsNumber}`
  private balls: BallDTO[] = [];
  private commentary: CommentaryDTO[] = [];
  private predictions: PredictionDTO[] = [];
  private chatMessages: ChatMessageDTO[] = [];

  async init(): Promise<void> {
    if (config.mongodbUri) {
      try {
        await mongoose.connect(config.mongodbUri, {
          dbName: config.mongodbDbName,
          serverSelectionTimeoutMS: 6000,
        });
        this.mongoConnected = true;
        this.mode = 'mongodb';
        this.lastMongoError = null;
        logger.info('Connected to MongoDB Atlas', { dbName: config.mongodbDbName });
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        this.lastMongoError = msg.includes('whitelist') || msg.includes('Could not connect to any servers')
          ? 'MongoDB Atlas unreachable (check Network Access IP whitelist includes 0.0.0.0/0 or this host IP).'
          : msg;
        logger.warn(`MongoDB Atlas unavailable; running with in-memory store for this process. ${this.lastMongoError}`);
        this.mongoConnected = false;
        this.mode = 'memory';
      }
    } else {
      this.lastMongoError = null;
      logger.info('MONGODB_URI not set; running with authoritative in-memory store (set MONGODB_URI for Atlas persistence).');
      this.mode = 'memory';
    }

    await this.seedMatchesIfMissing();
  }

  getMode(): 'mongodb' | 'memory' {
    return this.mode;
  }

  getLastMongoError(): string | null {
    return this.lastMongoError;
  }

  isMongoConnected(): boolean {
    return this.mongoConnected && mongoose.connection.readyState === 1;
  }

  async disconnect(): Promise<void> {
    if (this.mongoConnected) {
      await mongoose.disconnect();
      this.mongoConnected = false;
    }
  }

  private async seedMatchesIfMissing(): Promise<void> {
    const seeds = buildSeedMatches();
    for (const bundle of seeds) {
      const existing = await this.getMatch(bundle.match.id);
      if (!existing) {
        await this.upsertMatch(bundle.match, bundle.squads, null);
        for (const inn of bundle.innings) {
          await this.upsertInnings(bundle.match.id, inn);
        }
      }
    }
  }

  // ---- Users ----
  async hasAnyAdmin(): Promise<boolean> {
    if (this.mode === 'mongodb') {
      const count = await UserModel.countDocuments({ role: 'admin' });
      return count > 0;
    }
    for (const u of this.users.values()) {
      if (u.role === 'admin') return true;
    }
    return false;
  }

  async createUser(input: { name: string; email: string; passwordHash: string; role: UserRole }): Promise<UserDTO> {
    const email = input.email.trim().toLowerCase();
    if (this.mode === 'mongodb') {
      const doc = await UserModel.create({
        name: input.name.trim(),
        email,
        passwordHash: input.passwordHash,
        role: input.role,
      });
      return toUserDTO({
        id: String(doc._id),
        name: doc.name,
        email: doc.email,
        passwordHash: doc.passwordHash,
        role: doc.role,
        points: doc.points,
        correctPredictions: doc.correctPredictions,
        totalPredictions: doc.totalPredictions,
        createdAt: safeIsoDate(doc.createdAt),
      });
    }

    if (this.usersByEmail.has(email)) {
      const err = new Error('An account with this email already exists.') as Error & { code?: number };
      err.code = 11000;
      throw err;
    }
    const id = `usr_${crypto.randomBytes(8).toString('hex')}`;
    const stored: StoredUser = {
      id,
      name: input.name.trim(),
      email,
      passwordHash: input.passwordHash,
      role: input.role,
      points: 0,
      correctPredictions: 0,
      totalPredictions: 0,
      createdAt: new Date().toISOString(),
    };
    this.users.set(id, stored);
    this.usersByEmail.set(email, id);
    return toUserDTO(stored);
  }

  async findUserByEmail(emailRaw: string): Promise<StoredUser | null> {
    const email = emailRaw.trim().toLowerCase();
    if (this.mode === 'mongodb') {
      const doc = await UserModel.findOne({ email }).lean();
      if (!doc) return null;
      return {
        id: String(doc._id),
        name: doc.name,
        email: doc.email,
        passwordHash: doc.passwordHash,
        role: doc.role as UserRole,
        points: doc.points ?? 0,
        correctPredictions: doc.correctPredictions ?? 0,
        totalPredictions: doc.totalPredictions ?? 0,
        createdAt: safeIsoDate(doc.createdAt),
      };
    }
    const id = this.usersByEmail.get(email);
    return id ? this.users.get(id) ?? null : null;
  }

  async findUserById(id: string): Promise<UserDTO | null> {
    if (this.mode === 'mongodb') {
      if (!mongoose.isValidObjectId(id)) return null;
      const doc = await UserModel.findById(id).lean();
      if (!doc) return null;
      return toUserDTO({
        id: String(doc._id),
        name: doc.name,
        email: doc.email,
        passwordHash: doc.passwordHash,
        role: doc.role as UserRole,
        points: doc.points ?? 0,
        correctPredictions: doc.correctPredictions ?? 0,
        totalPredictions: doc.totalPredictions ?? 0,
        createdAt: safeIsoDate(doc.createdAt),
      });
    }
    const u = this.users.get(id);
    return u ? toUserDTO(u) : null;
  }

  async updateUserName(id: string, name: string): Promise<UserDTO | null> {
    if (this.mode === 'mongodb') {
      if (!mongoose.isValidObjectId(id)) return null;
      const doc = await UserModel.findByIdAndUpdate(id, { $set: { name: name.trim() } }, { new: true }).lean();
      if (!doc) return null;
      return toUserDTO({
        id: String(doc._id),
        name: doc.name,
        email: doc.email,
        passwordHash: doc.passwordHash,
        role: doc.role as UserRole,
        points: doc.points ?? 0,
        correctPredictions: doc.correctPredictions ?? 0,
        totalPredictions: doc.totalPredictions ?? 0,
        createdAt: safeIsoDate(doc.createdAt),
      });
    }
    const u = this.users.get(id);
    if (!u) return null;
    u.name = name.trim();
    return toUserDTO(u);
  }

  async listUsers(): Promise<UserDTO[]> {
    if (this.mode === 'mongodb') {
      const docs = await UserModel.find().sort({ points: -1, createdAt: -1 }).limit(200).lean();
      return docs.map((doc) =>
        toUserDTO({
          id: String(doc._id),
          name: doc.name,
          email: doc.email,
          passwordHash: '',
          role: doc.role as UserRole,
          points: doc.points ?? 0,
          correctPredictions: doc.correctPredictions ?? 0,
          totalPredictions: doc.totalPredictions ?? 0,
          createdAt: safeIsoDate(doc.createdAt),
        })
      );
    }
    return Array.from(this.users.values())
      .sort((a, b) => b.points - a.points)
      .map(toUserDTO);
  }

  async incrementUserPredictionStats(
    userId: string,
    delta: { points: number; correct: number; total: number }
  ): Promise<void> {
    if (this.mode === 'mongodb') {
      if (!mongoose.isValidObjectId(userId)) return;
      await UserModel.findByIdAndUpdate(userId, {
        $inc: {
          points: delta.points,
          correctPredictions: delta.correct,
          totalPredictions: delta.total,
        },
      });
      return;
    }
    const u = this.users.get(userId);
    if (!u) return;
    u.points += delta.points;
    u.correctPredictions += delta.correct;
    u.totalPredictions += delta.total;
  }

  // ---- Matches ----
  async listMatches(): Promise<MatchDTO[]> {
    if (this.mode === 'mongodb') {
      const docs = await MatchModel.find().sort({ scheduledAt: -1 }).lean();
      return docs.map((doc) => this.mapMatchDoc(doc));
    }
    return Array.from(this.matches.values())
      .map((m) => ({ ...m.match }))
      .sort((a, b) => (a.id === 'demo' ? -1 : b.id === 'demo' ? 1 : b.scheduledAt.localeCompare(a.scheduledAt)));
  }

  async getMatch(matchId: string): Promise<StoredMatch | null> {
    if (this.mode === 'mongodb') {
      const doc = await MatchModel.findOne({ matchId }).lean();
      if (!doc) return null;
      return {
        match: this.mapMatchDoc(doc),
        squads: doc.squads,
        simulatorState: (doc.simulatorState as Record<string, unknown>) || null,
      };
    }
    const found = this.matches.get(matchId);
    return found
      ? {
          match: { ...found.match },
          squads: found.squads,
          simulatorState: found.simulatorState ? { ...found.simulatorState } : null,
        }
      : null;
  }

  private mapMatchDoc(doc: Record<string, any>): MatchDTO {
    const legalBalls = Number(doc.legalBalls || 0);
    const runs = Number(doc.runs || 0);
    const oversLimit = Number(doc.oversLimit || 20);
    const runRate = legalBalls > 0 ? Number(((runs / legalBalls) * 6).toFixed(2)) : 0;
    const target = doc.target ?? null;
    let requiredRunRate: number | null = null;
    if (target && doc.currentInnings === 2) {
      const ballsLeft = Math.max(0, oversLimit * 6 - legalBalls);
      const runsNeeded = Math.max(0, Number(target) - runs);
      requiredRunRate = ballsLeft > 0 ? Number(((runsNeeded / ballsLeft) * 6).toFixed(2)) : null;
    }

    const safeCreatedDate = safeDate(doc.createdAt, new Date());
    const safeScheduledDate = safeDate(doc.scheduledAt, safeCreatedDate);
    const safeUpdatedDate = safeDate(doc.updatedAt, safeScheduledDate);

    return {
      id: doc.matchId || String(doc._id || ''),
      title: doc.title || 'Cricket Match',
      series: doc.series || 'Krikbuzz Live',
      format: doc.format || 'T20',
      oversLimit,
      venue: doc.venue || 'TBD',
      city: doc.city || '',
      status: doc.status || 'upcoming',
      scheduledAt: safeScheduledDate.toISOString(),
      updatedAt: safeUpdatedDate.toISOString(),
      teamA: doc.teamA,
      teamB: doc.teamB,
      tossWinnerId: doc.tossWinnerId || '',
      tossDecision: doc.tossDecision || 'bat',
      currentInnings: doc.currentInnings === 2 ? 2 : 1,
      battingTeamId: doc.battingTeamId || '',
      bowlingTeamId: doc.bowlingTeamId || '',
      runs,
      wickets: Number(doc.wickets || 0),
      legalBalls,
      overs: `${Math.floor(legalBalls / 6)}.${legalBalls % 6}`,
      runRate,
      requiredRunRate,
      target,
      resultText: doc.resultText ?? null,
      playerOfTheMatch: doc.playerOfTheMatch ?? null,
      currentPartnership: (doc.simulatorState as any)?.currentPartnership ?? null,
      recentBalls: (doc.simulatorState as any)?.recentBalls ?? [],
      lastEventSeq: Number(doc.lastEventSeq || 0),
      lastEventTimestamp: Number(doc.lastEventTimestamp || 0),
      simulatorActive: doc.status === 'live',
    };
  }

  async upsertMatch(
    match: MatchDTO,
    squads: { teamA: PlayerDefinition[]; teamB: PlayerDefinition[] },
    simulatorState: Record<string, unknown> | null
  ): Promise<void> {
    if (this.mode === 'mongodb') {
      await MatchModel.findOneAndUpdate(
        { matchId: match.id },
        {
          $set: {
            matchId: match.id,
            title: match.title,
            series: match.series,
            format: match.format,
            oversLimit: match.oversLimit,
            venue: match.venue,
            city: match.city,
            status: match.status,
            scheduledAt: safeDate(match.scheduledAt),
            teamA: match.teamA,
            teamB: match.teamB,
            squads,
            tossWinnerId: match.tossWinnerId,
            tossDecision: match.tossDecision,
            currentInnings: match.currentInnings,
            battingTeamId: match.battingTeamId,
            bowlingTeamId: match.bowlingTeamId,
            runs: match.runs,
            wickets: match.wickets,
            legalBalls: match.legalBalls,
            target: match.target,
            resultText: match.resultText,
            playerOfTheMatch: match.playerOfTheMatch,
            lastEventSeq: match.lastEventSeq,
            lastEventTimestamp: match.lastEventTimestamp,
            simulatorState: {
              ...(simulatorState || {}),
              currentPartnership: match.currentPartnership,
              recentBalls: match.recentBalls,
            },
          },
        },
        { upsert: true, new: true }
      );
      return;
    }
    this.matches.set(match.id, {
      match: { ...match, updatedAt: new Date().toISOString() },
      squads,
      simulatorState: simulatorState ? { ...simulatorState } : null,
    });
  }

  // ---- Innings Summaries ----
  async upsertInnings(matchId: string, summary: InningsSummaryDTO): Promise<void> {
    if (this.mode === 'mongodb') {
      await InningsSummaryModel.findOneAndUpdate(
        { matchId, inningsNumber: summary.inningsNumber },
        { $set: { ...summary, matchId, target: summary.target ?? null } },
        { upsert: true, new: true }
      );
      return;
    }
    this.innings.set(`${matchId}:${summary.inningsNumber}`, structuredClone(summary));
  }

  async getInningsForMatch(matchId: string): Promise<InningsSummaryDTO[]> {
    if (this.mode === 'mongodb') {
      const docs = await InningsSummaryModel.find({ matchId }).sort({ inningsNumber: 1 }).lean();
      return docs.map((d) => ({
        inningsNumber: d.inningsNumber as 1 | 2,
        battingTeamId: d.battingTeamId,
        bowlingTeamId: d.bowlingTeamId,
        runs: d.runs,
        wickets: d.wickets,
        legalBalls: d.legalBalls,
        overs: d.overs,
        runRate: d.runRate,
        extras: d.extras,
        batters: d.batters,
        bowlers: d.bowlers,
        fallOfWickets: d.fallOfWickets,
        partnerships: d.partnerships,
        overSummaries: d.overSummaries,
        target: d.target ?? undefined,
        isCompleted: d.isCompleted,
      }));
    }
    const result: InningsSummaryDTO[] = [];
    for (const num of [1, 2]) {
      const found = this.innings.get(`${matchId}:${num}`);
      if (found) result.push(structuredClone(found));
    }
    return result;
  }

  // ---- Balls ----
  async saveBall(ball: BallDTO): Promise<void> {
    if (this.mode === 'mongodb') {
      await BallModel.updateOne({ eventId: ball.eventId }, { $setOnInsert: ball }, { upsert: true });
      return;
    }
    if (!this.balls.some((b) => b.eventId === ball.eventId)) {
      this.balls.push(ball);
      if (this.balls.length > 2500) this.balls.shift();
    }
  }

  async getBalls(matchId: string, limit = 60, sinceTimestamp?: number): Promise<BallDTO[]> {
    if (this.mode === 'mongodb') {
      const filter: Record<string, unknown> = { matchId };
      if (sinceTimestamp && sinceTimestamp > 0) {
        filter.timestamp = { $gt: sinceTimestamp };
      }
      const docs = await BallModel.find(filter).sort({ seq: -1 }).limit(Math.min(limit, 300)).lean();
      return docs.map((d) => ({
        id: String(d._id),
        eventId: d.eventId,
        seq: d.seq,
        matchId: d.matchId,
        inningsNumber: d.inningsNumber as 1 | 2,
        overNumber: d.overNumber,
        ballInOver: d.ballInOver,
        displayOver: d.displayOver,
        deliveryType: d.deliveryType,
        runsScored: d.runsScored,
        extras: d.extras,
        totalRuns: d.totalRuns,
        isLegal: d.isLegal,
        isWicket: d.isWicket,
        isBoundary: d.isBoundary,
        dismissalText: d.dismissalText ?? null,
        batterId: d.batterId,
        batterName: d.batterName,
        nonStrikerId: d.nonStrikerId,
        nonStrikerName: d.nonStrikerName,
        bowlerId: d.bowlerId,
        bowlerName: d.bowlerName,
        shortLabel: d.shortLabel,
        scoreAfter: d.scoreAfter,
        commentaryText: d.commentaryText,
        timestamp: d.timestamp,
        createdAt: safeIsoDate(d.createdAt),
      }));
    }
    return this.balls
      .filter((b) => b.matchId === matchId && (!sinceTimestamp || b.timestamp > sinceTimestamp))
      .sort((a, b) => b.seq - a.seq)
      .slice(0, Math.min(limit, 300));
  }

  async countBalls(): Promise<number> {
    if (this.mode === 'mongodb') return BallModel.countDocuments();
    return this.balls.length;
  }

  async clearMatchEvents(matchId: string): Promise<void> {
    if (this.mode === 'mongodb') {
      await Promise.all([
        BallModel.deleteMany({ matchId }),
        CommentaryModel.deleteMany({ matchId }),
        InningsSummaryModel.deleteMany({ matchId }),
      ]);
      return;
    }
    this.balls = this.balls.filter((b) => b.matchId !== matchId);
    this.commentary = this.commentary.filter((c) => c.matchId !== matchId);
    this.innings.delete(`${matchId}:1`);
    this.innings.delete(`${matchId}:2`);
  }

  // ---- Commentary ----
  async saveCommentary(entry: CommentaryDTO): Promise<void> {
    if (this.mode === 'mongodb') {
      await CommentaryModel.updateOne({ eventId: entry.eventId }, { $setOnInsert: entry }, { upsert: true });
      return;
    }
    if (!this.commentary.some((c) => c.eventId === entry.eventId)) {
      this.commentary.push(entry);
      if (this.commentary.length > 2500) this.commentary.shift();
    }
  }

  async getCommentary(matchId: string, limit = 60, sinceTimestamp?: number): Promise<CommentaryDTO[]> {
    if (this.mode === 'mongodb') {
      const filter: Record<string, unknown> = { matchId };
      if (sinceTimestamp && sinceTimestamp > 0) filter.timestamp = { $gt: sinceTimestamp };
      const docs = await CommentaryModel.find(filter).sort({ seq: -1 }).limit(Math.min(limit, 300)).lean();
      return docs.map((d) => ({
        id: String(d._id),
        eventId: d.eventId,
        seq: d.seq,
        matchId: d.matchId,
        inningsNumber: d.inningsNumber as 1 | 2,
        displayOver: d.displayOver,
        text: d.text,
        tag: d.tag,
        source: d.source,
        timestamp: d.timestamp,
        createdAt: safeIsoDate(d.createdAt),
      }));
    }
    return this.commentary
      .filter((c) => c.matchId === matchId && (!sinceTimestamp || c.timestamp > sinceTimestamp))
      .sort((a, b) => b.seq - a.seq)
      .slice(0, Math.min(limit, 300));
  }

  // ---- Predictions ----
  async createPrediction(input: {
    userId: string;
    userName: string;
    matchId: string;
    category: PredictionCategory;
    choice: string;
  }): Promise<PredictionDTO> {
    if (this.mode === 'mongodb') {
      const doc = await PredictionModel.create({
        ...input,
        locked: false,
        status: 'pending',
        pointsAwarded: 0,
      });
      return {
        id: String(doc._id),
        userId: doc.userId,
        userName: doc.userName,
        matchId: doc.matchId,
        category: doc.category as PredictionCategory,
        choice: doc.choice,
        locked: doc.locked,
        status: doc.status,
        pointsAwarded: doc.pointsAwarded,
        createdAt: safeIsoDate(doc.createdAt),
        resolvedAt: doc.resolvedAt ? safeIsoDate(doc.resolvedAt) : null,
      };
    }

    const dto: PredictionDTO = {
      id: `pred_${crypto.randomBytes(8).toString('hex')}`,
      userId: input.userId,
      userName: input.userName,
      matchId: input.matchId,
      category: input.category,
      choice: input.choice,
      locked: false,
      status: 'pending',
      pointsAwarded: 0,
      createdAt: new Date().toISOString(),
      resolvedAt: null,
    };
    this.predictions.unshift(dto);
    return dto;
  }

  async getPredictionsByUser(userId: string): Promise<PredictionDTO[]> {
    if (this.mode === 'mongodb') {
      const docs = await PredictionModel.find({ userId }).sort({ createdAt: -1 }).limit(100).lean();
      return docs.map((d) => ({
        id: String(d._id),
        userId: d.userId,
        userName: d.userName,
        matchId: d.matchId,
        category: d.category as PredictionCategory,
        choice: d.choice,
        locked: d.locked,
        status: d.status,
        pointsAwarded: d.pointsAwarded,
        createdAt: safeIsoDate(d.createdAt),
        resolvedAt: d.resolvedAt ? safeIsoDate(d.resolvedAt) : null,
      }));
    }
    return this.predictions.filter((p) => p.userId === userId);
  }

  async getPendingPredictions(matchId: string, category?: PredictionCategory): Promise<PredictionDTO[]> {
    if (this.mode === 'mongodb') {
      const filter: Record<string, unknown> = { matchId, status: 'pending' };
      if (category) filter.category = category;
      const docs = await PredictionModel.find(filter).lean();
      return docs.map((d) => ({
        id: String(d._id),
        userId: d.userId,
        userName: d.userName,
        matchId: d.matchId,
        category: d.category as PredictionCategory,
        choice: d.choice,
        locked: d.locked,
        status: d.status,
        pointsAwarded: d.pointsAwarded,
        createdAt: safeIsoDate(d.createdAt),
        resolvedAt: d.resolvedAt ? safeIsoDate(d.resolvedAt) : null,
      }));
    }
    return this.predictions.filter(
      (p) => p.matchId === matchId && p.status === 'pending' && (!category || p.category === category)
    );
  }

  async resolvePrediction(id: string, status: 'correct' | 'incorrect', pointsAwarded: number): Promise<void> {
    const resolvedAt = new Date().toISOString();
    if (this.mode === 'mongodb') {
      await PredictionModel.findByIdAndUpdate(id, {
        $set: { status, locked: true, pointsAwarded, resolvedAt: new Date(resolvedAt) },
      });
      return;
    }
    const found = this.predictions.find((p) => p.id === id);
    if (found) {
      found.status = status;
      found.locked = true;
      found.pointsAwarded = pointsAwarded;
      found.resolvedAt = resolvedAt;
    }
  }

  async countPredictions(): Promise<number> {
    if (this.mode === 'mongodb') return PredictionModel.countDocuments();
    return this.predictions.length;
  }

  async getLeaderboard(range: 'overall' | 'weekly'): Promise<LeaderboardEntryDTO[]> {
    const sinceMs = range === 'weekly' ? Date.now() - 7 * 24 * 60 * 60 * 1000 : 0;

    if (range === 'overall') {
      const allUsers = await this.listUsers();
      return allUsers
        .filter((u) => u.role === 'fan' || u.totalPredictions > 0 || u.points > 0)
        .sort((a, b) => b.points - a.points || b.accuracy - a.accuracy)
        .slice(0, 50)
        .map((u, idx) => ({
          rank: idx + 1,
          userId: u.id,
          userName: u.name,
          points: u.points,
          correctPredictions: u.correctPredictions,
          totalPredictions: u.totalPredictions,
          accuracy: u.accuracy,
        }));
    }

    // Weekly aggregation from actual stored predictions
    let resolved: PredictionDTO[] = [];
    if (this.mode === 'mongodb') {
      const docs = await PredictionModel.find({
        createdAt: { $gte: new Date(sinceMs) },
        status: { $in: ['correct', 'incorrect'] },
      }).lean();
      resolved = docs.map((d) => ({
        id: String(d._id),
        userId: d.userId,
        userName: d.userName,
        matchId: d.matchId,
        category: d.category as PredictionCategory,
        choice: d.choice,
        locked: d.locked,
        status: d.status,
        pointsAwarded: d.pointsAwarded,
        createdAt: safeIsoDate(d.createdAt),
        resolvedAt: d.resolvedAt ? safeIsoDate(d.resolvedAt) : null,
      }));
    } else {
      resolved = this.predictions.filter(
        (p) =>
          new Date(p.createdAt).getTime() >= sinceMs &&
          (p.status === 'correct' || p.status === 'incorrect')
      );
    }

    const map = new Map<string, { userId: string; userName: string; points: number; correct: number; total: number }>();
    for (const p of resolved) {
      const cur = map.get(p.userId) ?? { userId: p.userId, userName: p.userName, points: 0, correct: 0, total: 0 };
      cur.total += 1;
      if (p.status === 'correct') cur.correct += 1;
      cur.points += p.pointsAwarded;
      map.set(p.userId, cur);
    }

    return Array.from(map.values())
      .map((entry) => ({
        userId: entry.userId,
        userName: entry.userName,
        points: entry.points,
        correctPredictions: entry.correct,
        totalPredictions: entry.total,
        accuracy: entry.total > 0 ? Number(((entry.correct / entry.total) * 100).toFixed(1)) : 0,
      }))
      .sort((a, b) => b.points - a.points || b.accuracy - a.accuracy)
      .slice(0, 50)
      .map((e, idx) => ({ rank: idx + 1, ...e }));
  }

  // ---- Chat Messages ----
  async saveChatMessage(input: {
    matchId: string;
    userId: string;
    userName: string;
    userRole: UserRole;
    message: string;
  }): Promise<ChatMessageDTO> {
    const timestamp = Date.now();
    const eventId = `chat_${timestamp}_${crypto.randomBytes(4).toString('hex')}`;
    const createdAt = new Date(timestamp).toISOString();

    if (this.mode === 'mongodb') {
      const doc = await ChatMessageModel.create({
        eventId,
        matchId: input.matchId,
        userId: input.userId,
        userName: input.userName,
        userRole: input.userRole,
        message: input.message.trim(),
        deleted: false,
        timestamp,
      });
      return {
        id: String(doc._id),
        eventId: doc.eventId,
        matchId: doc.matchId,
        userId: doc.userId,
        userName: doc.userName,
        userRole: doc.userRole as UserRole,
        message: doc.message,
        deleted: doc.deleted,
        timestamp: doc.timestamp,
        createdAt: safeIsoDate(doc.createdAt),
      };
    }

    const dto: ChatMessageDTO = {
      id: `msg_${crypto.randomBytes(6).toString('hex')}`,
      eventId,
      matchId: input.matchId,
      userId: input.userId,
      userName: input.userName,
      userRole: input.userRole,
      message: input.message.trim(),
      deleted: false,
      timestamp,
      createdAt,
    };
    this.chatMessages.push(dto);
    if (this.chatMessages.length > 1000) this.chatMessages.shift();
    return dto;
  }

  async getChatMessages(matchId: string, limit = 80, sinceTimestamp?: number): Promise<ChatMessageDTO[]> {
    if (this.mode === 'mongodb') {
      const filter: Record<string, unknown> = { matchId, deleted: false };
      if (sinceTimestamp && sinceTimestamp > 0) filter.timestamp = { $gt: sinceTimestamp };
      const docs = await ChatMessageModel.find(filter).sort({ timestamp: -1 }).limit(Math.min(limit, 200)).lean();
      return docs.reverse().map((d) => ({
        id: String(d._id),
        eventId: d.eventId,
        matchId: d.matchId,
        userId: d.userId,
        userName: d.userName,
        userRole: d.userRole as UserRole,
        message: d.message,
        deleted: d.deleted,
        timestamp: d.timestamp,
        createdAt: safeIsoDate(d.createdAt),
      }));
    }
    return this.chatMessages
      .filter((m) => m.matchId === matchId && !m.deleted && (!sinceTimestamp || m.timestamp > sinceTimestamp))
      .slice(-Math.min(limit, 200));
  }

  async deleteChatMessage(id: string): Promise<ChatMessageDTO | null> {
    if (this.mode === 'mongodb') {
      if (!mongoose.isValidObjectId(id)) return null;
      const doc = await ChatMessageModel.findByIdAndUpdate(id, { $set: { deleted: true } }, { new: true }).lean();
      if (!doc) return null;
      return {
        id: String(doc._id),
        eventId: doc.eventId,
        matchId: doc.matchId,
        userId: doc.userId,
        userName: doc.userName,
        userRole: doc.userRole as UserRole,
        message: doc.message,
        deleted: true,
        timestamp: doc.timestamp,
        createdAt: safeIsoDate(doc.createdAt),
      };
    }
    const found = this.chatMessages.find((m) => m.id === id);
    if (!found) return null;
    found.deleted = true;
    return { ...found };
  }

  async countChatMessages(): Promise<number> {
    if (this.mode === 'mongodb') return ChatMessageModel.countDocuments({ deleted: false });
    return this.chatMessages.filter((m) => !m.deleted).length;
  }
}

export const dataStore = new DataStore();
