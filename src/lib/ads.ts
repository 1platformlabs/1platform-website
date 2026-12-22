/**
 * The owner's advertising account, as data — never as markup (D-4, same reasoning as
 * `tag-manager.ts`): the Core stores `pub-` and sixteen digits, and the code around it is
 * written here. `readModules` already dropped anything that does not match.
 *
 * TWO SPELLINGS of one id: pages carry `ca-pub-…`; `ads.txt` carries `pub-…`.
 */
const ID = /^pub-[0-9]{16}$/

function checked(publisherId: string): string {
  if (!ID.test(publisherId)) throw new Error('ads: not a publisher id')
  return publisherId
}

/** The account mark every page carries, so the network can verify who owns the site. */
export const adsAccount = (publisherId: string): string => `ca-${checked(publisherId)}`

export const adsScriptSrc = (publisherId: string): string =>
  `https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${adsAccount(publisherId)}`

/** The one line of `/ads.txt`. The last field is the network's own certification id. */
export const adsTxtLine = (publisherId: string): string => `google.com, ${checked(publisherId)}, DIRECT, f08c47fec0942fa0`
