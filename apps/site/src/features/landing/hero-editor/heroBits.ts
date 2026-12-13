import type { CSSProperties } from 'react';

/** A piece's entry delay, read by the .he-in and .he-pop animations. */
export const delay = (ms: number) => ({ '--d': `${ms}ms` }) as CSSProperties;

/** The app's skill icons, copied to the site's public/skill-icons. */
export const skillIcon = (name: string) => `/skill-icons/${name}.svg`;
