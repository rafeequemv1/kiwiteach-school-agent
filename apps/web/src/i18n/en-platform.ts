/** Admin: platform branding, AI models, permissions (decision 0021). Spread into en.ts. */
export const enPlatform = {
  'admin.tab.branding': 'Branding',
  'admin.tab.ai': 'AI models',
  'admin.tab.permissions': 'Roles & permissions',

  'platform.branding.title': 'Platform branding',
  'platform.branding.hint':
    'The name, tagline, logo, colours and support address the app and its emails use. Each school sets its own branding in Settings.',
  'platform.name': 'Product name',
  'platform.tagline': 'Tagline',
  'platform.supportEmail': 'Support email',
  'platform.primary': 'Primary colour',
  'platform.accent': 'Accent colour',
  'platform.save': 'Save branding',
  'platform.saved': 'Saved. Everyone sees the new branding within a minute.',
  'platform.reset': 'Reset form to defaults',
  'platform.logo': 'Logo',
  'platform.uploadLogo': 'Upload logo',
  'platform.replaceLogo': 'Replace logo',
  'platform.removeLogo': 'Remove logo',
  'platform.logoHint': 'PNG, JPEG or WebP, under 512 KB. Shown beside the name in the app.',
  'platform.preview': 'Live preview',
  'platform.previewHint': 'Uses the form as it is, saved or not.',
  'platform.previewActive': 'Active',
  'platform.previewItem': 'Item',
  'platform.previewBody': 'Dashboard body copy preview.',
  'platform.previewButton': 'Primary',

  'platform.ai.title': 'AI models',
  'platform.ai.hint':
    'Choose the Workers AI model for each job. Only models with a price in the budget code are offered; the agent only lists models that call tools, and the chat only models that stream answers.',
  'platform.ai.slot.chat': 'Chat: streamed teaching answers',
  'platform.ai.slot.agent': 'Agent: the School Agent acting with tools',
  'platform.ai.slot.assist': 'Assist: chat summaries and content suggestions',
  'platform.ai.fallback': 'Default: {model}',
  'platform.ai.price': '{input} in · {output} out per million tokens',
  'platform.ai.running': 'Running now: {model}',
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
