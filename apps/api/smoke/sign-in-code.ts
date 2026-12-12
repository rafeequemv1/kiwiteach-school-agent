/** The first sign-in code logged after `seen` earlier ones. */
export async function waitForCode(logs: () => string, seen = 0): Promise<string> {
  for (let i = 0; i < 40; i++) {
    const codes = [...logs().matchAll(/(\d{6}) is your KiwiTeach sign-in code/g)];
    const next = codes[seen]?.[1];
    if (next) return next;
    await new Promise((r) => setTimeout(r, 250));
  }
  throw new Error('no sign-in code in the Worker logs');
}
