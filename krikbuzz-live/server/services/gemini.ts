import { GoogleGenAI } from '@google/genai';
import type { BallDTO, InningsSummaryDTO, MatchDTO } from '../../shared/types.ts';
import { config } from '../config.ts';
import { logger } from '../logger.ts';

let cachedClient: GoogleGenAI | null = null;
let rateLimitedUntil = 0;
let rateLimitLogged = false;

function getGeminiClient(): GoogleGenAI | null {
  if (!config.geminiApiKey) return null;
  if (Date.now() < rateLimitedUntil) return null;
  if (!cachedClient) {
    cachedClient = new GoogleGenAI({
      apiKey: config.geminiApiKey,
      httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
    });
  }
  return cachedClient;
}

function handleGeminiError(contextLabel: string, err: unknown): void {
  const message = err instanceof Error ? err.message : String(err);
  const isRateLimit =
    message.includes('429') ||
    message.toLowerCase().includes('rate limit') ||
    message.includes('RESOURCE_EXHAUSTED');

  if (isRateLimit) {
    // Pause outbound Gemini calls until cooldown expires so we don't spam the API or logs
    const hoursMatch = message.match(/retry in\s+(\d+)h/i);
    const minsMatch = message.match(/(\d+)m/i);
    const parsedMs =
      hoursMatch || minsMatch
        ? (Number(hoursMatch?.[1] || 0) * 60 + Number(minsMatch?.[1] || 0)) * 60 * 1000
        : 30 * 60 * 1000;
    const cooldownMs = Math.min(Math.max(parsedMs, 60 * 1000), 60 * 60 * 1000);
    rateLimitedUntil = Date.now() + cooldownMs;

    if (!rateLimitLogged) {
      rateLimitLogged = true;
      logger.info(`Gemini API rate limit reached during ${contextLabel}; switching to grounded fallback until quota resets.`);
    }
    return;
  }

  logger.warn(`Gemini ${contextLabel} unavailable; using deterministic fallback.`, {
    error: message,
  });
}

export function isGeminiConfigured(): boolean {
  return Boolean(config.geminiApiKey);
}

export function isGeminiRateLimited(): boolean {
  return Date.now() < rateLimitedUntil;
}

function buildMatchContextString(
  match: MatchDTO,
  innings: InningsSummaryDTO[],
  recentBalls: BallDTO[]
): string {
  const battingTeam = match.battingTeamId === match.teamA.id ? match.teamA.name : match.teamB.name;
  const bowlingTeam = match.bowlingTeamId === match.teamA.id ? match.teamA.name : match.teamB.name;
  const activeInnings = innings.find((i) => i.inningsNumber === match.currentInnings) || innings[innings.length - 1];
  const activeBatters = activeInnings?.batters.filter((b) => b.isActive) || [];
  const activeBowler = activeInnings?.bowlers.find((b) => b.isActive);

  const lines = [
    `Match: ${match.title} (${match.series})`,
    `Venue: ${match.venue}, ${match.city}`,
    `Status: ${match.status.toUpperCase()} | Format: ${match.format} (${match.oversLimit} overs)`,
    `Innings ${match.currentInnings}: ${battingTeam} ${match.runs}/${match.wickets} (${match.overs} overs) vs ${bowlingTeam}`,
    `Current Run Rate (CRR): ${match.runRate.toFixed(2)}`,
  ];

  if (match.target !== null) {
    lines.push(`Target: ${match.target} | Required Run Rate (RRR): ${match.requiredRunRate?.toFixed(2) ?? 'N/A'}`);
  }
  if (match.resultText) {
    lines.push(`Result: ${match.resultText}`);
  }
  if (match.currentPartnership) {
    lines.push(
      `Current Partnership: ${match.currentPartnership.runs} runs off ${match.currentPartnership.balls} balls (${match.currentPartnership.batter1Name} & ${match.currentPartnership.batter2Name})`
    );
  }
  if (activeBatters.length > 0) {
    lines.push(
      `At the crease: ${activeBatters
        .map((b) => `${b.name}${b.isOnStrike ? '*' : ''} ${b.runs} (${b.balls}b, ${b.fours}x4, ${b.sixes}x6, SR ${b.strikeRate})`)
        .join('; ')}`
    );
  }
  if (activeBowler) {
    lines.push(
      `Current Bowler: ${activeBowler.name} ${activeBowler.overs}-${activeBowler.maidens}-${activeBowler.runsConceded}-${activeBowler.wickets} (Econ ${activeBowler.economy})`
    );
  }
  if (recentBalls.length > 0) {
    const recent = recentBalls
      .slice(0, 8)
      .reverse()
      .map((b) => `${b.displayOver}: ${b.shortLabel} (${b.batterName} off ${b.bowlerName})`)
      .join(' | ');
    lines.push(`Recent deliveries: ${recent}`);
  }

  return lines.join('\n');
}

export async function generateAICommentaryLine(
  match: MatchDTO,
  ball: BallDTO,
  innings: InningsSummaryDTO[]
): Promise<{ text: string; source: 'gemini' | 'fallback' }> {
  const client = getGeminiClient();
  // Keep commentary economical and responsive: call Gemini for wickets, boundaries, and over endings
  if (!client || (!ball.isWicket && !ball.isBoundary && ball.ballInOver !== 6)) {
    return { text: ball.commentaryText, source: 'fallback' };
  }

  try {
    const ctx = buildMatchContextString(match, innings, [ball]);
    const prompt = `Write one crisp, exciting broadcast cricket commentary sentence (max 24 words) describing this exact delivery:\nOver ${ball.displayOver}: ${ball.bowlerName} to ${ball.batterName} — ${ball.shortLabel} (${ball.deliveryType}). Score is now ${ball.scoreAfter}.\nContext:\n${ctx}\nDo NOT invent extra stats or player names.`;

    const interaction = await client.interactions.create({
      model: config.geminiModel,
      input: prompt,
      system_instruction:
        'You are a veteran live cricket television commentator. Be vivid, concise, and strictly accurate to the supplied scoreboard figures.',
      generation_config: { thinking_level: 'minimal' },
      store: false,
    });

    const text = interaction.output_text?.trim();
    if (text) {
      return { text: text.replace(/^"|"$/g, ''), source: 'gemini' };
    }
  } catch (err) {
    handleGeminiError('commentary', err);
  }

  return { text: ball.commentaryText, source: 'fallback' };
}

export async function answerCricketQuestion(
  question: string,
  match: MatchDTO | null,
  innings: InningsSummaryDTO[],
  recentBalls: BallDTO[]
): Promise<{ answer: string; source: 'gemini' | 'fallback'; model: string }> {
  const client = getGeminiClient();
  const context = match
    ? buildMatchContextString(match, innings, recentBalls)
    : 'No active match selected.';

  if (client) {
    try {
      const interaction = await client.interactions.create({
        model: config.geminiModel,
        input: `Live Match Facts:\n${context}\n\nUser Question: ${question}`,
        system_instruction:
          'You are the Krikbuzz Live AI Cricket Assistant. Answer concisely (3–6 sentences) using ONLY the supplied live match statistics for match facts. Never invent live scores or player stats. When asked to forecast or predict an outcome, clearly label it as an estimate based on current run rate, wickets in hand, and match phase. For general cricket rules questions, explain clearly and accurately.',
        generation_config: { thinking_level: 'low' },
        store: false,
      });

      const text = interaction.output_text?.trim();
      if (text) {
        return { answer: text, source: 'gemini', model: config.geminiModel };
      }
    } catch (err) {
      handleGeminiError('assistant', err);
    }
  }

  return {
    answer: buildDeterministicAssistantAnswer(question, match, innings, recentBalls),
    source: 'fallback',
    model: 'deterministic-fallback',
  };
}

export async function generateMatchSummary(
  match: MatchDTO,
  innings: InningsSummaryDTO[],
  recentBalls: BallDTO[]
): Promise<{ summary: string; source: 'gemini' | 'fallback'; model: string }> {
  const client = getGeminiClient();
  const context = buildMatchContextString(match, innings, recentBalls);

  if (client) {
    try {
      const interaction = await client.interactions.create({
        model: config.geminiModel,
        input: `Write a crisp broadcast match summary (4–5 sentences) using only these verified facts:\n${context}`,
        system_instruction:
          'You are a senior cricket analyst for Krikbuzz Live. Summarize momentum, key batters/bowlers, run rate pressure, and clearly mark any win outlook as an estimate. Never fabricate statistics.',
        generation_config: { thinking_level: 'low' },
        store: false,
      });

      const text = interaction.output_text?.trim();
      if (text) {
        return { summary: text, source: 'gemini', model: config.geminiModel };
      }
    } catch (err) {
      handleGeminiError('summary', err);
    }
  }

  const battingTeam = match.battingTeamId === match.teamA.id ? match.teamA.name : match.teamB.name;
  const bowlingTeam = match.bowlingTeamId === match.teamA.id ? match.teamA.name : match.teamB.name;
  const activeInnings = innings.find((i) => i.inningsNumber === match.currentInnings);
  const topBatter = activeInnings?.batters
    .slice()
    .sort((a, b) => b.runs - a.runs)[0];
  const topBowler = activeInnings?.bowlers
    .slice()
    .sort((a, b) => b.wickets - a.wickets || a.runsConceded - b.runsConceded)[0];

  const parts = [
    `${battingTeam} are ${match.runs}/${match.wickets} after ${match.overs} overs against ${bowlingTeam} at ${match.venue}, scoring at ${match.runRate.toFixed(2)} runs per over.`,
  ];
  if (topBatter) {
    parts.push(`${topBatter.name} leads the batting effort with ${topBatter.runs} off ${topBatter.balls} balls (SR ${topBatter.strikeRate}).`);
  }
  if (topBowler) {
    parts.push(`With the ball, ${topBowler.name} has figures of ${topBowler.wickets}/${topBowler.runsConceded} in ${topBowler.overs} overs.`);
  }
  if (match.target !== null && match.requiredRunRate !== null) {
    parts.push(
      `Chasing ${match.target}, the required rate stands at ${match.requiredRunRate.toFixed(2)} per over. Estimate: ${
        match.requiredRunRate <= match.runRate + 1 ? 'the chasing side remains competitive' : 'the bowling side holds the edge'
      }.`
    );
  } else if (match.resultText) {
    parts.push(`Final result: ${match.resultText}.`);
  } else {
    parts.push(
      `Estimate: at this scoring pace, a full 20-over total projects near ${Math.round(match.runRate * match.oversLimit)} runs.`
    );
  }

  return { summary: parts.join(' '), source: 'fallback', model: 'deterministic-fallback' };
}

function buildDeterministicAssistantAnswer(
  question: string,
  match: MatchDTO | null,
  innings: InningsSummaryDTO[],
  recentBalls: BallDTO[]
): string {
  const q = question.toLowerCase();
  if (!match) {
    return 'No active match is loaded right now. Open the Live Match Centre to inspect ball-by-ball statistics.';
  }

  const battingTeam = match.battingTeamId === match.teamA.id ? match.teamA.name : match.teamB.name;
  const activeInnings = innings.find((i) => i.inningsNumber === match.currentInnings) || innings[innings.length - 1];
  const activeBatters = activeInnings?.batters.filter((b) => b.isActive) || [];
  const activeBowler = activeInnings?.bowlers.find((b) => b.isActive);

  if (q.includes('score') || q.includes('current')) {
    return `${battingTeam} are currently ${match.runs}/${match.wickets} in ${match.overs} overs (CRR ${match.runRate.toFixed(2)})${
      match.target ? `, chasing ${match.target} with RRR ${match.requiredRunRate?.toFixed(2) ?? 'N/A'}` : ''
    }.`;
  }

  if (q.includes('batting') || q.includes('crease') || q.includes('striker')) {
    if (activeBatters.length === 0) return `No batters are currently active (${match.status}).`;
    return `At the crease for ${battingTeam}: ${activeBatters
      .map((b) => `${b.name}${b.isOnStrike ? ' (on strike)' : ''} — ${b.runs} (${b.balls} balls, ${b.fours}x4, ${b.sixes}x6, SR ${b.strikeRate})`)
      .join(' and ')}.`;
  }

  if (q.includes('last over') || q.includes('recent') || q.includes('happened')) {
    const last6 = recentBalls.slice(0, 6).reverse();
    if (last6.length === 0) return 'No deliveries have been bowled yet in this match.';
    return `Last ${last6.length} deliveries: ${last6
      .map((b) => `${b.displayOver} (${b.shortLabel}) ${b.batterName} off ${b.bowlerName}`)
      .join('; ')}. Current score: ${match.runs}/${match.wickets}.`;
  }

  if (q.includes('required') || q.includes('rrr') || q.includes('target')) {
    if (match.target === null) {
      return `This is the 1st innings, so there is no target or required run rate yet. Current run rate is ${match.runRate.toFixed(2)}.`;
    }
    return `The target is ${match.target}. ${battingTeam} need ${Math.max(0, match.target - match.runs)} runs with a required run rate of ${match.requiredRunRate?.toFixed(2) ?? 'N/A'}.`;
  }

  if (q.includes('lbw') || q.includes('rule') || q.includes('duckworth') || q.includes('powerplay')) {
    return 'In T20 cricket, the first 6 overs form the mandatory powerplay with at most 2 fielders permitted outside the 30-yard circle. After that, up to 5 fielders may be positioned outside. Wides and no-balls add 1 extra run and do not count as legal deliveries.';
  }

  if (q.includes('win') || q.includes('estimate') || q.includes('situation') || q.includes('predict')) {
    if (match.target !== null && match.requiredRunRate !== null) {
      const pressure = match.requiredRunRate - match.runRate;
      const fav = pressure <= 0.8 ? battingTeam : match.bowlingTeamId === match.teamA.id ? match.teamA.name : match.teamB.name;
      return `Estimate (not guaranteed): ${fav} hold a slight advantage right now based on CRR ${match.runRate.toFixed(2)} vs RRR ${match.requiredRunRate.toFixed(2)} with ${10 - match.wickets} wickets in hand.`;
    }
    return `Estimate (not guaranteed): scoring at ${match.runRate.toFixed(2)} per over, ${battingTeam} are projecting around ${Math.round(
      match.runRate * match.oversLimit
    )} runs from 20 overs with ${10 - match.wickets} wickets remaining.`;
  }

  return `${match.title}: ${battingTeam} ${match.runs}/${match.wickets} (${match.overs} ov, CRR ${match.runRate.toFixed(2)}). ${
    activeBatters.length ? `Batting: ${activeBatters.map((b) => `${b.name} ${b.runs}(${b.balls})`).join(', ')}. ` : ''
  }${activeBowler ? `Bowling: ${activeBowler.name} ${activeBowler.wickets}/${activeBowler.runsConceded} (${activeBowler.overs}).` : ''} (Deterministic summary — add GEMINI_API_KEY in your environment for full Gemini responses.)`;
}
