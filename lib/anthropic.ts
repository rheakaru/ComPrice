import Anthropic from "@anthropic-ai/sdk";

let client: Anthropic | null = null;

export function anthropic(): Anthropic {
  if (client) return client;
  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) throw new Error("ANTHROPIC_API_KEY is not set");
  client = new Anthropic({ apiKey });
  return client;
}

export const MODEL = "claude-sonnet-4-6";

export interface BriefInput {
  commodity: string;
  market: string;
  district: string;
  state: string;
  history: { date: string; modalPrice: number }[];
}

const SYSTEM = `You are a commodity market analyst writing for ComPrice, a tool used by Indian agri-traders, FMCG procurement teams, and processors. Be specific with numbers. Do not speculate beyond the data. Do not give buy/sell recommendations (we are not SEBI-registered). If the data is too sparse to draw conclusions, say so.`;

export async function generateBrief(input: BriefInput): Promise<string> {
  const userPrompt = `Given the recent price history of ${input.commodity} at ${input.market} APMC (${input.district}, ${input.state}), write a 3-4 sentence brief that:
1. States the current price level and how it compares to the 30-day and 90-day average
2. Notes any unusual movement (sharp swings, gaps in reporting, sustained trend)
3. Suggests one actionable observation a procurement manager or trader might care about

Recent price data (₹/quintal, modal prices):
${JSON.stringify(input.history, null, 2)}`;

  const res = await anthropic().messages.create({
    model: MODEL,
    max_tokens: 400,
    temperature: 0.3,
    system: SYSTEM,
    messages: [{ role: "user", content: userPrompt }],
  });
  const block = res.content.find((b) => b.type === "text");
  return block && block.type === "text" ? block.text.trim() : "";
}
