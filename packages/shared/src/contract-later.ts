import { accessTokenRoutes } from './access-tokens';
import { aiFileRoutes } from './ai-files';
import { aiForgeRoutes } from './ai-forge';
import { aiMcqTestRoutes } from './ai-mcq-tests';
import { bankMapRoutes } from './bank-map';
import { bgJobRoutes } from './bg-jobs';
import { businessOwnerRoutes } from './business-owner';
import { figureImportRoutes } from './figure-import';
import { ownQuestionRoutes } from './own-questions';
import { questionEnrichRoutes } from './question-enrich';
import { questionTableRoutes } from './question-table';
import { signupAttributionRoutes } from './signup-attribution';
import { writtenTestRoutes } from './written-tests';

/** Route groups added after the contract reached its size limit; spread into `routes`. */
export const laterRoutes = {
  ...signupAttributionRoutes,
  ...accessTokenRoutes,
  ...businessOwnerRoutes,
  ...bgJobRoutes,
  ...aiFileRoutes,
  ...ownQuestionRoutes,
  ...questionTableRoutes,
  ...questionEnrichRoutes,
  ...aiForgeRoutes,
  ...figureImportRoutes,
  ...bankMapRoutes,
  ...writtenTestRoutes,
  ...aiMcqTestRoutes,
} as const;
