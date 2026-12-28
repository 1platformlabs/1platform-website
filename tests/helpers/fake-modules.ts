/**
 * The Core's MODULE surface for one fake site (sitios-de-contenido-monetizables): the
 * `modules` key of the editorial read, the standard pages, the referral counter and the
 * public directory, with the epic's contract — same envelope, same typed codes, same
 * page sizes, and the errors too (404, 429, 503, a Core that is down, a rotten block).
 */

export interface FakeListing {
  slug: string; name: string;
  state: { slug: string; name: string }; city: { slug: string; name: string };
  categories: string[]; address: string | null; lat: number | null; lng: number | null;
  phones: string[]; whatsapp: string | null; website: string | null;
  hours: { label: string | null; days: string[]; opens: string | null; closes: string | null; all_day: boolean }[];
  description: string | null; attributes: Record<string, boolean | string | string[]>;
  faq: { question: string; answer: string }[];
  facts: Record<string, { source_id: string; checked_at: string }>;
  photo?: { url: string; alt: string | null } | null;
  timezone?: string | null;
  distance_m?: number;
  quality: 'complete' | 'partial' | 'basic'; status: 'draft' | 'published' | 'hidden'; updated_at: string;
}

export interface FakeDirectory {
  base: string; singular: string; plural: string; schema_type: string;
  fields: { key: string; label: string; type: 'text' | 'boolean' | 'list' }[];
  categories: { id: string; name: string }[];
  sources: { id: string; name: string; url: string | null; note: string | null }[];
  sections?: string[];
  /** What the Core says of a first page: whether it is worth indexing, and what its listings share. */
  compare?: (items: FakeListing[]) => { indexable: boolean; comparison: unknown };
  listings: FakeListing[];
  /** Every read that reached this fake, as `path?query`. */
  reads?: string[];
  reports?: Record<string, unknown>[];
  requests?: Record<string, unknown>[];
  reportStatus?: () => number | null;
  /** Answer every read with this status; `'hang'` never answers. */
  failWith?: () => number | 'hang' | null;
}

export interface FakeModules {
  /** Blocks as the Core publishes them. A function, so a test can change them mid-run. */
  blocks?: () => Record<string, unknown>;
  /** `true` = an API from before the epic: the `modules` key is not sent at all. */
  omitKey?: boolean;
  pages?: { locale: string; key: string; title: string; body: string }[];
  directory?: FakeDirectory;
  hits?: string[];
  /** Status of the click counter; `'hang'` never answers. */
  hitStatus?: () => number | 'hang';
}

type Answer = { status: number; data?: unknown } | 'hang';
const RANK = { complete: 0, partial: 1, basic: 2 };
const compare = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0);
const ORDER: Record<string, number> = { about: 0, contact: 1, faq: 2, privacy: 3 };
const PAGE = 24;
const live = (d: FakeDirectory) => d.listings.filter((l) => l.status === 'published');
const complete = (items: FakeListing[]) => items.filter((l) => l.quality === 'complete').length;
const fold = (s: string) => s.normalize('NFKD').replace(/\p{M}/gu, '').toLowerCase();

/** The `modules` key, or `undefined` when the API does not send it. */
export function projectModules(modules: FakeModules | undefined, locale: string): unknown {
  if (!modules || modules.omitKey) return undefined;
  const d = modules.directory;
  return {
    ads: null,
    layout: null,
    pages: (modules.pages ?? []).filter((p) => p.locale === locale).sort((a, b) => ORDER[a.key] - ORDER[b.key]).map((p) => ({ key: p.key, title: p.title })),
    referrals: [],
    store: null,
    directory: d
      ? { base: d.base, singular: d.singular, plural: d.plural, schema_type: d.schema_type, categories: d.categories, indexable_count: complete(live(d)) }
      : null,
    ...modules.blocks?.(),
  };
}

const card = (l: FakeListing) => ({
  slug: l.slug, name: l.name, state: l.state, city: l.city, categories: l.categories, address: l.address,
  phones: l.phones, whatsapp: l.whatsapp, quality: l.quality, hours: l.hours, ...(l.photo && { photo: l.photo }),
  ...(l.timezone !== undefined && { timezone: l.timezone }), ...(l.distance_m !== undefined && { distance_m: l.distance_m }),
});

function group<T extends { slug: string; name: string }>(items: FakeListing[], of: (l: FakeListing) => T) {
  const out = new Map<string, { slug: string; name: string; items: FakeListing[] }>();
  for (const l of items) {
    const place = of(l);
    const entry = out.get(place.slug) ?? { ...place, items: [] };
    entry.items.push(l);
    out.set(place.slug, entry);
  }
  return [...out.values()].sort((a, b) => compare(a.slug, b.slug));
}

const categoryCounts = (d: FakeDirectory, items: FakeListing[]) =>
  d.categories
    .map((c) => ({ ...c, items: items.filter((l) => l.categories.includes(c.id)) }))
    .filter((c) => c.items.length > 0)
    .map((c) => ({ id: c.id, name: c.name, count: c.items.length, complete: complete(c.items) }));

function directoryAnswer(d: FakeDirectory, path: string, query: URLSearchParams, method: string, body: string): Answer {
  const missing: Answer = { status: 404, data: { code: 'site_listing_not_found' } };
  const failure = d.failWith?.();
  if (failure) return failure === 'hang' ? 'hang' : { status: failure };
  // Complete first, then by place and name (`PUBLIC_SORT` of the Core).
  const all = live(d).sort(
    (a, b) =>
      RANK[a.quality] - RANK[b.quality] || compare(a.state.slug, b.state.slug) || compare(a.city.slug, b.city.slug) || compare(a.name, b.name) || compare(a.slug, b.slug),
  );
  // FastAPI's own refusal of a value out of its limits, before any code of the Core runs.
  const invalid: Answer = { status: 422 };
  const fits = (value: string | null, max: number) => value === null || (value.length >= 1 && value.length <= max);
  const number = query.get('page') ?? '1';
  if (!/^\d+$/.test(number) || Number(number) < 1 || Number(number) > 1000) return invalid;

  if (path === '/reports' && method === 'POST') {
    const status = d.reportStatus?.();
    if (status) return { status, data: { code: 'site_listing_report_limit' } };
    const report = JSON.parse(body || '{}');
    if (!all.some((l) => l.slug === report.listing)) return missing;
    if (!['data', 'claim'].includes(report.kind) || String(report.message ?? '').trim().length < 3 || /</.test(report.message) || (report.email && !/^[^@\s<>]+@[^@\s<>]+\.[^@\s<>]+$/.test(report.email))) return { status: 422, data: { code: 'site_listing_invalid' } };
    (d.reports ??= []).push(report);
    return { status: 202, data: { code: 'site_listing_report_received' } };
  }
  if (path === '/requests' && method === 'POST') {
    const status = d.reportStatus?.();
    if (status) return { status, data: { code: 'site_listing_report_limit' } };
    const asked = JSON.parse(body || '{}');
    const known = ['name', 'state', 'city', 'category', 'address', 'phone', 'website', 'email', 'message'];
    const fine = Object.entries(asked).every(([k, v]) => known.includes(k) && typeof v === 'string' && !v.includes('<')) &&
      ['name', 'state', 'city'].every((k) => asked[k]) && /^[^@\s<>]+@[^@\s<>]+\.[^@\s<>]+$/.test(asked.email ?? '') &&
      (!asked.category || d.categories.some((c) => c.id === asked.category));
    if (!fine) return { status: 422, data: { code: 'site_listing_invalid' } };
    (d.requests ??= []).push(asked);
    return { status: 202, data: { code: 'site_listing_request_received' } };
  }
  if (path === '') {
    return {
      status: 200,
      data: {
        base: d.base, singular: d.singular, plural: d.plural, schema_type: d.schema_type, fields: d.fields, sources: d.sources, ...(d.sections && { sections: d.sections }),
        categories: categoryCounts(d, all),
        states: group(all, (l) => l.state).map((s) => ({
          slug: s.slug, name: s.name, count: s.items.length, complete: complete(s.items),
          cities: group(s.items, (l) => l.city).map((c) => ({ slug: c.slug, name: c.name, count: c.items.length, complete: complete(c.items) })),
        })),
        total: all.length, indexable_count: complete(all),
      },
    };
  }
  if (path === '/listings') {
    const [state, city, category, q] = ['state', 'city', 'category', 'q'].map((k) => query.get(k));
    if (!fits(state, 60) || !fits(city, 60) || !fits(category, 40) || (q ?? '').length > 80) return invalid;
    if (city && !state) return missing;
    const inPlace = all.filter((l) => (!state || l.state.slug === state) && (!city || l.city.slug === city));
    let items = category ? inPlace.filter((l) => l.categories.includes(category)) : inPlace;
    if (q) {
      // Words of three letters or more; a query with none of them finds nothing.
      const words = fold(q).split(/[^a-z0-9]+/).filter((w) => w.length >= 3);
      const names = new Map(d.categories.map((c) => [c.id, c.name]));
      items = items.filter((l) => {
        const tokens = fold([l.name, l.city.name, l.state.name, ...l.categories.map((c) => names.get(c) ?? '')].join(' ')).split(/[^a-z0-9]+/);
        return words.length > 0 && words.every((w) => tokens.some((t) => t.startsWith(w)));
      });
    }
    // As the Core does it: an unknown place or an unused category is a 404; a place and a
    // category that exist but do not meet are an empty page.
    if (state && inPlace.length === 0) return missing;
    if (category && !all.some((l) => l.categories.includes(category))) return missing;
    const page = Number(query.get('page') ?? '1');
    return {
      status: 200,
      data: {
        items: items.slice((page - 1) * PAGE, page * PAGE).map(card), page, page_size: PAGE, total: items.length, complete_total: complete(items),
        ...(d.compare && page === 1 && !q && d.compare(items)),
        state: state ? inPlace[0].state : null, city: city ? inPlace[0].city : null,
        category: d.categories.find((c) => c.id === category) ?? null, categories: state ? categoryCounts(d, inPlace).sort((a, b) => compare(a.id, b.id)) : [],
      },
    };
  }
  const one = /^\/listings\/([^/]+)$/.exec(path);
  if (one) {
    if (!fits(decodeURIComponent(one[1]), 100)) return invalid;
    const l = all.find((x) => x.slug === one[1]);
    if (!l) return missing;
    const { lat, lng, website, description, attributes, faq, facts, updated_at } = l;
    // One category at a time in the city, then the city, then the state.
    const inCity = (x: FakeListing) => x.state.slug === l.state.slug && x.city.slug === l.city.slug;
    const steps = [...l.categories.map((c) => (x: FakeListing) => inCity(x) && x.categories.includes(c)), inCity, (x: FakeListing) => x.state.slug === l.state.slug];
    const others = all.filter((x) => x.slug !== l.slug);
    const nearby = [...new Set(steps.flatMap((step) => others.filter(step)))].slice(0, 5).map(card);
    return { status: 200, data: { listing: { ...card(l), lat, lng, website, description, attributes, faq, facts, updated_at }, nearby } };
  }
  if (path === '/sitemap') {
    const page = Number(query.get('page') ?? '1');
    const items = all.filter((l) => l.quality === 'complete').sort((a, b) => compare(a.slug, b.slug));
    const lists: { category: string | null; state: string | null; city: string | null }[] = [];
    const add = (subset: FakeListing[], entry: (typeof lists)[number]) => { if (complete(subset) >= 5) lists.push(entry); };
    if (page === 1) {
      const states = group(all, (l) => l.state);
      const cities = states.flatMap((s) => group(s.items, (l) => l.city).map((c) => ({ state: s.slug, city: c.slug, items: c.items })));
      const categories = d.categories.map((k) => k.id).sort(compare);
      const most = (subset: FakeListing[]) => Math.max(0, ...cities.map((c) => complete(c.items.filter((l) => subset.includes(l)))));
      const wider = (subset: FakeListing[], entry: (typeof lists)[number]) => { if (complete(subset) > most(subset)) add(subset, entry); };
      for (const s of states) wider(s.items, { category: null, state: s.slug, city: null });
      for (const c of cities) if (!categories.some((k) => complete(c.items.filter((l) => l.categories.includes(k))) === complete(c.items))) add(c.items, { category: null, state: c.state, city: c.city });
      for (const k of categories) wider(all.filter((l) => l.categories.includes(k)), { category: k, state: null, city: null });
      for (const k of categories) for (const c of cities) add(c.items.filter((l) => l.categories.includes(k)), { category: k, state: c.state, city: c.city });
    }
    return {
      status: 200,
      data: {
        items: items.slice((page - 1) * 1000, page * 1000).map((l) => ({ slug: l.slug, state: l.state.slug, city: l.city.slug, updated_at: l.updated_at })),
        page, page_size: 1000, total: items.length, lists,
      },
    };
  }
  return missing;
}

/** Answers a module address of `/sites/{slug}/…`, or `null` when it is not one. */
export function answerModules(modules: FakeModules | undefined, url: URL, method: string, body: string): Answer | null {
  const rest = /\/sites\/[^/]+(\/.*)$/.exec(url.pathname)?.[1] ?? '';
  const page = /^\/blog\/pages\/([^/]+)$/.exec(rest);
  if (page) {
    const found = modules?.pages?.find((p) => p.key === page[1] && p.locale === url.searchParams.get('locale'));
    return found
      ? { status: 200, data: { ...found, updated_at: '2026-12-18T15:00:00+00:00' } }
      : { status: 404, data: { code: 'site_standard_page_not_found' } };
  }
  const hit = /^\/referrals\/([^/]+)\/hit$/.exec(rest);
  if (hit && method === 'POST') {
    if (modules) (modules.hits ??= []).push(hit[1]);
    const status = modules?.hitStatus?.() ?? 202;
    return status === 'hang' ? 'hang' : { status, data: { counted: status === 202 } };
  }
  if (rest === '/directory' || rest.startsWith('/directory/')) {
    const d = modules?.directory;
    if (!d) return { status: 404, data: { code: 'site_directory_not_found' } };
    const path = rest.slice('/directory'.length);
    (d.reads ??= []).push(`${path}${url.search}`);
    return directoryAnswer(d, path, url.searchParams, method, body);
  }
  return null;
}
