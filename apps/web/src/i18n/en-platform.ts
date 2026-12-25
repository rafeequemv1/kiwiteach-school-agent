/** Admin: AI models, permissions (decision 0021). Spread into en.ts. */
export const enPlatform = {
  'admin.tab.ai': 'AI models',
  'admin.tab.permissions': 'Roles & permissions',

  'platform.ai.title': 'AI models',
  'platform.ai.hint':
    'Choose the model for each job. Only models with a price in the budget code are offered; the agent only lists models that call tools, and the chat only models that stream answers. Claude models can be chosen once the secret ANTHROPIC_API_KEY is saved for the kiwiteach Worker in Cloudflare.',
  'platform.ai.slot.chat': 'Chat: streamed teaching answers',
  'platform.ai.slot.agent': 'Agent: the School Agent acting with tools',
  'platform.ai.slot.assist': 'Assist: chat summaries and content suggestions',
  'platform.ai.fallback': 'Default: {model}',
  'platform.ai.price': '{input} in · {output} out per million tokens',
  'platform.ai.running': 'Running now: {model}',
  'error.model_needs_key': 'Add the Claude API key to the server before choosing a Claude model.',
  'platform.ai.needsKey': 'Needs the Claude API key',
  'platform.ai.save': 'Save model',
  'platform.ai.saved': 'Saved. New answers use it within a minute.',

  'platform.perm.title': 'School roles and permissions',
  'platform.perm.hint':
    'What each role in a school may do. This is fixed in code so every school works the same way; platform roles (operator, reviewer) are granted in Staff roles.',
  'platform.perm.permission': 'Permission',
  'platform.perm.yes': 'Allowed',
  'platform.perm.no': 'Not allowed',
  'platform.perm.school.read': 'Open the school',
  'platform.perm.school.manage': 'Rename, brand or delete the school',
  'platform.perm.members.read': 'See members',
  'platform.perm.members.manage': 'Invite, change and remove members',
  'platform.perm.audit.read': 'Read the audit log and AI use',
  'platform.perm.billing.manage': 'Manage the plan and payments',
  'platform.perm.ai.use': 'Use the AI chat',
  'platform.perm.questions.read': 'Browse the question bank',
  'platform.perm.tests.write': 'Make tests and exams',
  'platform.perm.students.manage': 'Manage classes and students',

  'platform.audit.title': 'Recent platform changes',
  'platform.audit.none': 'No changes yet.',
  'platform.audit.row': '{action} · {actor}',
  'platform.staffHint':
    'Operators run this admin; reviewers check bank questions. KiwiTeach always keeps at least one operator.',

  'error.last_operator':
    'KiwiTeach needs at least one operator. Make someone else an operator first.',
  'error.model_not_allowed': 'Choose a model from the list.',
} as const;
