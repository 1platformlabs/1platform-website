# Changelog

## Unreleased

- Privacy Policy and Terms (en/es) name the registered company that operates One Platform, AdClicker S.A., next to its trade name 1Platform Labs, in the opening and under contact.
- Privacy Policy (en/es): says at the top who operates One Platform and who "we" is, and explains the TikTok connection: what is read and why, and how to revoke it.
- Social media page (en/es): a short section on the daily review of the connected profiles (epic `revision-de-redes-y-enlaces`, RRE-07). Merge only once the review is ON in production, and load the new keys in the API content first: the page reads every string by key, and in `api` mode a missing one breaks it.
  - Keys, `en` and `es`, document `/solutions/social-media/` of each tenant that publishes that route: `solutions-social-media.review.eyebrow`, `.review.title`, `.review.desc`, `.review.states.title`, `.review.states.desc`, `.review.fix.title`, `.review.fix.desc`, `.review.task.title`, `.review.task.desc`.
  - Export the values with `node scripts/export-site-content.mjs --out <file>` (this repo). Merge only those 9 keys per language into a fresh snapshot of that document, keeping `published`, and load it with `python scripts/seed_site_pages.py` in `1platform-api` (`--dry` first, then `--verify`, always with explicit `--uri` and `--db`) as in `docs/infrastructure-branding-activation.md`. Never seed the full export: the seed replaces every block of each document it receives. Load before deploying: the current site ignores the extra keys.
- Privacy and Terms (en/es) explain the YouTube connection: what is read and why, Google's policies and Limited Use, how long it is kept and how to revoke (epic `youtube-videos-y-shorts`, YVS-05).
- The production deploy now tries the new image in a temporary container on the server before stopping the live one: if it does not start or serve there, the deploy fails and the site stays up (#182).
- Editorial blogs: the article filters have their own accessible name, apart from the main navigation, on the home page and the archive (#231).
- The production image runs Node 22.24.0 (security release of 2026-12-07), taken from the Alpine 3.22 index because the base image's own branch no longer receives it (#182).
- Dependencies with advisories are up to date (Astro 7.5.5, Node adapter 11.2.3); `npm audit` reports none (#182).
- Directory forms: the answer after sending is always brought into view; a fast reply could leave it off screen.
- `js-yaml`, used by the blog export script, is now declared: the previous Astro brought it along and the new one does not (#182).

- Website and content page: a site can move to another domain later, and the old address can redirect. No new copy keys. Merge only once the capability is ON in production, then load the two changed strings in the API (epic `dominio-nuevo-para-sitio-existente`, DSE-06).

- Directory listings show WhatsApp numbers as people write them, lists such as services or insurers with bullets, and each fact with its source. Each site can also switch on, separately, «Open now» with a filter in its lists, quick answers made only of facts the page already cites, and the straight-line distance to nearby options. All three are off until the owner asks for them, and need the Core that serves `sections`.

- A site can be a catalogue of apps: a portal, a page per app and its support, privacy, terms and account deletion pages. Pages with unsettled legal facts stay marked and out of search.

- A new Blanco directory invites its first listing on the home page until there is something to search. A clinic can keep its generic business schema and still use the clinic artwork. Directory forms take keyboard users to the result with or without JavaScript. Listing requests catch an invalid website or email before submission.

- The Blanco directory home puts search and links to up to three cities next to the opening photograph. Compact category links show listing counts, with state and city links beside the map. These use the same directory data and work without JavaScript.

- Content sites using `answers` now have brief CSS motion on images, maps, controls, the mobile menu and FAQ answers. Reduced motion keeps them static. The menu fits short screens, the main touch targets are at least 48 px high and the mobile toggle stays hidden on desktop. Reading path descriptions are clickable and the listing report keeps a single named region.

- Content sites with a directory: «Add your clinic» (`/<directory>/agregar/`, EN `/add/`), a form for a business that is missing, linked from the directory's home and lists. The request reaches the owner's panel; nothing is published by sending it. Works without JavaScript. Needs the Core that serves `POST /sites/{slug}/directory/requests`.

- Content sites: a second page structure, `answers`, for blogs that want to be found for long, specific searches. White, one document per page, with no script or font of its own: home as an index of every category, categories with their own canonical and listed in the sitemap, and articles with their index, frequent questions, `Article` data and more of the same topic. With a directory, its home opens with a photograph, a map of the country and illustrated categories, and every listing shows its photo (or a drawing that says it is one), hours, contact buttons and a map the browser asks for only when the reader opens it. Articles link the directory's cities and listings link related articles; lists and the home describe themselves (`CollectionPage`, `Organization`), shared links carry a picture and long listing titles are shortened. It has a page of frequent questions (`faq`) by topic with its own search, a page per author with a profile, and on phones the sections open under a button. The header and footer show the uploaded logo, or a mark beside the name. Drawn only when the site's layout asks for it; every other site keeps its pages.
- Payment link page for brand sites (`/payment-link/`, ES `/link-de-pago/`): how it works, the fee computed from the rate the site already publishes, uses and questions, linked from the footer. Opt-in: it answers 404 until the tenant lists the route and has its copy loaded.
- Forms sent without JavaScript (newsletter, listing report) are no longer refused with a 403 when the browser sends no `Sec-Fetch-Site` (older browsers, plain http). The cross-site barrier moved from Astro's `checkOrigin` to the middleware: same requests and verdicts, with `Origin` compared against the `Host` the reader asked for. `X-Forwarded-Host` is no longer read (#225).
- The shared catalogues (shell, blog and changelog, 404) write `{brand}` and show each tenant's own `brand_name`; 1platform.pro reads as before (#190).
- Shared buttons are at least 48 px tall up to 768 px wide (#198).
- Content sites solution page (EN `/solutions/content-sites/`, ES `/es/soluciones/sitios-de-contenido/`), its card in Solutions and its menu entries: a blog or a directory with nothing to install, its theme, three ways to earn, the agent that writes and the directory with its sources and import. Merge only once the capability is ON in production AND its copy is loaded in the API (a missing key is a 503); the route stays hidden until it is published in the tenant's pages (epic `sitios-de-contenido-monetizables`, SCM-10).

- Content sites (`editorial-blog`) can earn from what they publish (epic `sitios-de-contenido-monetizables`), every module off until its owner switches it on in the panel:
  - **Ads.** The owner's account goes in `/ads.txt` and in every page's account mark; the ad code loads only in articles and in a home with articles, never in errors, searches, legal pages or pages that are not indexed.
  - **Referral links.** `/ir/<name>/` answers a 302 to the current destination and counts it without making the reader wait. Articles mark those links `sponsored nofollow` and say they contain them.
  - **Privacy, about and contact** of the site itself, at the address of its language and in its footer. The platform's legal pages are never served in their place.
  - **Themes.** The owner chooses the shape of the cards and which sections the home draws, in which order. An unusable order is today's home.
  - **Directory.** Its home, lists by state, city, category and category in a city, a search that ignores accents, and one page per listing: call, message, directions and website first; then hours, details, questions, sources with their dates and nearby options. What nobody confirmed says «No confirmado». Only complete listings, and lists with five of them, are indexed, announced in `sitemap-d-<n>.xml` (1,000 addresses each) and carry ads. A listing that changes city keeps its slug and redirects. Anyone can report a wrong detail or claim the business.
  - **Store.** Products of the owner's store, name and link, on the home and in the articles.
  - A site without modules serves the same document as before, frozen in `tests/fixtures/editorial-baseline/`. `src/data/reserved_site_paths.json` (generated by `scripts/reserved-paths.mjs`) lists the names a directory may not take; the API keeps a copy.

- Publish `/email-mark-120x120.png`: the One Platform symbol at 120×120 for the platform's emails (epic `core-rebranding-one-platform`, CRO-03). `/logo-oauth-120x120.png` stays: OAuth consent screens and emails already sent point at it. Merge and confirm it serves 200 `image/png` in production BEFORE the API change that points the emails at it.

- Knowledge base solution page (EN `/solutions/knowledge-base/`, ES `/es/soluciones/base-de-conocimiento/`), its card in Solutions and its header/footer entries: documents, FAQs and site pages your agents search before answering, with the source cited and public/internal sources. The privacy policy declares the knowledge base's search processor and its retention; the design guard and the Spanish HTML scan now reject that processor's name anywhere else. The route is hidden until it is published in the tenant's pages (epic `rag-en-agentes`, RAG-09).

- The Social media capability now names what can be published: posts, Reels and Stories (ES «Publicaciones, Reels e Historias»). Merge only after the Reels/Stories capability is on in production and its real-account test passed (epic `redes-sociales-reels-y-stories`, F5).

- Keep the platform-address and custom-domain cards in two full-width columns on desktop, with aligned headings and a single column on mobile; long example addresses no longer split across lines at 1280 px.

- Online Store solution page (es/en): new section «Start without your own domain» — a store opens on a platform address (`yourstore.1platform.pro`) and the domain is connected later, after which the platform address redirects to it keeping paths. The first step, the comparison row and the comment that denied a courtesy subdomain are rewritten in both catalogues (`solutions-online-store`, `photographic-interiors`) and in the activation overlay reference; frozen baseline of the two online-store routes re-frozen. Publish only once the capability is ON in PROD.

- Contacto: «Sign in at app.1platform.pro and use…» / «Inicia sesión en app.1platform.pro y…» con espacios alrededor del enlace (#188).
- «Saltar al contenido» lleva el foco a `#main-content` también con movimiento normal (el desplazamiento suave cancelaba la navegación del navegador), y los anclajes internos siguen funcionando tras una navegación del lado del cliente (#197).
- Las páginas en español del blog muestran las fechas en español en PROD: la imagen de runtime (nginx:alpine + `nodejs`) traía sólo los datos ICU en inglés; ahora instala `icu-data-full` y el build falla si `Intl` no formatea español (#179).

- Rename the brand to One Platform across the site sources: every compiled catalogue, the Solutions JSON-LD and the legal title (now `tenant.brand_name`). Terms, Privacy and Cookies name the service One Platform; the operating entity stays 1Platform Labs. A new `check-tells` rule keeps `1Platform` (outside `1Platform Labs` and comments) out of catalogues, page content, layouts and components. `scripts/rename-brand-content.mjs` prepares the same rename offline for the stored `oneplatform` content (report with `remaining: 0`); applying it to production is a separate step (see `docs/infrastructure-branding-activation.md`).

- Apply the approved One Platform refresh: configurable symbol/name chrome, API + MCP integration section, compact capabilities and alternating section backgrounds. Add a local WhatsApp-style lead-to-appointment demo with typing, internal scrolling, pause and reduced-motion support in ES/EN. The offline tenant-content preparer includes the brand patch; publication remains a separate step.

- A site the platform stops publishing (a blog its owner deleted, a site suspended) stops being served at the next refresh instead of up to 24 h later: a 404 on the background refresh now evicts the cached tenant (an unreachable API still keeps the stale copy).
- The editorial home title no longer repeats the site name when the home title is the name itself («Péptidos GT», not «Péptidos GT · Péptidos GT»).
- Integrate the approved infrastructure landing: 17 capabilities, current WhatsApp copy, consistent cards without individual documentation links or Cloud availability labels. Optional capabilities respect published tenant content in both locales.

All notable changes to the 1Platform Website will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

### Changed
- Tap to Phone y Suscripciones se presentan como disponibles en la portada de infraestructura ES/EN (tarjetas de cobros y catálogo de capacidades). El contenido publicado se actualiza por separado en SitePages con `scripts/update-landing-capabilities.py --patch payment-availability-content.json`.
- Nube / Cloud se presenta como disponible en el catálogo ES/EN y enlaza a su guía de servidores y bases de datos desde el destino de documentación del tenant. El contenido publicado se actualiza por separado en SitePages.

### Added
- Floating WhatsApp access on infrastructure and photographic landings, using each tenant’s configured contact and existing sales message, with keyboard focus and responsive safe-area spacing.

### Fixed
- Preserve the white WhatsApp glyph when a photographic tenant inherits its link colour from the page theme.
- La portada fotográfica sigue respondiendo 200 cuando se activa o retira el
  acceso del tenant: omite juntos los enlaces incompletos o inválidos y conserva
  la validación estricta de las páginas de acceso (Refs #161).
- Un inquilino puede servir más de un archivo de verificación de Search Console: además de
  `google_site_verification`, la ruta `/<token>.html` sirve los tokens de `google_site_verifications` (los agrega
  la conexión del dueño cuando el lugar principal ya tiene una prueba de otra cuenta, como en `1platform.pro`).
  Cada token se revalida y se sirve sólo bajo el host de su inquilino; un manifiesto sin el campo sigue igual.

### Added
- Acceso en cabecera, menú móvil y pie del perfil de infraestructura, con páginas de acceso y solicitud en su identidad visual. Activación por tenant, contenido EN/ES y destinos existentes; paquete de activación de 1Platform documentado sin modificar datos publicados. La cabecera y el pie omiten la entrada si el contenido de acceso todavía no llegó (o ya se retiró) en vez de responder 503; script de activación y reversión en dos fases con banco local.
- Logo de 1Platform en una URL estable para la plantilla de Domain Connect: `/brand/domain-connect-logo.svg` (SVG vectorial, sin referencias externas). Sólo lo sirve el inquilino de la plataforma; cualquier otro dominio recibe 404.
- Vertical Nube / Cloud en la portada de infraestructura, en preparación, sin alta ni documentación. Selección ilustrativa con estado visible en el mapa; activación por los tres textos del tenant en cada idioma.
- Contenedor de Tag Manager por inquilino: si el manifiesto trae `tag_manager_id`, el cargador va al principio del
  `<head>` y el `noscript` justo después de `<body>` en los tres documentos (layout común, portada fotográfica y
  acceso). El id se revalida antes de interpolarlo; sin id válido el HTML no cambia, así que ningún otro inquilino
  carga el contenedor de otro.
- Enlaces de documentación contextual para las diez capacidades de la portada de infraestructura, con destinos e idioma del tenant y controles separados del selector del diagrama.
- Logo subido del tenant en cabeceras, pies y acceso; favicon independiente como símbolo compacto, con fallback actual y rutas del mismo origen aisladas por tenant y hash. Kit de carga y preview local para 1Platform, Medipago y Vende Fácil.
- Tienda en línea y Correo profesional opcionales por contenido del tenant; cuadrícula uniforme de seis tarjetas, CTA comerciales configurados y parche offline de SitePages con diff y reversión.
- Bloque de reseñas en la landing de cada inquilino (landing-reviews-tenant, LRT-08): Medipago y Vende Fácil (antes
  del cierre) y 1Platform (antes del contacto) muestran las reseñas publicadas y autorizadas que su dueño gestiona
  desde el panel, con promedio y distribución sobre todas las públicas, filtro por estrellas, «Ver más» y estados
  vacíos. Lo lee de `GET /sites/{slug}/reviews` con la misma caché de 60 s que el contenido; sección apagada, API sin
  la ruta o API caída ⇒ no hay bloque y el resto de la página no cambia (nunca un 503). Sin JavaScript se leen todas.
- El bloque de reseñas toma su título y su descripción del idioma de la página (lote-backlog-2026-10-12,
  1platform-api#846): si el API publica `titles`/`subtitles` por idioma, `/es/` usa el texto en español y `/` el
  inglés; un idioma sin texto propio usa el encabezado incorporado en ese idioma y nunca el de otro. Con un API que
  todavía no publica el mapa, se comporta como antes; un mapa malformado se ignora sin tumbar la sección.
- Los tres pies del sitio (infraestructura, portada fotográfica y el clásico) muestran los íconos de las redes
  sociales que el inquilino cargó, en el orden Facebook · TikTok · Instagram · LinkedIn · X, y las mismas URLs viajan
  como `sameAs` en los datos estructurados de la organización. Sin redes, el marcado no cambia.

### Changed
- La composición fotográfica admite, sólo por contenido del tenant, las
  verticales Delivery y de anuncios con su consulta propia, cinco accesos
  directos, el recorrido comercial, íconos configurables, una calculadora con el
  porcentaje que escribe el visitante (vacío al inicio, sin tarifa del tenant) y
  la escala tipográfica compacta del prototipo. Medipago sirve el mismo HTML.
- El canal publicitario que un tenant vende como servicio propio se nombra desde
  `src/lib/advertising-channels.ts`, habilitado por configuración de staff; la
  regla 10 lo exime sólo en ese archivo y para esos nombres.

### Fixed
- El escaneo de afirmaciones publicadas valida el padrón completo de la API, mantiene los errores visibles y continúa con los demás sitios y rutas. Controles con un tenant exclusivo de la API prueban que precios inventados y conteos se detectan, y que un padrón vacío o incompleto nunca pasa (#101).
- Los sitios sin logo subido conservan su HTML y CSS anteriores; el preparador del kit de marca rechaza rutas externas, roles cruzados y enlaces simbólicos antes de escribir.
- Los íconos sociales del pie fotográfico se alinean con el copyright en escritorio y conservan áreas táctiles de 48 px en móvil, sin cambiar los destinos del tenant.
- La reversión del parche de servicios valida los valores anteriores incluso en las claves que la aplicación reemplaza; un plan alterado se rechaza antes de escribir.
- El menú móvil abierto se desplaza cuando no cabe en una pantalla horizontal;
  sus últimos destinos ya no quedan fuera de alcance.
- 1Platform presenta la infraestructura aprobada para crear productos, conectar
  sistemas e incorporar IA, con API como recorrido principal y capacidades en
  preparación identificadas. Manrope, tokens de marca y navegación compartida
  se activan desde contenido del tenant; Medipago y perfiles anteriores conservan
  su identidad y destinos.
- Blog, artículos y Tienda online ES/EN adoptan los interiores aprobados. El
  archivo conserva sus Markdown, slugs, fechas y traducciones, con categorías
  laterales, resúmenes breves y filtros que sobreviven a recarga e historial.
- Las entradas antiguas de desarrolladores redirigen a Primeros pasos; canonical,
  hreflang, rutas técnicas y sitemap conservan su contrato público.
- El Panel ilustrativo de Medipago distingue cobros brutos, comisiones y saldo
  retirable, con importes de ejemplo y copy formal del prototipo vigente.
- Las dos landings reproducen automáticamente tarjetas y recorrido al entrar
  en pantalla, sin controles de repetición. El correo con dominio propio
  también se presenta en 1Platform EN/ES desde su contenido de tenant.
- Medipago presenta el correo con dominio personal como beneficio adicional,
  con `consulta@minombre.com` sólo como ejemplo y consulta al contacto configurado.
- Las homes de 1Platform EN/ES y Medipago comparten el rediseño fotográfico
  aprobado. 1Platform conserva su marca, foto comercial existente, destinos,
  precios USD por cuenta y páginas secundarias; Medipago conserva GTQ y 4.9%.
  Contenido y elección de plantilla permanecen en configuración del tenant.

### Added
- Recorrido de acceso por tenant: «Acceder» abre una página de marca con inicio
  de sesión y solicitud de alta por WhatsApp. Sólo aparece al publicar ambas
  páginas; destinos, mensajes y presentación proceden del tenant.
- Configuración de destinos por entorno mediante `SITE_DESTINATION_ORIGINS`,
  validada por origen y protocolo sin mezclar enlaces entre marcas.
- Lanzador local `preview:landings` para revisar Medipago y 1Platform por hosts
  separados en el mismo build, con contenido de fixture por tenant e idioma.
  No sustituye la verificación con API y DB reales.
- Composición multitenant `photographic-service` y fuente Manrope para migrar la
  landing aprobada de Medipago: fotografía animada, panel ilustrativo y calculadora
  en centavos enteros. Marca, contenido, comisión y contacto proceden del tenant;
  las composiciones existentes conservan su comportamiento.

### Fixed
- **Las reglas 3 y 4 del guardián miran también lo que sirve producción**
  (issue #101). Hasta ahora sólo escaneaban los inquilinos escritos en el repo;
  un precio sembrado en el contenido que sirve el API no lo veía nadie. El
  workflow `served-claims.yml` (diario, como último job de `prod.yml` tras un
  deploy exitoso y a mano; nunca en un PR) enumera los sitios publicados e
  indexables con `GET /api/v1/sites/published-hosts`, lee sus páginas del API y
  escanea cada una en su dirección real. Una lista con menos de 2 hosts, o sin
  `1platform.pro`, es rojo.
- Los íconos y la tarjeta social derivados de la marca de un tenant (`/brand/*`)
  llevan en la URL una versión calculada del dibujo: un cambio de marca (fuente,
  acento, monograma o nombre) se ve de inmediato en vez de quedar hasta 24 h en
  la caché del borde (#129).
- El correo de ejemplo de las landings (`consulta@minombre.com`) queda como texto:
  el borde lo convertía en un enlace ofuscado «[email protected]» visible sin
  JavaScript y para buscadores. Se marca con `email_off`; las referencias de las
  homes EN/ES sólo suman ese marcador.
- Las referencias HTML y visuales de las homes EN/ES reflejan el rediseño
  fotográfico aprobado (issue #124). Se conservan las otras 98 rutas, las cuatro
  referencias de clínica, el umbral visual del 1 % y todos los guards.
- El hero de la landing fotográfica omite la frase «Para médicos especialistas»
  y el control de pausa, según la revisión solicitada. Conserva movimiento
  reducido y pausa automática al quedar fuera de pantalla.
- **axe también mira un inquilino de la vertical de clínicas** (issue #122).
  `tests/a11y-home.spec.ts` sólo escaneaba el inquilino de referencia; ahora
  corre el mismo conjunto WCAG A/AA contra `clinicas.1platform.dev` (plantilla
  `platform-commerce` con acento propio, como Medipago) a 1440 y 390 px y con
  una fila del FAQ abierta, con pisos que exigen que el documento escaneado sea
  el de la clínica. Un acento de bajo contraste en ese inquilino pone la suite
  en rojo; antes pasaba en verde.
- **La portada conectada ya es reutilizable por un tenant de una sola página.**
  Conserva la composición de `1platform.pro`, pero usa el soporte del tenant
  como CTA cuando no hay app, mantiene visibles los pasos y audiencias como
  contenido no interactivo cuando sus rutas no están publicadas, y no anuncia
  en JSON-LD una página de precios inexistente. El tenant principal conserva
  sus enlaces, CTA y schema actuales.
- **The connected-commerce landing now finishes cleanly at every viewport.**
  The hero's remaining decorative badge marker is gone, the four sale-step
  cards share one width and height instead of exposing uneven background rails,
  and the mobile flow stacks into a readable single column while the opening
  commerce scene keeps all four capabilities visible.
- **A tenant's home-screen icon is now its own** (issue #107). `apple-touch-icon`
  was a literal in `BaseLayout` — `/logo-oauth-120x120.png`, 1Platform's compiled
  drawing — so every tenant advertised the platform's mark as the icon a device
  SAVES to its home screen and keeps after the tab is closed. It is now resolved
  from the manifest like the other two brand assets: `brand_assets.apple_touch_icon`
  is an optional third field (an API that does not project it means "derive", not
  "tenant offline", exactly as for `icon` and `social_image`), and a tenant without
  one gets `/brand/apple-touch-icon.png`, a same-origin 180x180 PNG derived from its
  own mark and accent. It is deliberately not `icon` reused: `icon` may be an SVG —
  tenant #1's is — and Safari does not accept SVG for a touch icon. Nor is it
  `iconSvg` upscaled: the derived square is full-bleed, because iOS applies its own
  mask and rounded corners underneath it render as transparent, and its type ramp is
  keyed to the mark's GRAPHEME count so a three-glyph or emoji mark stays inside the
  square. The raster shares the bounded, retry-after-failure LRU the social card
  already used (`BrandRasterCache`), and an unrasterisable icon omits the element
  rather than advertising a broken link — with no `apple-touch-icon` a device looks
  for `/apple-touch-icon.png` at the root, which this server does not publish, so the
  fallback ends in nothing instead of in the platform's drawing. Tenant #1 keeps its
  compiled PNG by DECLARING it, not by a branch on slug, so its bytes are unchanged:
  the byte-for-byte gate still reports 51 identical / 2 differing / 47 known
  redirects, and the control negative — dropping that declaration — moves it to 1 / 52.
  Verified inside the production Linux image: `fc-match` resolves DejaVu Sans and both
  tenants' icons rasterise as real 180x180 PNGs with the symbol actually drawn (8.00%
  and 6.70% ink), so a missing font would show as a blank square instead of passing.
- **A tenant's own brand and colour now reach its site.** Three E2E findings
  from the `website-multitenant` epic: a two-word brand starting with a letter
  (e.g. a clinic's) had its first letter boxed and cut off from the rest of the
  name — the logotype only boxes a leading numeral now, which is what "1" in
  "1Platform" actually is. Ten chrome elements (the logotype, the footer, the
  interconnect motif, the process spine, the home's commerce scene, and the
  changelog) read the platform's raw palette instead of the tenant's declared
  accent; they now read the semantic token, and a tenant's declared heading
  font (`display_font`) is rendered too, from a closed set of families. Along
  the way, the tenant's theme block was losing the CSS cascade to the
  platform's own stylesheet regardless of source order — fixed at the root
  (`:root:root`), which is what makes the ten elements above actually work
  rather than merely reference the right variable name.
- **The three website-multitenant verification gates that measured nothing now measure something** (issues #95, #99, #101). `scripts/compare-served.mjs` sent no `Host` header — `fetch()` cannot set one — so in `api` mode it could only ever hit the tenant that happens to own `--base`'s own address: every one of the 100 baseline routes came back 404. It now drives requests over `node:http` with an explicit, overridable `Host` (`--host <hostname>`), proven against a stub API seeded from `scripts/export-site-content.mjs`: `api` mode now reproduces the exact same 51 identical / 2 differing / 47 known-redirect result `repo` mode gives. The same script also REFUSES to run without `--bodies` (exit 2) instead of silently falling back to a raw-hash comparison that reports ~52 of 53 routes as regressed on a clean tree — that footgun is now structurally unreachable. `npm run check:baseline` (`scripts/check-no-regression.sh`, new) builds both trees, serves the current one, and runs the comparison with the correct arguments; it is wired into `.github/workflows/ci.yml` as a visible, non-blocking job (`continue-on-error`) until the pre-existing, already-attributed gap it measures (2 diffs from the image endpoint, 47 redirects from routes F4b/F6/F7 renamed after F0 froze the baseline — see `epics/website-multitenant/PROGRESO-website-multitenant.md` §3) is reconciled; measured discriminating in this same PR: sabotaging `BaseLayout.astro` moves "differing" from 2 to 52. Finally, `check-tells.sh` rules 3 (fabricated prices/vanity metrics) and 4 (numbered "replaces N tools" claims) scanned the source tree for content F3 moved into `1platform-api`, going green over an empty question the same way rule 10 (providers) did before `no-leak-across-tenants.spec.ts`. `tests/no-fabricated-claims-served.spec.ts` (new) is that same replacement for rules 3 and 4, reading their patterns out of `check-tells.sh` so the two can never drift and reusing the padrón-derived surface (extracted to `tests/helpers/site-surface.ts`) — both control negatives measured catching a seeded price on `/pricing/` and a seeded claim on `/`, editorial blog/changelog prose excluded exactly as rule 4's own tree scan already excludes it.

### Changed
- **The home now explains the complete commerce cycle on first view.** Its
  original CSS scene keeps Online Store, online payment, electronic invoicing
  and delivery visible at once, then hands emphasis from one state to the next
  as a single order advances. The former dot-led capability row is gone: there
  are no radio inputs, fake selectors or carousel controls in the opening.
- **Public route heroes** now share the same white editorial canvas, proportion
  system and motion-safe interaction states. Existing SEO metadata, hreflang,
  JSON-LD and public URLs remain unchanged.
- **Visual contracts** now cover the current system at 1440 px and 390 px for
  both locales, alongside keyboard navigation, CTA, contrast, reduced-motion
  and JavaScript-budget checks.

### Added
- Original 1Platform editorial device and desk-object artwork under
  `src/assets/editorial/`, rendered through Astro's image pipeline.

## [Unreleased]

### Added
- **Las cinco verticales que ya estaban en producción y el sitio no nombraba.** Un comercio que despacha pedidos, cobra por enlace, cobra con tarjeta presente o le vende planes recurrentes a sus clientes ya podía hacerlo con lo desplegado, y no había forma de enterarse antes de registrarse. Ahora: `/solutions/deliveries/` y `/solutions/ads/` con sus gemelas españolas, tres bloques nuevos en `/payments-invoicing/`, cinco ítems en el catálogo (23 a 28) y tres en `/features/`. Cada afirmación traza a un endpoint vivo, y las que era fácil exagerar se escribieron contra su descripción en producción: el 503 del modo mensajería es por credencial **del inquilino** y no por falta de socio; la tarifa de un envío es una referencia informativa que la plataforma ni debita ni cobra; el remanente de una campaña vuelve **cuando el gasto reportado concilia**, que no es el instante de cerrarla; y la terminal es una solicitud que exige identificación tributaria y facturación electrónica ya activas, y que puede rechazarse.
- **El guard de proveedores aprende la familia publicitaria.** El patrón se midió antes de escribirlo, con la forma exacta de la regla: `\bmeta\b` da **24 hallazgos** sobre un árbol intacto (los `<meta>` de `BaseLayout`, la prop `meta?` de `Card`, `import.meta.glob` y el sustantivo español), pone 34 de 34 páginas `/es/` en rojo y tumba 7 de los 30 self-tests. La forma acotada da **0**. Las mensajerías no entran: la capa de reparto no mapea ninguna marca, y una lista inventada sólo se puede probar contra un tell igual de inventado.
- **`tests/provider-lists-agree.spec.ts`** — la lista de proveedores vive duplicada (una escanea el fuente, la otra el HTML construido) y el self-test es **estructuralmente incapaz** de cubrir la segunda: su `fresh_tree()` copia `src`, `scripts` y `public/fonts`, no `tests/`. Hasta ahora "las dos listas son idénticas" lo sostenía la memoria de quien editara una.
- **`tests/og-images-exist.spec.ts`** — ninguna compuerta miraba los activos de `public/`. Una página que anuncia una imagen social que el build nunca copió sirve un 404 a cada red social, en silencio y para siempre.
- **Las páginas legales declaran los tres flujos de datos que esta épica publica**: al mensajero van nombre, teléfono, dirección y coordenadas **del comprador**; a la red publicitaria, permisos de gestión sobre la página del comercio; al adquirente, documentación legal e identificación tributaria. Publicar el escaparate sin la divulgación invertía la regla que la épica dice honrar.

### Changed
- **El menú de Soluciones pasa de cinco a siete**, en el header y en el footer. Las dos nuevas van antes de Whitelabel: las cinco primeras son capacidades de comercio y las dos últimas de plataforma.
- **El ítem «Suscripciones y facturación» del catálogo describía otro producto.** Decía «controla el saldo, gestiona el uso y **factura a tus clientes**» mientras su propio destino era `/pricing/`, que es el saldo del usuario **con 1Platform**. Se corrigen sus **tres** cadenas —arreglar sólo la descripción lo dejaba auto-contradictorio— y pasa a «Saldo y consumo». La clave, el icono, el destino y la posición se conservan. La capacidad que el título prometía existe de verdad y ahora tiene su propio ítem, apuntando a donde se hace.
- **La política de cookies deja de contradecir al menú.** Decía sin calificar que no mostramos anuncios: cierto de las cookies de este sitio, y falso como afirmación sobre lo que la plataforma vende. Queda acotada a su alcance real, en los dos idiomas.
- **The host's `activate.sh` is now kept in sync by CI.** The publish job uploaded `app.zip`, its checksum and `latest.json` — and nothing else. The activator, the one thing that decides what a browser is actually served, lived only on the host and was installed by hand, so a fix to it could merge, pass every check and never run: measured on 2026-08-04, the asset grace window was inert on all three docroots the moment it merged. `deploy/cpanel/publish-activator.sh` now ships it over the same FTPS channel, before the bundle, so the release that needs the new activator is activated by it.

  The design is built around one hazard: FTP `put` does not carry the executable bit, and a mode-644 activator would stop deploys on any docroot whose cron invokes it directly — silently, on every host at once. So it stages beside the live script, chmods the staged copy, requires the **server's own listing** to say it is owner-executable, reads it back and compares sha256 — and only then does the atomic rename. Every failure path leaves the running activator exactly where it was; the worst case is "this host keeps its previous copy", never "this host cannot deploy". Verified against a real vsftpd: with `chmod_enable=NO` the publish is refused and the live activator is untouched and still runnable, and the mutation that moves the rename before the chmod turns that host's activator non-executable — which is the whole reason for the ordering.

  Guards: `publish-activator.sh --self-test` (7 cases, wired into the publish job, 4 mutations proven red — including "always say yes" and "accept any x, not just the owner's") and `deploy/cpanel/publish-activator.test.sh` (14 cases against a real FTP daemon, run by hand via `npm run test:deploy:activator`; deliberately not a CI gate — two vsftpd containers proved flaky on Docker Desktop, and a deploy gate that fails at random is worse than none).

### Fixed
- **A release made the previous one's hashed assets unreachable, breaking pages already open in a browser.** `deploy/cpanel/activate.sh` swaps the docroot symlink atomically, so the moment a release activates, everything under `_astro/` from the release before it stops being served — while any tab that already loaded a page still references those exact filenames. The symptom was measured on the dashboard, whose copy of this script is identical by design (see the script's header); the same code path produces it here. A release now carries the previous release's content-hashed files forward as **hardlinks** — same inode, so the grace window costs no extra bytes and no extra inodes against the shared cPanel quota — bounded to exactly one generation by reading the previous release's own `MANIFEST.sha256`, which CI writes before any grafting and which is therefore what keeps the tree from growing by a release forever. The graft runs *after* manifest verification, so that check keeps judging the tree CI produced, and *before* the swap, so the docroot never publishes a half-grafted release.

- **`deploy/cpanel/activate-graft.test.sh`** — the twin repo's end-to-end test, adjusted for what `assemble.sh` requires here and for Astro's `_astro/` layout. It runs the real `activate.sh` over real bundles and carries two negative controls: a bundle missing a file its own manifest declares must still be **rejected** even when the previous release happens to have a file of that exact name (proving the graft cannot launder a corrupt bundle), and a missing previous manifest must **refuse** to graft rather than guess at an unbounded one. It exists so the shared logic is guarded on both sides — a fix that lands in one twin and rots in the other is exactly the failure that script's header warns about.

### Fixed
- **`www.1platform.pro` was a full duplicate of the site, served with no canonicalisation.** Measured 2026-07-29: both hostnames answered `200` with **identical bodies** (63,119 bytes, same `<title>`) off the same cPanel docroot, while every canonical URL, the sitemap and the `hreflang` set name the apex. The serving contract (`deploy/cpanel/htaccess/landing.htaccess`) now issues a `301` from any `www.` host to the same path on the apex, preserving path and query. **No URL is removed or moved** — existing `www` links keep working and now resolve to the canonical address in one hop.
- **The build guard that was supposed to prevent a redirect loop blocked the fix instead.** `deploy/cpanel/assemble.sh` grepped for `https://` anywhere in a `RewriteRule` or `Redirect` and failed the build with "appears to force HTTPS". That regex cannot tell a **scheme** force (a genuine infinite loop under the zone's Cloudflare `flexible` mode, because the redirected request reaches this origin indistinguishable from the first) from a **host** canonicalisation (not a loop — the second request carries a different `Host` and stops matching). The guard now enforces that distinction directly: an `https://` target may take its host only from a `%1`…`%9` backreference, that backreference must be captured from `%{HTTP_HOST}`, and no `RewriteCond` may branch on the client scheme — which is where the previous check's real coverage lived. Verified against nine cases: the shipped contract and a commented-out counter-example pass; five loop forms, a backreference not taken from the host, and `%0` all still fail the build.

### Added
- **The site is bilingual.** Every page now exists in Spanish under `/es/`, at the same slug — 36 English pages and 36 Spanish ones, including the blog (8 posts), the changelog (7 entries) and the three legal policies. **No English URL moved**, which was the hardest constraint: the existing URLs are indexed and the site has no mechanism to redirect them.
- **Language selection on first visit.** An inline script in the `<head>` sends Spanish and non-English browsers to `/es/`; English browsers stay. `/es/` is *never* redirected — a shared link outranks a browser setting, and Googlebot renders JavaScript as `en-US`, so redirecting the Spanish tree would risk deindexing it. The `1p_lang` cookie always wins over the guess.
- **A language control** in the header and mobile menu. Two real links rather than a JS disclosure, so it still works with JavaScript disabled; its destinations come from the page's own `hreflang`, so it cannot offer a translation that does not exist.
- **Bilingual SEO**: reciprocal `hreflang` with `x-default`, per-locale `canonical`, `og:locale`, `<html lang>`, localised JSON-LD (`url`, `@id`, `item`, FAQ text), a sitemap carrying alternates, and a separate RSS feed per language for both the blog and the changelog.
- **An i18n layer** (`src/i18n/`): one source of layout in `src/page-content/`, copy in per-page message modules, and three-line route shells per language. A missing Spanish key fails the build rather than falling back to English — enforced by the type of `defineMessages` *and* by an assertion that runs on every build, because `astro build` does not typecheck.
- **`scripts/check-tells-self-test.sh`** — 24 cases that seed each design-system tell and assert the guard reports *that category*. Writing it found three holes in the guard itself (see Fixed).
- **A Playwright suite** (`npm test`) — 36 tests run against the real `dist/`, the same bytes the deploy ships.

### Changed
- `readingTime` in the blog frontmatter is a number, not the rendered phrase `"8 min read"`; the unit is composed once per language.
- Content collections carry their locale in the directory (`src/content/blog/{en,es}/`), paired by a required `translationKey`.
- `CATEGORY_LABELS` existed in five copies; it is now one definition per language in the catalogue.

### Fixed
- **The active-nav underline was dead on every Spanish page.** `Header.astro` and `LegalLayout.astro` compared the current path against English root hrefs, so nothing was ever marked active under `/es/`.
- **Three holes in `check-tells.sh` that predate this change.** `perl -ne` without `-CSD` read bytes, so the emoji ranges never matched and the scan was blind to every real emoji; the HTML-entity bounds could not match the six-digit and five-hex forms its own comment cites; and the provider-name exemption matched a path that no longer held the privacy policy's prose.
- All five `getCollection` calls read unfiltered, which would have mixed languages on the blog index, the category pages, related posts and both RSS feeds.
- Dates were formatted with a hardcoded `'en-US'` in four places, and without a pinned timezone — so a build machine west of Greenwich rendered every post a day early.

### Added
- **Design system rebuilt around "ink & signal"** (`src/styles/global.css`). Near-monochrome ink on warm paper with one accent (`--cobalt`) and one signal (`--signal`, amber) reserved exclusively for the interconnect motif. Text tokens are verified against WCAG AA on the worst surface they can land on, not just on `--paper`.
- **Typography is now actually embedded.** Space Grotesk (display), Inter (text) and JetBrains Mono (labels/data) are self-hosted as latin-subset WOFF2 under `public/fonts/` with `@font-face` + `swap`, display 700 and text 400 preloaded. The faces had been *declared* since the beginning but never shipped, so every page had been rendering in `system-ui`.
- **`InterconnectDiagram.astro`** — the signature motif. The platform drawn as a schematic: real capabilities enter from the top, resolve through one API spine, and leave as storefront / payments / invoicing, with an amber signal travelling the traces. Inline SVG, no JS, static under `prefers-reduced-motion`. Used on the home hero only.
- **`Card.astro`, `Icon.astro` + `icons.ts`, `Check.astro`, `ProcessSpine.astro`** — one card primitive with real variants, one icon set, one yes/no mark, one numbered-sequence device.
- **`scripts/check-tells.sh`** — a design-system guard covering eleven categories of template tell. This repo has no pull-request CI (`prod.yml` runs on push to `main` only and its Lighthouse step is informative), so this is the durable net; run it before opening a PR.

### Changed
- **Home page rebuilt** with varied editorial layouts — asymmetric hero, wide statement, curated capabilities (four featured plus a grouped index instead of a wall of sixteen identical cards), process spine, copy/code split, audience list. Section openers are left-aligned and named by a mono eyebrow, replacing the repeated "centred header + subhead + grid + `section--alt`" cadence.
- **Pricing page rewritten** (WDR-07): the nine hardcoded rainbow hexes and the inline `style={color: ...}` injection are gone, as are the `$0 / ∞ / 24h / 100%` vanity tiles. The pay-as-you-use model is now explained.
- **`compare/*` unified** (WDR-08): the three pages each carried a near-identical ~250-line `<style>` block that rebuilt a parallel design system. They now compose the shared components. `1platform-vs-wp-auto-pro` compares against the generic category ("WordPress content plugins") rather than a named competitor, resolving a long-standing conflict with the ecosystem rule; the route is unchanged.
- **`CLAUDE.md` resynced with reality** — it described dark mode `#0a0a0a`, a cosmos.so animation system, an 8-step pipeline, components that no longer exist, and version 0.9.0 against a package at 2.5.4.
- Shared `.btn` tap target raised from 40px (and `.btn--sm` from 32px) to the 44px WCAG floor.

### Removed
- **Fabricated content.** "Platform in Numbers" (250+ / 5,000+ / 10,000+ / 19+, hand-maintained and unsourced) and its animated count-up; competitor prices ("around $30/mo", "$120+/mo") across the comparison table and solution pages; invented figures on `compare/1platform-vs-custom-integration` ("19+ APIs", "6-12 weeks", "tens of thousands of dollars"). The site's contradictory "replaces 4 / 5 / 6 / 19+ / 13+ services" claims are now one phrase carrying no number.
- **The template kit**: aurora blobs and dot-grid from the hero, the marquee of capability pills, the per-index reveal cascade, gradient text, 135deg gradient icon tiles, and the frosted-glass header chrome. `PillarSection`, `FeatureCard`, `UseCaseCard`, `SolutionCard`, `MetricCounter`, `LogoCarousel`, `PipelineAnimation` and `scripts/pipeline.ts` are deleted.
- Empty `sameAs: []` stub from the Organization JSON-LD — no real profiles exist to list.

### Fixed
- **AA contrast failure** on the home page (code block header at 4.45:1), fixed at the token so it holds on every surface rather than at the instance.
- **Content no longer requires JavaScript to be visible.** `.reveal` starts at `opacity: 0` and only JS adds `.is-visible`, so with JS disabled every section below the hero rendered blank. The rule is now gated on `scripting: enabled`.
- **Horizontal overflow on mobile** caused by the code block's long lines (grid children default to `min-width: auto`).

### Added
- **Solutions navbar dropdown** in `src/components/Header.astro`. The Solutions label remains a link to `/solutions/`; an adjacent chevron `<button>` toggles a panel with Online Store, Website Builder, AI Content, Whitelabel Dashboard, Payments & Invoicing, a divider, and View all solutions. Full keyboard a11y (Enter/Space toggle from chevron, Escape closes + restores focus, ArrowUp/ArrowDown cycle items, Tab exits the panel), `aria-expanded` / `aria-controls` / `role="menu"` / `role="menuitem"`, and click-outside / hover-to-open behavior. On mobile (≤768px) the chevron and floating panel are hidden and the items render as an indented inline sub-list inside the existing mobile menu. Vanilla JS, no React island.
- **Blog categories** `ecommerce` and `payments-invoicing` added to `src/content/config.ts` so posts can be organized around the refocused outcome narrative.
- **Three new blog posts** under the refocused categories:
  - `launch-online-store-30-minutes` (ecommerce) — a 30-minute online-store launch checklist
  - `electronic-invoicing-online-business` (payments-invoicing) — compliance + workflow walkthrough
  - `integrating-payments-into-your-saas` (payments-invoicing) — developer-focused payments API guide
- **Changelog content collection entry**: `src/content/changelog/2026-05-20-refocus-positioning.md` summarizing the homepage refocus (website PR #23) and developer-docs footer sync (developer-docs PR #18).

### Changed
- **`about.astro`** refreshed to drop the "19+ separate subscriptions" framing and the SEO-centric mission language. Reframed around the six unified services (store, website, AI content, whitelabel dashboard, payments & invoicing, developer API) and the outcome narrative (sell / build / grow / build-on-API). Structure and capabilities grid preserved.
- **`compare/1platform-vs-custom-integration.astro`** hero meta description, FAQ answer, cost-grid prose, and closing CTA reframed away from "19+ services" toward category wording. Comparison table rows (the SEO content) left intact.
- **`blog/1platform-vs-custom-toolchain.md`** intro framing refreshed: the "19+ separate API accounts" claim replaced with wording that matches the post's own list of services.
- **Three new blog-post titles shortened** for SERP (`launch-online-store-30-minutes` 82→43 chars; `electronic-invoicing-online-business` 74→42; `integrating-payments-into-your-saas` 74→39). Slugs unchanged, H1 follows the new title. Subtitles/hooks live in the post body now.
- **Four meta descriptions trimmed to ≤155 chars** so they stop truncating in SERP: `compare/1platform-vs-custom-integration.astro`, `for-agencies.astro`, `for-developers.astro`, and `blog/electronic-invoicing-online-business.md`.
- **`/blog/` and `/changelog/` index meta descriptions expanded** from 110/83 chars to ~155 chars, weaving the refocus keywords (online store, payments, invoicing, AI content, whitelabel dashboard, developer API) into the SERP snippet. Closes #29.

### Fixed
- **Leading space in `<title>` of all three compare pages** (`" 1Platform vs. ..."`) removed. Pre-existing typo from before the refocus.

### Fixed
- **Default Open Graph / Twitter image** fallback in `BaseLayout.astro` and `BlogLayout.astro` switched from `/og/default.png` (which 404'd in production and blanked every social-share preview) to `/logo-oauth-120x120.png`, an asset that actually ships in `public/`. Per-page overrides still win; this only changes the default. A proper 1200×630 OG asset can replace it later without touching the layouts.
- **Production deploy health check** in `.github/workflows/prod.yml` no longer trips a SIGPIPE under `set -euo pipefail`. The check now uses a here-string (`grep -q "1Platform" <<< "$BODY"`) instead of `echo "$BODY" | grep -q`, which closed the pipe early and caused 10/10 retries to falsely report failure on already-deployed builds (run 26198698104 — Phase 2B's navbar dropdown rolled back even though the rsync had succeeded).
- **"Get Started Free" CTA** now points to `https://app.1platform.pro/app/` (the dashboard app) instead of the bare apex, which served an "Index of /" directory listing. Applied across Header, Footer, Hero, and every page-level CTA (Home, About, Solutions, Features, Pricing, Why-1Platform). Closes #11
- **compare/1platform-vs-ai-writing-tools `<title>` and meta description** trimmed (title 73 → 57 chars; description 177 → 155 chars) so both stop truncating in SERP. This was the one compare page that polish PR #27 missed. Closes #28.
- **"Contact Sales" / "Talk to Sales" buttons did nothing on click** for users with the Cloudflare email-decode script blocked (uBlock Origin, Brave shields, NoScript). The 8 affected buttons (Pricing × 3, For Agencies × 3, Whitelabel × 2) were `mailto:sales@1platform.pro` links, which Cloudflare auto-rewrote to `/cdn-cgi/l/email-protection#...` — and stayed in that rewritten state when the decoder was blocked. Replaced with links to a new `/contact/` landing page that constructs the `mailto:` href in client-side JS at click time (Cloudflare can't pattern-match an email that isn't in the HTML), shows the address visibly, offers a "Copy Email" fallback, and preserves the previous subject prefills via a `?topic=agency|whitelabel` query parameter. Closes #14.

### Added
- **`/contact/` landing page** (`src/pages/contact.astro`) — minimal sales contact page with response-time SLA, in-app chat handoff for existing accounts, and a runtime-constructed `mailto:` that survives email-obfuscation proxies. JSON-LD `ContactPage` schema + breadcrumb.
- **Real 1200×630 Open Graph default image** at `public/og/default.png` (108 KB) — brand-coherent wordmark, tagline, dot grid + subtle aurora, generated via `scripts/generate-og-default.py` (Pillow). `BaseLayout.astro` and `BlogLayout.astro` defaults flipped from `/logo-oauth-120x120.png` back to `/og/default.png`. A designer-made replacement can drop into the same path with zero code change. Closes #33.
- **Per-page Open Graph images** for 8 Tier 1 surfaces (5 solution sub-pages + 3 new refocus blog posts) at `public/og/{solution,blog}-*.png`. All 1200×630, all under 200 KB. Generated via `scripts/generate-og-images.py` (Pillow). Solutions: `online-store`, `website`, `content`, `whitelabel`, `payments-invoicing`. Blog: `launch-online-store-30-minutes`, `electronic-invoicing-online-business`, `integrating-payments-into-your-saas`. Each `.astro` page now passes `ogImage="/og/…"` to `<BaseLayout>`; each blog post sets `ogImage:` in frontmatter. Twitter / LinkedIn / Slack previews now reflect the page's specific topic instead of falling back to the brand default. Closes #32.

### Changed
- **CI Lighthouse coverage expanded** in `.github/workflows/prod.yml` from 3 URLs (`/`, `/features/`, `/pricing/`) to all 13 refocus URLs from issue #31: homepage, all 5 solutions sub-pages, `/payments-invoicing/`, `/pricing/`, `/for-developers/`, `/for-agencies/`, and the 3 new blog posts. Reports are published to the lighthouse-ci temporary public storage on every deploy — recurring coverage instead of one-shot manual audits. Score thresholds remain informational for now (`budgetPath: ""`); promote to enforced budgets via `lighthouserc.json` once per-page baselines are known. Closes #31.

## [2.1.0] — 2026-04-27

### Added
- **Five new solutions** to the Solutions page and homepage solutions grid:
  - **Whitelabel Dashboard** — Bootstrap a fully branded dashboard from one API call (branding, theme, layout, i18n, home KPIs)
  - **Webhooks** — Subscribe to real-time payment lifecycle events with HMAC-signed payloads, allowed-domain registration, and secret rotation
  - **In-App Notifications** — Push notifications to a single user or broadcast to all; list, mark as read, and read the unread count
  - **Support Center** — Embed an in-app help center with tickets, threaded replies, and a public FAQ catalog
  - **Referrals** — Resolve referral codes to referrer username and pre-filled signup URLs for personalized landing pages
- **Matching feature cards** on the Features page across the Publishing & Distribution (Referrals), Payments & Invoicing (Webhooks), and Analytics, AI Agents & Operations (Whitelabel Dashboard, In-App Notifications, Support Center) sections
- **Changelog content collection entry**: `src/content/changelog/2026-04-27-v1.4.0.md` documenting the eight new developer-docs flows, the new `GET /plans` endpoint, the five new website solutions, and the comparison-page fixes

### Changed
- **Automation pillar** renamed from "Automation & AI Agents" to "Automation & Operations" to reflect the broader scope (now includes whitelabel dashboards, notifications, support, and webhooks alongside AI agents and activity logs)
- **Analytics & AI Agents** section on Features page renamed to "Analytics, AI Agents & Operations" to align with the expanded pillar
- **Homepage CTA banner** copy from "Stop Managing 15+ Different Tools" to "Stop Managing 19+ Different Tools" — consistent with footer and metric counter

### Fixed
- **Phantom endpoint references** in the comparison pages (`/keywords/research`, `/content/generate`, `/cms/publish`, `/indexing/submit`, `/links/build`, `/payments/create`, `/invoicing/generate`, `/images/search`) replaced with real OpenAPI spec endpoints (`/posts/keywords/`, `/posts/content/`, `/posts/indexing/`, `/users/transactions`, `/businesses/{id}/invoices`, `/users/generations/images`)
- **Activity Logs feature card** rendering: `icons.logs` (undefined) → `icons.activityLogs` (correctly defined in the icons map)

## [0.9.0] — 2026-04-07

### Added
- **Domain Management solution**: Added Domain Management to homepage solutions grid, features page (Publishing & Distribution section), solutions page (Distribution & Growth pillar), and footer navigation
- **Changelog entry**: `src/content/changelog/2026-04-07-v1.3.0.md` for the Domain Management addition

### Changed
- **Solution count**: Updated from 18+ to 19+ across all pages (homepage, solutions, features, pricing, why-1platform, about, comparison pages, docs index, blog content, and comparison table) to reflect Domain Management as the 19th solution

## [0.7.0] — 2026-04-06

### Added
- **Domain Registration solution**: New solution card on homepage, solutions, and features pages covering domain availability, registration, DNS, nameservers, transfers, and registrar lock
- **Ad Revenue Tracking solution**: New solution card for AdSense-style ad account management, earnings monitoring, and custom reports
- **Activity Logs solution**: New solution card for API call tracking, filtering, client-side events, and observability
- **API reference sections**: Added Domain Registration (11 endpoints), Ad Revenue (6 endpoints), and Activity Logs (4 endpoints) to docs API reference

### Changed
- **Solution count**: Updated "15+ Solutions" to "18+ Solutions" across all pages (homepage, solutions, features)
- **CTA copy**: Updated "Stop Managing 10 Different Tools" to "Stop Managing 15+ Different Tools"

### Fixed
- **Provider name leak**: Removed "publisuites" from api-reference.md endpoint path — replaced with "link-building"

## [0.5.0] — 2026-04-06

### Added

- **Domain Management solution**: New solution across homepage, solutions, features, and footer — register domains, manage DNS records, configure nameservers, set WHOIS privacy, and handle transfers via API (15 endpoints).
- Domain Management code example on features page.

### Changed

- Updated solution counts from 18+ to 19+ across all pages (index, solutions, features, pricing, about, why-1platform).
- Updated metric counter on homepage from 18 to 19.
- Updated footer with Domain Management link.

## [0.3.0] — 2026-04-05

### Added

- **Ad Revenue Management solution**: New solution across all pages — connect ad accounts via OAuth, monitor earnings by page, track RPM/CTR, review policy issues, and generate revenue reports (17 API endpoints)
- **Activity Logs solution**: Full API observability — server-side logs, client-side event ingestion, trace ID correlation, and retention management (4 API endpoints)
- **5 new capability cards on About page**: Search Console, Analytics, Ad Revenue, AI Agents, Activity Logs — now matches the full solution set
- **Ad Revenue pricing card**: Added to pricing grid with includes list
- **Footer links**: Ad Revenue and Activity Logs added to Solutions column
- **Changelog entry**: `2026-04-05-v1.2.0.md` content collection entry

### Fixed

- **Provider name leak**: Removed `claude-sonnet-4-6` model name from AI Agents code example in features page, replaced with generic `1platform-agent-default`

### Changed

- **Solution count**: Updated from 15+ to 18+ across all pages (homepage, solutions, features, pricing, why-1platform, about, comparison pages, docs index, blog) to reflect current API capabilities
- **Pricing footnote**: Updated "Plus 5 more solutions" to "Plus 9 more solutions" with expanded list
- **Intelligence pillar description**: Updated to mention ad revenue management
- **Automation pillar description**: Updated to mention activity logs
- **Analytics section title**: Renamed to "Analytics, Monetization & AI Agents" on features page

## [0.2.2] — 2026-04-01

### Added

- **OAuth logo**: Added 120x120 OAuth logo asset for Google integration flows

### Changed

- **CLAUDE.md**: Updated project documentation to reflect current codebase (new components, pages, version)

## [0.1.0] — 2026-03-28

### Added

- **Google Analytics solution** on solutions page (Intelligence pillar), homepage grid, features page with code example, and footer links
- **AI Agents solution** as new "Automation & AI Agents" pillar on solutions page, homepage grid, features page with code example, and footer links
- **Analytics & AI Agents section** on features page with 2 feature cards and 2 API code examples

### Changed

- Updated solution count from "13+" to "15+" across all 10 affected files (33 occurrences): homepage, solutions, features, pricing, why-1platform, about, comparison pages, docs index, ComparisonTable component, and blog post
- Updated homepage MetricCounter from 13 to 15
- Updated solutions page Intelligence pillar description to include analytics
- Updated features page CTA count to "15+"

## [0.0.1] — 2026-03-18

### Added

- Initial release of the 1Platform marketing website
- Homepage with hero, solutions overview, and metrics
- Features, pricing, solutions, about, and why-1platform pages
- Blog with content collections (5 posts)
- Documentation section (6 pages)
- Changelog section with RSS feed
- Comparison pages (1Platform vs competitors)
- Legal pages (privacy, terms, cookies)
- Full SEO setup (JSON-LD, Open Graph, sitemap, robots.txt)
- Dark-mode-only design system with electric blue accent
- Smooth scrolling (Lenis) and reveal animations
- CI/CD pipeline with GitHub Actions
