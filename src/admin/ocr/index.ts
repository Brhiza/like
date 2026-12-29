import type { AiDonationResult, AiSponsorResult } from '../../types/like.js';
import { recognizeImageFile, type OcrStage } from './engine.js';
import { parseDonationOcr, parseSponsorOcr } from './parser.js';

export { warmupOcrAssets, type OcrLine, type OcrStage } from './engine.js';

export async function extractSponsorFromFile(
  file: File,
  onStage?: (stage: OcrStage) => void,
): Promise<AiSponsorResult> {
  const lines = await recognizeImageFile(file, onStage, { mode: 'sponsor' });
  return parseSponsorOcr(lines);
}

export async function extractDonationFromFile(
  file: File,
  knownFoundations: string[] = [],
  onStage?: (stage: OcrStage) => void,
): Promise<AiDonationResult> {
  const lines = await recognizeImageFile(file, onStage, { mode: 'donation' });
  return parseDonationOcr(lines, knownFoundations);
}
