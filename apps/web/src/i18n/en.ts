/** Every string the UI shows. Add a language by copying this file with the same keys. */
export const en = {
  'app.name': 'KiwiTeach',
  'home.signOut': 'Sign out',
  'home.schools': 'Your schools',
  'home.noSchools': 'You are not in a school yet. Create one, or ask your school to invite you.',
  'home.loadFailed': 'We could not load your schools.',
  'role.owner': 'Owner',
  'role.admin': 'Admin',
  'role.teacher': 'Teacher',
  'role.student': 'Student',
  'createSchool.title': 'Create a school',
  'createSchool.name': 'School name',
  'createSchool.slug': 'Web address',
  'createSchool.slugHint': 'Lowercase letters, numbers and hyphens, 3 to 48 characters.',
  'createSchool.submit': 'Create school',
  'createSchool.creating': 'Creating…',
  'createSchool.created': '{name} is ready.',
  'error.slug_taken': 'That web address is taken. Try another.',
  'error.school_limit': 'You have reached the limit of 10 schools.',
  'error.rate_limited': 'Too many requests. Please wait a minute and try again.',
  'error.code_invalid': 'That code is wrong or has expired. Ask for a new one.',
  'error.code_rate_limited':
    'A code was sent a moment ago. Please wait 30 seconds before asking again.',
  'error.email_unavailable': 'We could not send the email right now. Please try again shortly.',
  'error.generic': 'Something went wrong. Please try again.',
  'common.loading': 'Loading…',
  'common.retry': 'Try again',
  'common.unavailable': 'KiwiTeach is not reachable right now.',
} as const;

export type MessageKey = keyof typeof en;
