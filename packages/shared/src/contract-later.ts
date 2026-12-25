import { accessTokenRoutes } from './access-tokens';
import { adminUsageRoutes } from './admin-usage';
import { aiFileRoutes } from './ai-files';
import { aiForgeRoutes } from './ai-forge';
import { aiMcqTestRoutes } from './ai-mcq-tests';
import { bankMapRoutes } from './bank-map';
import { bgJobRoutes } from './bg-jobs';
import { businessOwnerRoutes } from './business-owner';
import { examSyllabusRoutes } from './exam-syllabus';
import { figureImportRoutes } from './figure-import';
import { mcpConnectRoutes } from './mcp-connect';
import { onboardingRoutes } from './onboarding';
import { ownQuestionRoutes } from './own-questions';
import { questionStatsRoutes } from './question-stats';
import { questionTableRoutes } from './question-table';
import { signupAttributionRoutes } from './signup-attribution';
import { studyRoutes } from './study';
import { writtenTestRoutes } from './written-tests';

/** Route groups added after the contract reached its size limit; spread into `routes`. */
export const laterRoutes = {
  ...signupAttributionRoutes,
  ...accessTokenRoutes,
  ...mcpConnectRoutes,
  ...adminUsageRoutes,
  ...businessOwnerRoutes,
  ...bgJobRoutes,
  ...aiFileRoutes,
  ...ownQuestionRoutes,
  ...questionTableRoutes,
  ...questionStatsRoutes,
  ...onboardingRoutes,
  ...studyRoutes,
  ...examSyllabusRoutes,
  ...aiForgeRoutes,
  ...figureImportRoutes,
  ...bankMapRoutes,
  ...writtenTestRoutes,
  ...aiMcqTestRoutes,
} as const;
