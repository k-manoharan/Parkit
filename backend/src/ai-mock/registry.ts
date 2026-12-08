import { AiAdapter } from './aiAdapter.interface';
import { mockAiAdapter } from './mockAiAdapter';
import { realAiAdapter } from './realAiAdapter';
import { logger } from '../middleware/requestLogger';

const useReal = process.env.AI_ADAPTER === 'real';
if (useReal) {
  logger.info('🤖 AI Adapter initialized in REAL mode (external ML microservices).');
} else {
  logger.info('🤖 AI Adapter initialized in MOCK mode (deterministic local responses).');
}

let adapter: AiAdapter = useReal ? realAiAdapter : mockAiAdapter;

export function getAiAdapter(): AiAdapter {
  return adapter;
}

export function setAiAdapter(next: AiAdapter): void {
  adapter = next;
}
