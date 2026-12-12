import { accessTokenRoutes } from './access-tokens';
import { aiFileRoutes } from './ai-files';
import { aiForgeRoutes } from './ai-forge';
import { bankMapRoutes } from './bank-map';
import { bgJobRoutes } from './bg-jobs';
import { blogAiRoutes } from './blog-ai';
import { businessOwnerRoutes } from './business-owner';
import { figureImportRoutes } from './figure-import';
import { ownQuestionRoutes } from './own-questions';
import { questionEnrichRoutes } from './question-enrich';
import { questionTableRoutes } from './question-table';
import { signupAttributionRoutes } from './signup-attribution';

/** Route groups added after the contract reached its size limit; spread into `routes`. */
export const laterRoutes = {
  ...signupAttributionRoutes,
  ...accessTokenRoutes,
  ...businessOwnerRoutes,
  ...blogAiRoutes,
  ...bgJobRoutes,
  ...aiFileRoutes,
  ...ownQuestionRoutes,
  ...questionTableRoutes,
  ...questionEnrichRoutes,
  ...aiForgeRoutes,
  ...figureImportRoutes,
  ...bankMapRoutes,
} as const;
