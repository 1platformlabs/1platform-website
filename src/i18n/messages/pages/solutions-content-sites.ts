import { defineMessages } from '@i18n/ui';

/**
 * Content sites and directories (epic sitios-de-contenido-monetizables, SCM-10 CA-4).
 *
 * The page template carries NO literal copy: every string below is read by key,
 * because a tenant (and the platform itself in API mode) renders this page with
 * its own copy loaded through the API, and `t()` throws on a missing key — so
 * these keys are loaded in the API BEFORE this page is merged.
 *
 * Wording rules: no provider names, with ONE exception, AdSense: it is the
 * customer's own account and the name of what they paste. Never promise its
 * approval, a search position or an income; no prices, no figures, no invented
 * customers; describe only what the panel does today.
 */
export default defineMessages({
  en: {
    'solutions-content-sites.title':
      'Content sites and directories, nothing to install | One Platform',
    'solutions-content-sites.description':
      'Open a blog or a directory on your domain with nothing to install. Choose its theme, earn with your own AdSense account, referral links and your store, and let an agent write about what people search for.',
    'solutions-content-sites.jsonld.areaServed': 'Worldwide',
    'solutions-content-sites.hero.badge': 'Content sites',
    'solutions-content-sites.hero.headline':
      'Your content site or directory, with your brand and your ads, and nothing to install.',
    'solutions-content-sites.hero.subheadline':
      'Create it from the panel on your own domain, choose how it looks and switch on your ads, your referral links or your store whenever you want.',
    'solutions-content-sites.hero.cta.primary': 'Create your site',
    'solutions-content-sites.hero.cta.secondary': 'See how it works',
    'solutions-content-sites.whatYouGet.eyebrow': 'What you get',
    'solutions-content-sites.whatYouGet.lead':
      'A complete site you run from the panel: no servers, no plugins and no updates to look after.',
    'solutions-content-sites.feature.theme.title': 'A theme of its own',
    'solutions-content-sites.feature.theme.desc':
      'Start from a ready theme or change the colors, the fonts, the cards and the order of the home. Save it and use it on your other sites.',
    'solutions-content-sites.feature.pages.title': 'The pages a site needs',
    'solutions-content-sites.feature.pages.desc':
      'Privacy, about and contact come written so you can adjust them, and the ones you publish appear in the footer of every page.',
    'solutions-content-sites.feature.search.title': 'Ready for search engines',
    'solutions-content-sites.feature.search.desc':
      'Sitemap, clean addresses and structured data are handled for you, and your articles and listings read well on a phone.',
    'solutions-content-sites.earn.eyebrow': 'Three ways to earn',
    'solutions-content-sites.earn.title': 'What the site earns is yours',
    'solutions-content-sites.earn.desc':
      'Switch on one, two or all three. They live together on the same site, and you turn each one on or off from the panel.',
    'solutions-content-sites.earn.ads.title': 'Your ads',
    'solutions-content-sites.earn.ads.desc':
      'Paste the tag of your AdSense account and the site takes care of the rest. The ads run on your account and all the income goes to you: we take no share.',
    'solutions-content-sites.earn.referrals.title': 'Your referral links',
    'solutions-content-sites.earn.referrals.desc':
      'Create short links to the products you recommend, change where they lead without editing your articles and see roughly how many clicks they get. The page tells the reader that it contains them.',
    'solutions-content-sites.earn.store.title': 'Your store',
    'solutions-content-sites.earn.store.desc':
      'Show products from your online store on the home and in the articles, with a link to buy them.',
    'solutions-content-sites.earn.noteLabel': 'What depends on your account',
    'solutions-content-sites.earn.note':
      'AdSense reviews each site and decides on its own whether it approves it. We prepare the technical part and the privacy page; that approval and what you earn depend on your account and your content.',
    'solutions-content-sites.agent.eyebrow': 'An agent that writes',
    'solutions-content-sites.agent.title': 'Articles about what people are searching for',
    'solutions-content-sites.agent.desc':
      'Tell us your target keyword. The agent plans articles around it and, when your site starts to appear in searches, suggests related topics from what people really typed.',
    'solutions-content-sites.agent.item.topics':
      'Every suggested topic shows the search it came from, and you can discard it.',
    'solutions-content-sites.agent.item.budget':
      'You set the monthly budget. The work is paid from your workspace balance and stops when the budget runs out.',
    'solutions-content-sites.agent.item.control':
      'You can read, edit or unpublish any article from the panel, and write your own.',
    'solutions-content-sites.directory.eyebrow': 'Directories',
    'solutions-content-sites.directory.title': 'A directory that answers the question',
    'solutions-content-sites.directory.desc':
      'Publish listings of places, services or businesses by state, city and category, with a search box for whoever arrives in a hurry.',
    'solutions-content-sites.directory.listing.title': 'Complete listings',
    'solutions-content-sites.directory.listing.desc':
      'Phone, opening hours, address, directions and the fields you define. Anything not confirmed is shown as such.',
    'solutions-content-sites.directory.sources.title': 'Sources in sight',
    'solutions-content-sites.directory.sources.desc':
      'Each detail can show where it came from and when it was checked, and readers can report one that is wrong.',
    'solutions-content-sites.directory.import.title': 'Import from a spreadsheet',
    'solutions-content-sites.directory.import.desc':
      'Upload your file, review what will be created or updated before you confirm, and repeat it later without duplicates. What you corrected by hand is kept.',
    'solutions-content-sites.howItWorks.eyebrow': 'How it works',
    'solutions-content-sites.howItWorks.lead':
      'Four steps, from your domain to a published site.',
    'solutions-content-sites.howItWorks.aria': 'Steps to open a content site',
    'solutions-content-sites.step.domain':
      'Choose one of your domains and whether you want a blog or a directory',
    'solutions-content-sites.step.theme': 'Pick a theme and adjust it',
    'solutions-content-sites.step.content': 'Publish articles or import your listings',
    'solutions-content-sites.step.earn': 'Switch on your ads, your links or your store',
    'solutions-content-sites.next.eyebrow': 'Next step',
    'solutions-content-sites.next.title': 'Open your first content site',
    'solutions-content-sites.next.desc':
      'Sign in, open Websites in your panel and create a blog or a directory. If you need a domain, you can register it there too.',
  },
  es: {
    'solutions-content-sites.title':
      'Sitios de contenido y directorios, sin instalar nada | One Platform',
    'solutions-content-sites.description':
      'Abre un blog o un directorio en tu dominio sin instalar nada. Elige su tema, gana con tu propia cuenta de AdSense, tus enlaces de referidos y tu tienda, y deja que un agente escriba sobre lo que la gente busca.',
    'solutions-content-sites.jsonld.areaServed': 'Todo el mundo',
    'solutions-content-sites.hero.badge': 'Sitios de contenido',
    'solutions-content-sites.hero.headline':
      'Tu sitio de contenido o directorio, con tu marca y tus anuncios, sin instalar nada.',
    'solutions-content-sites.hero.subheadline':
      'Créalo desde el panel en tu propio dominio, elige cómo se ve y enciende tus anuncios, tus enlaces de referidos o tu tienda cuando quieras.',
    'solutions-content-sites.hero.cta.primary': 'Crear tu sitio',
    'solutions-content-sites.hero.cta.secondary': 'Ver cómo funciona',
    'solutions-content-sites.whatYouGet.eyebrow': 'Qué obtienes',
    'solutions-content-sites.whatYouGet.lead':
      'Un sitio completo que manejas desde el panel: sin servidores, sin complementos y sin actualizaciones que cuidar.',
    'solutions-content-sites.feature.theme.title': 'Un tema propio',
    'solutions-content-sites.feature.theme.desc':
      'Parte de un tema listo o cambia los colores, las tipografías, las tarjetas y el orden de la portada. Guárdalo y úsalo en tus otros sitios.',
    'solutions-content-sites.feature.pages.title': 'Las páginas que un sitio necesita',
    'solutions-content-sites.feature.pages.desc':
      'Privacidad, acerca de y contacto vienen escritas para que las ajustes, y las que publiques aparecen al pie de todas las páginas.',
    'solutions-content-sites.feature.search.title': 'Listo para los buscadores',
    'solutions-content-sites.feature.search.desc':
      'El mapa del sitio, las direcciones limpias y los datos estructurados corren por nuestra cuenta, y tus artículos y fichas se leen bien en el teléfono.',
    'solutions-content-sites.earn.eyebrow': 'Tres formas de ganar',
    'solutions-content-sites.earn.title': 'Lo que gana el sitio es tuyo',
    'solutions-content-sites.earn.desc':
      'Enciende una, dos o las tres. Conviven en el mismo sitio y cada una se prende o se apaga desde el panel.',
    'solutions-content-sites.earn.ads.title': 'Tus anuncios',
    'solutions-content-sites.earn.ads.desc':
      'Pega la etiqueta de tu cuenta de AdSense y el sitio se encarga del resto. Los anuncios corren en tu cuenta y todo el ingreso es tuyo: no cobramos ninguna parte.',
    'solutions-content-sites.earn.referrals.title': 'Tus enlaces de referidos',
    'solutions-content-sites.earn.referrals.desc':
      'Crea enlaces cortos a los productos que recomiendas, cambia a dónde llevan sin editar tus artículos y mira cuántos clics reciben, de forma aproximada. La página le avisa al lector que los contiene.',
    'solutions-content-sites.earn.store.title': 'Tu tienda',
    'solutions-content-sites.earn.store.desc':
      'Muestra productos de tu tienda en línea en la portada y en los artículos, con un enlace para comprarlos.',
    'solutions-content-sites.earn.noteLabel': 'Lo que depende de tu cuenta',
    'solutions-content-sites.earn.note':
      'AdSense revisa cada sitio y decide por su cuenta si lo aprueba. Nosotros dejamos lista la parte técnica y la página de privacidad; esa aprobación y lo que ganes dependen de tu cuenta y de tu contenido.',
    'solutions-content-sites.agent.eyebrow': 'Un agente que escribe',
    'solutions-content-sites.agent.title': 'Artículos sobre lo que la gente está buscando',
    'solutions-content-sites.agent.desc':
      'Dinos tu palabra objetivo. El agente planifica artículos a su alrededor y, cuando tu sitio empieza a aparecer en las búsquedas, propone temas relacionados a partir de lo que la gente escribió de verdad.',
    'solutions-content-sites.agent.item.topics':
      'Cada tema propuesto muestra la búsqueda de la que salió, y puedes descartarlo.',
    'solutions-content-sites.agent.item.budget':
      'Tú fijas el presupuesto mensual. El trabajo se paga con el saldo de tu espacio y se detiene cuando el presupuesto se acaba.',
    'solutions-content-sites.agent.item.control':
      'Puedes leer, editar o despublicar cualquier artículo desde el panel, y escribir los tuyos.',
    'solutions-content-sites.directory.eyebrow': 'Directorios',
    'solutions-content-sites.directory.title': 'Un directorio que responde la pregunta',
    'solutions-content-sites.directory.desc':
      'Publica fichas de lugares, servicios o negocios por estado, ciudad y categoría, con un buscador para quien llega con prisa.',
    'solutions-content-sites.directory.listing.title': 'Fichas completas',
    'solutions-content-sites.directory.listing.desc':
      'Teléfono, horario, dirección, cómo llegar y los campos que tú definas. Lo que no está confirmado se muestra así.',
    'solutions-content-sites.directory.sources.title': 'Fuentes a la vista',
    'solutions-content-sites.directory.sources.desc':
      'Cada dato puede mostrar de dónde salió y cuándo se consultó, y los lectores pueden avisar si uno está mal.',
    'solutions-content-sites.directory.import.title': 'Importación desde una hoja de cálculo',
    'solutions-content-sites.directory.import.desc':
      'Sube tu archivo, revisa qué se va a crear o actualizar antes de confirmar y repítelo después sin duplicados. Lo que corregiste a mano se conserva.',
    'solutions-content-sites.howItWorks.eyebrow': 'Cómo funciona',
    'solutions-content-sites.howItWorks.lead':
      'Cuatro pasos, de tu dominio a un sitio publicado.',
    'solutions-content-sites.howItWorks.aria': 'Pasos para abrir un sitio de contenido',
    'solutions-content-sites.step.domain':
      'Elige uno de tus dominios y si quieres un blog o un directorio',
    'solutions-content-sites.step.theme': 'Escoge un tema y ajústalo',
    'solutions-content-sites.step.content': 'Publica artículos o importa tus fichas',
    'solutions-content-sites.step.earn': 'Enciende tus anuncios, tus enlaces o tu tienda',
    'solutions-content-sites.next.eyebrow': 'Siguiente paso',
    'solutions-content-sites.next.title': 'Abre tu primer sitio de contenido',
    'solutions-content-sites.next.desc':
      'Inicia sesión, abre Sitios web en tu panel y crea un blog o un directorio. Si te falta el dominio, también puedes registrarlo ahí.',
  },
});
