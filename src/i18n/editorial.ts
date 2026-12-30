/**
 * Interface copy of the editorial preset (blog-sitio-de-marca-generado §23 E-1).
 *
 * PRODUCT microcopy only — labels of controls and states that every site using
 * the preset shares ("Buscar", "1 artículo"). Nothing here names a customer, a
 * domain, a product or a topic: the brand, the home copy, the categories, the
 * call to action, the byline and the legal notice come from the site's
 * editorial block in the Core. Spanish uses tuteo.
 *
 * Kept apart from the tenant dictionaries on purpose: a site that uses this
 * preset does not have to author forty interface strings to be renderable, and
 * a renamed label here cannot break any tenant's copy.
 */
export type EditorialLocale = 'es' | 'en'

// Keep both locales beside each other, sharing the same keys and formatter arguments.
function createEditorialStrings(locale: EditorialLocale) {
  const text = (es: string, en: string) => locale === 'en' ? en : es

  return {
    skip: text('Saltar al contenido', 'Skip to content'),
    menu: text('Menú', 'Menu'),
    nav: text('Secciones del blog', 'Blog sections'),
    // Its own name: two regions with one name cannot be told apart by a screen reader (#231).
    filters: text('Filtrar lecturas por tema', 'Filter readings by topic'),
    home: text('Inicio', 'Home'),
    library: text('Biblioteca', 'Library'),
    allPosts: text('Todas', 'All'),
    exploreLibrary: text('Explorar la biblioteca', 'Explore the library'),
    findReading: text('Encuentra tu lectura', 'Find your reading'),
    featured: text('Lectura destacada', 'Featured reading'),
    pathsKicker: text('Empieza por tu pregunta', 'Start with your question'),
    pathsTitle: text('¿Qué quieres entender hoy?', 'What do you want to understand today?'),
    pathsOpen: text('Abrir la lectura', 'Open the reading'),
    recentKicker: text('El blog', 'The blog'),
    recentTitle: text('Lecturas recientes', 'Recent readings'),
    viewArchive: text('Ver el archivo', 'View the archive'),
    readingMinutes: (n: number) => text(`${n} min de lectura`, `${n} min read`),
    count: (n: number) =>
      n === 1 ? text('1 artículo', '1 article') : text(`${n} artículos`, `${n} articles`),
    searchLabel: text('Buscar en la biblioteca', 'Search the library'),
    searchPlaceholder: text('Título, tema o palabra clave', 'Title, topic or keyword'),
    searchButton: text('Buscar', 'Search'),
    searching: text('Buscando…', 'Searching…'),
    searchHint: text('No distingue tildes ni mayúsculas.', 'Accents and capitals do not matter.'),
    clearSearch: text('Quitar la búsqueda', 'Clear the search'),
    resultsFor: (q: string) => text(`Resultados para «${q}»`, `Results for “${q}”`),
    noMatchTitle: text('No encontramos lecturas con esa búsqueda.', 'No reading matches that search.'),
    noMatchBody: text(
      'Prueba con otra palabra o revisa todas las lecturas.',
      'Try another word or browse every reading.',
    ),
    seeAll: text('Ver todas las lecturas', 'See every reading'),
    emptyCategoryTitle: text('Todavía no hay lecturas en esta categoría.', 'No readings in this category yet.'),
    emptyCategoryBody: text(
      'Mientras tanto, puedes revisar el resto de la biblioteca.',
      'Meanwhile, browse the rest of the library.',
    ),
    emptyArchiveTitle: text('Todavía no hay lecturas publicadas.', 'No readings have been published yet.'),
    errorTitle: text('No pudimos cargar la biblioteca.', 'We could not load the library.'),
    errorBody: text(
      'Es un problema temporal. Vuelve a intentarlo en unos segundos.',
      'This is temporary. Try again in a few seconds.',
    ),
    retry: text('Reintentar', 'Try again'),
    pagination: text('Páginas de resultados', 'Result pages'),
    previous: text('Anterior', 'Previous'),
    next: text('Siguiente', 'Next'),
    pageN: (n: number) => text(`Página ${n}`, `Page ${n}`),
    breadcrumbs: text('Ruta de navegación', 'Breadcrumbs'),
    toc: text('En esta lectura', 'In this reading'),
    legalKicker: text('Aviso legal', 'Legal notice'),
    legalPending: text('Pendiente de aprobación', 'Pending approval'),
    endOfReading: text('Fin de la lectura', 'End of the reading'),
    backToTop: text('Volver al inicio', 'Back to the top'),
    related: text('Sigue leyendo', 'Keep reading'),
    moreIn: (category: string) => text(`Más en ${category}`, `More in ${category}`),
    allIn: (category: string, n: number) =>
      text(`Ver todo en ${category} (${n})`, `See everything in ${category} (${n})`),
    byCity: (plural: string) => text(`${plural} por ciudad`, `${plural} by city`),
    relatedGuides: text('Guías relacionadas', 'Related guides'),
    table: text('Tabla: desliza para ver todas las columnas', 'Table: slide to see every column'),
    signedBy: (name: string) => text(`Artículos de ${name}`, `Articles by ${name}`),
    faqSearch: text('Buscar en las preguntas', 'Search the questions'),
    faqSearchPlaceholder: text('Cita, horario, seguro…', 'Appointment, hours…'),
    faqShort: text('Preguntas', 'Questions'),
    faqTopics: text('Temas', 'Topics'),
    faqFound: (n: number, q: string) =>
      n === 1
        ? text(`1 pregunta para «${q}».`, `1 question for “${q}”.`)
        : text(`${n} preguntas para «${q}».`, `${n} questions for “${q}”.`),
    faqDescription: (site: string) =>
      text(
        `Respuestas a las preguntas más frecuentes de ${site}.`,
        `Answers to the most frequent questions of ${site}.`,
      ),
    listingsTitle: text('Fichas con horario y contacto', 'Listings with hours and contact'),
    noPhoto: text('Ilustración. Esta ficha todavía no tiene foto.', 'Drawing. This listing has no photo yet.'),
    openMap: text('Ver el mapa', 'See the map'),
    mapOf: (name: string) => text(`Mapa de ${name}`, `Map of ${name}`),
    ctaContinue: (host: string) => text(`Continuarás en ${host}`, `You will continue on ${host}`),
    nextStep: text('Tu siguiente paso', 'Your next step'),
    emailLabel: text('Tu correo electrónico', 'Your email address'),
    consentLabel: text('Acepto', 'I agree'),
    subscribed: text('Listo. Recibimos tu suscripción.', 'Done. We received your subscription.'),
    subscribeError: text(
      'No pudimos registrar tu suscripción. Inténtalo de nuevo.',
      'We could not register your subscription. Please try again.',
    ),
    notFoundTitle: text('Esta lectura no existe.', 'This reading does not exist.'),
    notFoundBody: text(
      'Puede que haya cambiado de dirección. La biblioteca tiene todas las lecturas.',
      'It may have moved. The library has every reading.',
    ),
    updated: text('Actualizado', 'Updated'),
    sitePages: text('Información del sitio', 'About this site'),
    referralNotice: text(
      'Esta página contiene enlaces de referidos: si compras a través de ellos, el sitio puede recibir una comisión.',
      'This page contains referral links: if you buy through them, the site may receive a commission.',
    ),
    pageErrorTitle: text('No pudimos cargar esta página.', 'We could not load this page.'),
    pageNotFoundTitle: text('Esta página no existe.', 'This page does not exist.'),
    backHome: text('Ir al inicio', 'Go to the home page'),
    storeTitle: text('De nuestra tienda', 'From our store'),
    // ── directory (SCM-07). `plural` and `singular` are the customer's own words, so no
    // sentence may depend on their gender.
    directoryTitle: (plural: string) =>
      text(`${plural} por estado, ciudad y categoría`, `${plural} by state, city and category`),
    directoryIntro: (count: string) =>
      text(
        `Teléfono, horario, dirección y fuente de cada dato. El directorio tiene ${count}.`,
        `Phone, opening hours, address and the source of every detail. The directory has ${count}.`,
      ),
    directorySearch: (plural: string) => text(`Buscar ${plural}`, `Search ${plural}`),
    directorySearchPlaceholder: text('Nombre, ciudad o categoría', 'Name, city or category'),
    directorySearchHint: text(
      'Escribe al menos 3 letras. No distingue tildes ni mayúsculas.',
      'Type at least 3 letters. Accents and capitals do not matter.',
    ),
    directoryMinimum: text('Mínimo 3 letras', 'At least 3 letters'),
    directoryCategories: text('Categorías', 'Categories'),
    viewDirectory: text('Ver directorio', 'View directory'),
    directoryShortQuery: text('Escribe al menos 3 letras para buscar.', 'Type at least 3 letters to search.'),
    directoryNoMatch: text('No encontramos resultados con esa búsqueda.', 'Nothing matches that search.'),
    directoryNoMatchBody: text(
      'Prueba con menos palabras, o busca por ciudad o categoría.',
      'Try fewer words, or search by city or category.',
    ),
    directoryEmpty: text(
      'El directorio todavía no tiene fichas publicadas.',
      'The directory has no published listings yet.',
    ),
    directoryAll: text('Ver todo el directorio', 'See the whole directory'),
    directoryError: text('No pudimos cargar el directorio.', 'We could not load the directory.'),
    byCategory: text('Por categoría', 'By category'),
    byPlace: text('Por estado y ciudad', 'By state and city'),
    citiesIn: (state: string) => text(`Ciudades de ${state}`, `Cities in ${state}`),
    categoriesIn: (place: string) => text(`Categorías en ${place}`, `Categories in ${place}`),
    otherCategories: text('Otras categorías', 'Other categories'),
    moreCities: (n: number) =>
      n === 1 ? text('y 1 ciudad más', 'and 1 more city') : text(`y ${n} ciudades más`, `and ${n} more cities`),
    inPlace: (what: string, place: string) => text(`${what} en ${place}`, `${what} in ${place}`),
    amount: (n: number, singular: string, plural: string) => `${n} ${n === 1 ? singular : plural}`,
    listDescription: (count: string, place: string) =>
      text(
        `Consulta teléfono, horario y dirección de ${count} en ${place}, con la fuente y la fecha de cada dato.`,
        `Check the phone, opening hours and address of ${count} in ${place}, with the source and date of every detail.`,
      ),
    // ── what the listings of a list have in common. No sentence depends on the gender of `plural`.
    comparisonTitle: (plural: string, place: string) =>
      place ? text(`Compara ${plural} en ${place}`, `Compare ${plural} in ${place}`) : text(`Compara ${plural}`, `Compare ${plural}`),
    comparisonLabel: {
      saturday: text('Abren en sábado', 'Open on Saturday'),
      sunday: text('Abren en domingo', 'Open on Sunday'),
      early: text('Abren antes de las 8:00', 'Open before 8:00'),
      late: text('Atienden hasta las 20:00 o más tarde', 'Open until 20:00 or later'),
      whatsapp: text('Publican WhatsApp', 'Publish a WhatsApp number'),
    },
    comparisonOf: (count: number, of: number) => text(`${count} de ${of}`, `${count} of ${of}`),
    comparisonNote: text(
      'Son cuentas hechas con todas las fichas de este listado y sus horarios publicados. Un dato que falta no se cuenta.',
      'These are counts of all the listings in this list and their published hours. Missing details are not counted.',
    ),
    comparisonChecked: (date: string) => text(`Datos consultados el ${date}.`, `Details checked on ${date}.`),
    comparisonCheckedBetween: (from: string, to: string) =>
      text(`Datos consultados entre el ${from} y el ${to}.`, `Details checked between ${from} and ${to}.`),
    pageOf: (page: number, pages: number) => text(`Página ${page} de ${pages}`, `Page ${page} of ${pages}`),
    // ── one listing
    listingTitle: (name: string, city: string) =>
      text(
        `${name} en ${city}: contacto, horario y dirección`,
        `${name} in ${city}: contact, opening hours and address`,
      ),
    listingTitleShort: (name: string, city: string) =>
      text(`${name} en ${city}: horario y contacto`, `${name} in ${city}: hours and contact`),
    listingNotFound: text('Esta ficha no existe.', 'This listing does not exist.'),
    listingNotFoundBody: text(
      'Puede que ya no esté publicada. Busca otra opción en el directorio.',
      'It may no longer be published. Look for another option in the directory.',
    ),
    actions: text('Contactar', 'Get in touch'),
    call: text('Llamar', 'Call'),
    directions: text('Cómo llegar', 'Directions'),
    websiteAction: text('Sitio web', 'Website'),
    contactData: text('Contacto y ubicación', 'Contact and location'),
    addressLabel: text('Dirección', 'Address'),
    locationLabel: text('Ubicación en el mapa', 'Location on the map'),
    phoneLabel: (n: number): string =>
      n === 1 ? text('Teléfono', 'Phone') : text('Teléfonos', 'Phones'),
    websiteLabel: text('Sitio web', 'Website'),
    hoursLabel: text('Horario', 'Opening hours'),
    days: {
      mon: text('Lunes', 'Monday'),
      tue: text('Martes', 'Tuesday'),
      wed: text('Miércoles', 'Wednesday'),
      thu: text('Jueves', 'Thursday'),
      fri: text('Viernes', 'Friday'),
      sat: text('Sábado', 'Saturday'),
      sun: text('Domingo', 'Sunday'),
    },
    dayRange: (from: string, to: string, two: boolean) => {
      const separator = two ? text('y', 'and') : text('a', 'to')
      const last = locale === 'en' ? to : to.toLocaleLowerCase('es')
      return `${from} ${separator} ${last}`
    },
    hoursSpan: (opens: string, closes: string) => text(`${opens} a ${closes}`, `${opens} to ${closes}`),
    allDay: text('24 horas', '24 hours'),
    hoursUnknown: text('Sin horario publicado', 'No published hours'),
    hoursAdvice: text(
      'El horario puede cambiar en días festivos. Confírmalo antes de ir.',
      'Hours may change on public holidays. Confirm before you go.',
    ),
    openNow: text('Abierto ahora', 'Open now'),
    closedNow: text('Cerrado ahora', 'Closed now'),
    onlyOpenNow: text('Ver sólo lo abierto ahora', 'Show only what is open now'),
    openOnPage: text('Abierto ahora en esta página: {n}', 'Open now on this page: {n}'),
    distanceAway: (distance: string) => text(`A ${distance} en línea recta`, `${distance} away in a straight line`),
    details: text('Servicios y detalles', 'Services and details'),
    practical: text('Datos prácticos', 'Practical information'),
    descriptionLabel: text('Descripción', 'Description'),
    yes: text('Sí', 'Yes'),
    no: 'No',
    unconfirmed: text('No confirmado', 'Not confirmed'),
    unconfirmedNote: text(
      'Los datos marcados «No confirmado» no aparecen en las fuentes que consultamos.',
      'Details marked “Not confirmed” do not appear in the sources we checked.',
    ),
    faqTitle: text('Preguntas frecuentes', 'Frequently asked questions'),
    askHours: (name: string) => text(`¿Cuál es el horario de ${name}?`, `What are the opening hours of ${name}?`),
    askWeekend: (name: string) => text(`¿${name} abre en fin de semana?`, `Is ${name} open at the weekend?`),
    weekendNone: text(
      'No publica horario para sábado ni domingo. Confírmalo por teléfono antes de ir.',
      'It publishes no hours for Saturday or Sunday. Confirm by phone before you go.',
    ),
    nearby: text('Otras opciones cercanas', 'Other options nearby'),
    sourcesTitle: text('Fuentes de los datos', 'Where the data comes from'),
    factSource: (source: string, date: string) =>
      text(`${source}, consultado el ${date}`, `${source}, checked on ${date}`),
    sourceFacts: (facts: string, date: string) =>
      text(`${facts}. Última consulta: ${date}.`, `${facts}. Last checked: ${date}.`),
    addTitle: (singular: string) => text(`Agrega tu ${singular}`, `Add your ${singular}`),
    addAsk: (singular: string) => text(`¿No encuentras tu ${singular}?`, `Is your ${singular} missing?`),
    addAskBody: text(
      'Pide que aparezca aquí. Revisamos cada solicitud.',
      'Ask for it to be listed here. We review every request.',
    ),
    addIntro: text(
      'Déjanos los datos y los revisamos antes de publicarlos. Si falta algo, te escribimos.',
      'Leave us the details and we review them before publishing. If something is missing, we write to you.',
    ),
    addRequired: text('Los campos con * son obligatorios.', 'Fields marked with * are required.'),
    addName: text('Nombre', 'Name'),
    addState: text('Estado', 'State'),
    addCity: text('Ciudad', 'City'),
    addCategory: text('Categoría', 'Category'),
    addCategoryNone: text('Elige una categoría', 'Choose a category'),
    addWebsiteFormat: text('Puedes escribir solo el dominio.', 'You can enter just the domain.'),
    addMessage: text('Horario y otros datos', 'Opening hours and other details'),
    addEmail: text('Tu correo', 'Your email address'),
    addSend: text('Enviar solicitud', 'Send request'),
    addOk: text(
      'Listo. Recibimos tu solicitud y la vamos a revisar.',
      'Done. We received your request and will review it.',
    ),
    reportTitle: text('¿Un dato está mal o este negocio es tuyo?', 'Is something wrong, or is this business yours?'),
    reportBody: text('Avísanos y lo revisamos.', 'Tell us and we will review it.'),
    reportKind: text('Motivo', 'Reason'),
    reportData: text('Un dato está mal', 'Something is wrong'),
    reportClaim: text('Este negocio es mío', 'This business is mine'),
    reportMessage: text('Cuéntanos qué hay que corregir', 'Tell us what needs correcting'),
    reportEmail: text('Tu correo (opcional)', 'Your email (optional)'),
    reportPrivacy: text(
      'Tu correo no se publica. Se usa sólo para responderte.',
      'Your email is not published. It is only used to answer you.',
    ),
    reportSend: text('Enviar', 'Send'),
    reportOk: text(
      'Listo. Recibimos tu mensaje y lo vamos a revisar.',
      'Done. We received your message and will review it.',
    ),
    reportLimit: text(
      'Recibimos muchos avisos en poco tiempo. Inténtalo de nuevo más tarde.',
      'We received many reports in a short time. Please try again later.',
    ),
    reportError: text(
      'No pudimos enviar tu mensaje. Revisa los datos e inténtalo de nuevo.',
      'We could not send your message. Check the details and try again.',
    ),
  }
}

const ES = createEditorialStrings('es')
const EN = createEditorialStrings('en')
type Strings = typeof ES

export function editorialStrings(locale: string): Strings {
  return locale === 'en' ? EN : ES
}

export function formatEditorialDate(iso: string | null, locale: string): string {
  if (!iso) return ''
  return new Intl.DateTimeFormat(locale === 'en' ? 'en' : 'es', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(new Date(iso))
}
