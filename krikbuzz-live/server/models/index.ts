import mongoose, { Schema } from 'mongoose';

// Disable automatic destructive index sync; indexes are additive only.
mongoose.set('autoIndex', true);
mongoose.set('strictQuery', true);

const UserSchema = new Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 60 },
    email: { type: String, required: true, trim: true, lowercase: true, unique: true, index: true },
    passwordHash: { type: String, required: true },
    role: { type: String, enum: ['fan', 'admin'], default: 'fan', index: true },
    points: { type: Number, default: 0 },
    correctPredictions: { type: Number, default: 0 },
    totalPredictions: { type: Number, default: 0 },
  },
  { timestamps: true }
);

const MatchSchema = new Schema(
  {
    matchId: { type: String, required: true, unique: true, index: true },
    title: { type: String, required: true },
    series: { type: String, required: true },
    format: { type: String, enum: ['T20', 'ODI'], default: 'T20' },
    oversLimit: { type: Number, required: true, default: 20 },
    venue: { type: String, required: true },
    city: { type: String, required: true },
    status: { type: String, enum: ['upcoming', 'live', 'paused', 'completed'], default: 'live', index: true },
    scheduledAt: { type: Date, required: true },
    teamA: { type: Schema.Types.Mixed, required: true },
    teamB: { type: Schema.Types.Mixed, required: true },
    squads: { type: Schema.Types.Mixed, required: true },
    tossWinnerId: { type: String, required: true },
    tossDecision: { type: String, enum: ['bat', 'bowl'], required: true },
    currentInnings: { type: Number, enum: [1, 2], default: 1 },
    battingTeamId: { type: String, required: true },
    bowlingTeamId: { type: String, required: true },
    runs: { type: Number, default: 0 },
    wickets: { type: Number, default: 0 },
    legalBalls: { type: Number, default: 0 },
    target: { type: Number, default: null },
    resultText: { type: String, default: null },
    playerOfTheMatch: { type: String, default: null },
    lastEventSeq: { type: Number, default: 0 },
    lastEventTimestamp: { type: Number, default: 0 },
    simulatorState: { type: Schema.Types.Mixed, default: null },
  },
  { timestamps: true }
);

const BallSchema = new Schema(
  {
    eventId: { type: String, required: true, unique: true, index: true },
    seq: { type: Number, required: true },
    matchId: { type: String, required: true, index: true },
    inningsNumber: { type: Number, enum: [1, 2], required: true },
    overNumber: { type: Number, required: true },
    ballInOver: { type: Number, required: true },
    displayOver: { type: String, required: true },
    deliveryType: { type: String, required: true },
    runsScored: { type: Number, required: true },
    extras: { type: Number, required: true },
    totalRuns: { type: Number, required: true },
    isLegal: { type: Boolean, required: true },
    isWicket: { type: Boolean, required: true },
    isBoundary: { type: Boolean, required: true },
    dismissalText: { type: String, default: null },
    batterId: { type: String, required: true },
    batterName: { type: String, required: true },
    nonStrikerId: { type: String, required: true },
    nonStrikerName: { type: String, required: true },
    bowlerId: { type: String, required: true },
    bowlerName: { type: String, required: true },
    shortLabel: { type: String, required: true },
    scoreAfter: { type: String, required: true },
    commentaryText: { type: String, required: true },
    timestamp: { type: Number, required: true, index: true },
  },
  { timestamps: true }
);
BallSchema.index({ matchId: 1, seq: -1 });

const CommentarySchema = new Schema(
  {
    eventId: { type: String, required: true, unique: true, index: true },
    seq: { type: Number, required: true },
    matchId: { type: String, required: true, index: true },
    inningsNumber: { type: Number, enum: [1, 2], required: true },
    displayOver: { type: String, required: true },
    text: { type: String, required: true },
    tag: {
      type: String,
      enum: ['ball', 'wicket', 'boundary', 'milestone', 'over', 'innings', 'ai'],
      default: 'ball',
    },
    source: { type: String, enum: ['simulator', 'gemini', 'fallback'], default: 'simulator' },
    timestamp: { type: Number, required: true, index: true },
  },
  { timestamps: true }
);
CommentarySchema.index({ matchId: 1, seq: -1 });

const InningsSummarySchema = new Schema(
  {
    matchId: { type: String, required: true, index: true },
    inningsNumber: { type: Number, enum: [1, 2], required: true },
    battingTeamId: { type: String, required: true },
    bowlingTeamId: { type: String, required: true },
    runs: { type: Number, default: 0 },
    wickets: { type: Number, default: 0 },
    legalBalls: { type: Number, default: 0 },
    overs: { type: String, default: '0.0' },
    runRate: { type: Number, default: 0 },
    extras: { type: Schema.Types.Mixed, required: true },
    batters: { type: [Schema.Types.Mixed], default: [] },
    bowlers: { type: [Schema.Types.Mixed], default: [] },
    fallOfWickets: { type: [Schema.Types.Mixed], default: [] },
    partnerships: { type: [Schema.Types.Mixed], default: [] },
    overSummaries: { type: [Schema.Types.Mixed], default: [] },
    target: { type: Number, default: null },
    isCompleted: { type: Boolean, default: false },
  },
  { timestamps: true }
);
InningsSummarySchema.index({ matchId: 1, inningsNumber: 1 }, { unique: true });

const PredictionSchema = new Schema(
  {
    userId: { type: String, required: true, index: true },
    userName: { type: String, required: true },
    matchId: { type: String, required: true, index: true },
    category: {
      type: String,
      enum: ['winner', 'total_runs', 'next_wicket', 'player_of_match'],
      required: true,
    },
    choice: { type: String, required: true, trim: true, maxlength: 100 },
    locked: { type: Boolean, default: false },
    status: { type: String, enum: ['pending', 'correct', 'incorrect'], default: 'pending', index: true },
    pointsAwarded: { type: Number, default: 0 },
    resolvedAt: { type: Date, default: null },
  },
  { timestamps: true }
);
PredictionSchema.index({ userId: 1, matchId: 1, category: 1 });

const ChatMessageSchema = new Schema(
  {
    eventId: { type: String, required: true, unique: true, index: true },
    matchId: { type: String, required: true, index: true },
    userId: { type: String, required: true, index: true },
    userName: { type: String, required: true },
    userRole: { type: String, enum: ['fan', 'admin'], default: 'fan' },
    message: { type: String, required: true, trim: true, maxlength: 400 },
    deleted: { type: Boolean, default: false },
    timestamp: { type: Number, required: true, index: true },
  },
  { timestamps: true }
);
ChatMessageSchema.index({ matchId: 1, timestamp: -1 });

const PushSubscriptionSchema = new Schema(
  {
    userId: { type: String, default: null, index: true },
    endpoint: { type: String, required: true, unique: true },
    keys: {
      p256dh: { type: String, required: true },
      auth: { type: String, required: true },
    },
  },
  { timestamps: true }
);

export const UserModel = mongoose.models.User || mongoose.model('User', UserSchema);
export const MatchModel = mongoose.models.Match || mongoose.model('Match', MatchSchema);
export const BallModel = mongoose.models.Ball || mongoose.model('Ball', BallSchema);
export const CommentaryModel = mongoose.models.Commentary || mongoose.model('Commentary', CommentarySchema);
export const InningsSummaryModel =
  mongoose.models.InningsSummary || mongoose.model('InningsSummary', InningsSummarySchema);
export const PredictionModel = mongoose.models.Prediction || mongoose.model('Prediction', PredictionSchema);
export const ChatMessageModel = mongoose.models.ChatMessage || mongoose.model('ChatMessage', ChatMessageSchema);
export const PushSubscriptionModel =
  mongoose.models.PushSubscription || mongoose.model('PushSubscription', PushSubscriptionSchema);
