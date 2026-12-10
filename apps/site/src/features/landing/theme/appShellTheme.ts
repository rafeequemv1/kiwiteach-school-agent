import { landingTheme } from './landingTheme';

/**
 * App shell: white sidebar (dark mode uses ChatGPT-like slate via `.dark`).
 */
export const appShellTheme = {
  mainBackground: landingTheme.colors.page,

  sidebar: {
    gradient: 'linear-gradient(180deg, #ffffff 0%, #ffffff 55%, #f8fafc 100%)',
    border: 'border-zinc-200',
    navActiveClass:
      'bg-zinc-100 text-zinc-900 font-semibold',
    navInactiveClass:
      'text-zinc-600 hover:bg-zinc-100 hover:text-zinc-900 font-normal',
    logoWrap: 'bg-white border border-zinc-200',
    footerBorder: 'border-zinc-200',
  },

  button: {
    primary:
      'bg-indigo-500 hover:bg-indigo-400 text-white font-semibold shadow-sm shadow-indigo-900/20',
    primarySubtle:
      'bg-indigo-100 hover:bg-indigo-200 text-indigo-900 border border-indigo-200/80',
    outlineOnDark:
      'border border-indigo-400/40 text-indigo-100 hover:bg-indigo-950/40 hover:text-white',
  },

  accent: {
    spinner: 'border-indigo-400/20 border-t-indigo-200',
    icon: 'text-indigo-300',
  },
} as const;

export type AppShellTheme = typeof appShellTheme;
