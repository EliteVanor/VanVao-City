// V_126: where the game lives. The one place that names its main address: a link a player sends always leads there,
// also from the copy on GitHub Pages. Moving the game: change MAIN, and the links in index.html and the two READMEs
// (tests/deploy.test.mjs checks that they agree).
export const MAIN = 'https://vanvaocity.elitevanor.workers.dev/';
const COPIES = ['elitevanor.github.io'];

/** Is this page the spare copy? Not for a preview or localhost: a link from there stays there. */
export const isCopy = (href) => COPIES.includes(new URL(href).hostname);

/** The page a friend should open: only the address, nothing of what this player has behind the "?". */
const playUrl = (href) => (isCopy(href) ? new URL(MAIN) : new URL(new URL(href).pathname, href));

export function inviteUrl(href, code) {
  if (!code) return '';
  const url = playUrl(href);
  url.searchParams.set('room', code);
  return url.toString();
}

/** The name under a tall photo. */
export const siteName = (href) => playUrl(href).host;
