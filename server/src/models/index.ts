import mongoose, { Schema } from 'mongoose';


const extrasShape = {
  wide: { type: Number, default: 0 },
  noBall: { type: Number, default: 0 },
  bye: { type: Number, default: 0 },
  legBye: { type: Number, default: 0 },
};

const userSchema = new Schema({
  email: { type: String, required: true, unique: true, lowercase: true, trim: true },
  passwordHash: { type: String, required: true },
  name: { type: String, required: true, trim: true },
  role: { type: String, enum: ['fan', 'admin'], default: 'fan' },
}, { timestamps: true });

const matchSchema = new Schema({
  _id: { type: String },
  home: { type: String, default: 'North XI' },
  away: { type: String, default: 'South XI' },
  status: { type: String, enum: ['live', 'paused', 'complete'], default: 'live' },
  cycle: { type: Number, default: 1 },
  innings: { type: Number, default: 1 },
  nextSeq: { type: Number, default: 1 },
  lastPublishedSeq: { type: Number, default: 0 },
  totalRuns: { type: Number, default: 0 },
  wickets: { type: Number, default: 0 },
  legalBalls: { type: Number, default: 0 },
  striker: { type: String, default: 'Arjun Rao' },
  nonStriker: { type: String, default: 'Dev Patel' },
  bowler: { type: String, default: 'Rohan Singh' },
  nextBatterIndex: { type: Number, default: 2 },
  extras: { type: extrasShape, default: () => ({ wide: 0, noBall: 0, bye: 0, legBye: 0 }) },
  previousInnings: { runs: Number, wickets: Number, legalBalls: Number },
  simulatorIntervalMs: { type: Number, default: 7000 },
}, { timestamps: true });

const ballSchema = new Schema({
  matchId: { type: String, required: true },
  cycle: { type: Number, default: 1 },
  innings: { type: Number, required: true },
  seq: { type: Number, required: true },
  runs: { type: Number, required: true },
  batterRuns: { type: Number, required: true },
  extras: { type: Number, default: 0 },
  extraType: String,
  wicket: { type: Boolean, default: false },
  dismissal: String,
  dismissedPlayer: String,
  striker: String,
  bowler: String,
  legal: { type: Boolean, required: true },
  over: { type: Number, required: true },
  ballInOver: { type: Number, required: true },
  commentary: String,
  publishedAt: Date,
}, { timestamps: true });
ballSchema.index({ matchId: 1, seq: 1 }, { unique: true });
ballSchema.index({ matchId: 1, cycle: 1, innings: 1, over: 1 });

const predictionSchema = new Schema({
  matchId: String,
  cycle: { type: Number, default: 1 },
  innings: Number,
  over: Number,
  userId: { type: Schema.Types.ObjectId, ref: 'User' },
  bucket: { type: String, enum: ['0-5', '6-10', '11+'] },
  score: { type: Number, default: 0 },
  scoredAt: Date,
}, { timestamps: true });
predictionSchema.index({ matchId: 1, cycle: 1, innings: 1, over: 1, userId: 1 }, { unique: true });

const chatSchema = new Schema({
  matchId: String,
  userId: Schema.Types.ObjectId,
  name: String,
  text: String,
  fingerprint: String,
}, { timestamps: true });
chatSchema.index({ matchId: 1, createdAt: -1 });
chatSchema.index({ matchId: 1, userId: 1, fingerprint: 1, createdAt: -1 });

const commentarySchema = new Schema({
  matchId: String,
  cycle: { type: Number, default: 1 },
  innings: Number,
  seq: Number,
  text: String,
  status: { type: String, enum: ['generated', 'fallback', 'unavailable'], default: 'generated' },
}, { timestamps: true });
commentarySchema.index({ matchId: 1, cycle: 1, seq: 1 }, { unique: true });

const summarySchema = new Schema({
  matchId: String,
  cycle: { type: Number, default: 1 },
  innings: Number,
  text: String,
  highlights: [String],
  status: { type: String, enum: ['generated', 'fallback', 'unavailable'], default: 'generated' },
}, { timestamps: true });
summarySchema.index({ matchId: 1, cycle: 1, innings: 1 }, { unique: true });

const pushSchema = new Schema({
  userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  endpoint: { type: String, required: true, unique: true },
  subscription: { type: Schema.Types.Mixed, required: true },
}, { timestamps: true });

export const User = mongoose.models.User || mongoose.model('User', userSchema);
export const Match = mongoose.models.Match || mongoose.model('Match', matchSchema);
export const Ball = mongoose.models.Ball || mongoose.model('Ball', ballSchema);
export const Prediction = mongoose.models.Prediction || mongoose.model('Prediction', predictionSchema);
export const ChatMessage = mongoose.models.ChatMessage || mongoose.model('ChatMessage', chatSchema);
export const Commentary = mongoose.models.Commentary || mongoose.model('Commentary', commentarySchema);
export const InningsSummary = mongoose.models.InningsSummary || mongoose.model('InningsSummary', summarySchema);
export const PushSubscription = mongoose.models.PushSubscription || mongoose.model('PushSubscription', pushSchema);
