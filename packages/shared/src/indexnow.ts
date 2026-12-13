/**
 * The site's IndexNow key (https://www.indexnow.org). Public by design: search
 * engines check that https://www.kiwiteach.com/<key>.txt holds it
 * (apps/site/public/<key>.txt). scripts/indexnow-submit.mjs sends it after a deploy.
 */
export const INDEXNOW_KEY = 'ffb2491d8c29c7859df64328e56b0ae2';
