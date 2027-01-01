import { defineMessages } from '@i18n/ui';

/**
 * Social media solution page (epic redes-sociales-desde-verticales, RDV-08 CA-3).
 *
 * The page template carries NO literal copy: every string below is read by key,
 * because a tenant (and the platform itself in API mode) renders this page with
 * its own copy loaded through the API, and `t()` throws on a missing key.
 *
 * Wording rules: never name a provider, a vendor or a network (the site's
 * provider guards reject them; this page talks about "your profiles"); no
 * prices, no figures and no claims about results; describe only what the
 * panel's Social media section does today, with drafts from other sections ON
 * in production (`source_drafts_enabled`, 2026-12-02).
 */
export default defineMessages({
  en: {
    'solutions-social-media.title': 'Social media — Plan, approve and publish from your panel | One Platform',
    'solutions-social-media.description':
      'Connect your profiles once, schedule posts on a calendar, send them through approval and answer comments in one place. Turn a Creative Studio piece, a blog post or a sales offer into a ready draft.',
    'solutions-social-media.jsonld.areaServed': 'Worldwide',

    'solutions-social-media.hero.badge': 'Social media',
    'solutions-social-media.hero.headline': 'Plan, approve and publish to your profiles from the same panel.',
    'solutions-social-media.hero.subheadline':
      'An administrator connects your profiles once and the team publishes from the panel. Every post can go through approval before it goes out, and comments arrive in one inbox.',
    'solutions-social-media.hero.cta.primary': 'Start publishing',
    'solutions-social-media.hero.cta.secondary': 'See how it works',

    'solutions-social-media.whatYouGet.eyebrow': 'What you get',
    'solutions-social-media.whatYouGet.lead':
      'One place to write, schedule, approve and follow your posts, inside the same panel where you run the rest of your business.',
    'solutions-social-media.feature.schedule.title': 'Calendar and scheduling',
    'solutions-social-media.feature.schedule.desc':
      'Write a post once for several profiles, choose when it goes out and see everything on a calendar. You can reschedule it, publish it now or cancel it before it leaves.',
    'solutions-social-media.feature.approval.title': 'Approvals',
    'solutions-social-media.feature.approval.desc':
      'Decide whether posts need approval and who can approve. Pending posts wait in a review queue and are approved or sent back with a comment.',
    'solutions-social-media.feature.inbox.title': 'Comments inbox',
    'solutions-social-media.feature.inbox.desc':
      'Comments on your posts arrive in one inbox, where your team reads them and replies without opening each profile.',

    'solutions-social-media.fromSections.eyebrow': 'Take your content to social media',
    'solutions-social-media.fromSections.title': 'What you already made elsewhere in the panel becomes a post',
    'solutions-social-media.fromSections.desc':
      'Turn a piece from your Creative Studio, a post from your site’s blog or a sales offer into a draft ready to schedule. Nothing is published until you review it, and creating the draft costs nothing.',
    'solutions-social-media.fromSections.studio.title': 'A Creative Studio piece',
    'solutions-social-media.fromSections.studio.desc':
      'Use an image or a video from your library as a post, a reel or a story, with the piece already attached.',
    'solutions-social-media.fromSections.blog.title': 'A post from your site’s blog',
    'solutions-social-media.fromSections.blog.desc':
      'Get a draft with a text based on the article, its link and its image, ready to adjust before it goes out.',
    'solutions-social-media.fromSections.offer.title': 'A sales offer',
    'solutions-social-media.fromSections.offer.desc':
      'Share an offer with its name, its description and the link to book an appointment with you or to buy it in its store.',
    'solutions-social-media.fromSections.originLabel': 'Origin tracked',
    'solutions-social-media.fromSections.origin':
      'Every draft keeps where it came from, so your team knows whether a post started in the Creative Studio, the blog or an offer.',

    'solutions-social-media.review.eyebrow':
      'Daily review',
    'solutions-social-media.review.title':
      'We review your social accounts every day',
    'solutions-social-media.review.desc':
      'Find out early that a profile stopped working, went quiet or is badly linked from your site. We do not publish for you or create accounts.',
    'solutions-social-media.review.states.title':
      'Connected, posting and linked',
    'solutions-social-media.review.states.desc':
      'See the three answers for each site and profile. On some networks we cannot read what you post elsewhere, and we say so.',
    'solutions-social-media.review.fix.title':
      'The obvious gets fixed',
    'solutions-social-media.review.fix.desc':
      'On sites made with the platform, we add a missing link or repair one that opens the management screen. A link to another profile is never replaced.',
    'solutions-social-media.review.task.title':
      'The rest becomes a task',
    'solutions-social-media.review.task.desc':
      'One task per problem, with the steps. It closes by itself once solved. On sites that are not made with the platform, we create the task and change nothing.',

    'solutions-social-media.howItWorks.eyebrow': 'How it works',
    'solutions-social-media.howItWorks.lead': 'Four steps, from your profiles to the published post.',
    'solutions-social-media.howItWorks.aria': 'Publishing flow',
    'solutions-social-media.step.connect': 'Connect your profiles once',
    'solutions-social-media.step.draft': 'Write a post or create it from another section',
    'solutions-social-media.step.approve': 'Send it for approval if your team requires it',
    'solutions-social-media.step.publish': 'Schedule it and follow it on the calendar',

    'solutions-social-media.next.eyebrow': 'Next step',
    'solutions-social-media.next.title': 'Publish your first post',
    'solutions-social-media.next.desc':
      'Sign in, open Social media in your panel and connect your profiles. Each published post is paid from your workspace balance, and integrators can also create and schedule posts through the API.',
  },
  es: {
    'solutions-social-media.title': 'Redes sociales — Planifica, aprueba y publica desde tu panel | One Platform',
    'solutions-social-media.description':
      'Conecta tus perfiles una vez, programa publicaciones en un calendario, pásalas por aprobación y responde comentarios en un solo lugar. Convierte una pieza del Estudio creativo, un artículo del blog o una oferta de ventas en un borrador listo.',
    'solutions-social-media.jsonld.areaServed': 'Todo el mundo',

    'solutions-social-media.hero.badge': 'Redes sociales',
    'solutions-social-media.hero.headline': 'Planifica, aprueba y publica en tus redes desde el mismo panel.',
    'solutions-social-media.hero.subheadline':
      'Un administrador conecta tus perfiles una sola vez y el equipo publica desde el panel. Cada publicación puede pasar por aprobación antes de salir, y los comentarios llegan a una sola bandeja.',
    'solutions-social-media.hero.cta.primary': 'Empezar a publicar',
    'solutions-social-media.hero.cta.secondary': 'Ver cómo funciona',

    'solutions-social-media.whatYouGet.eyebrow': 'Qué obtienes',
    'solutions-social-media.whatYouGet.lead':
      'Un solo lugar para escribir, programar, aprobar y seguir tus publicaciones, dentro del mismo panel donde llevas el resto de tu negocio.',
    'solutions-social-media.feature.schedule.title': 'Calendario y programación',
    'solutions-social-media.feature.schedule.desc':
      'Escribe una publicación una vez para varios perfiles, elige cuándo sale y mira todo en un calendario. Puedes reprogramarla, publicarla ya o cancelarla antes de que salga.',
    'solutions-social-media.feature.approval.title': 'Aprobaciones',
    'solutions-social-media.feature.approval.desc':
      'Decide si las publicaciones necesitan aprobación y quién puede aprobar. Las pendientes esperan en una cola de revisión y se aprueban o se devuelven con un comentario.',
    'solutions-social-media.feature.inbox.title': 'Bandeja de comentarios',
    'solutions-social-media.feature.inbox.desc':
      'Los comentarios de tus publicaciones llegan a una sola bandeja, donde tu equipo los lee y responde sin abrir cada perfil.',

    'solutions-social-media.fromSections.eyebrow': 'Lleva tu contenido a redes',
    'solutions-social-media.fromSections.title': 'Lo que ya hiciste en otras partes del panel se vuelve una publicación',
    'solutions-social-media.fromSections.desc':
      'Convierte una pieza de tu Estudio creativo, un artículo del blog de tu sitio o una oferta de ventas en un borrador listo para programar. No se publica nada hasta que lo revises y crear el borrador no tiene costo.',
    'solutions-social-media.fromSections.studio.title': 'Una pieza del Estudio creativo',
    'solutions-social-media.fromSections.studio.desc':
      'Usa una imagen o un video de tu biblioteca como publicación, reel o historia, con la pieza ya adjunta.',
    'solutions-social-media.fromSections.blog.title': 'Un artículo del blog de tu sitio',
    'solutions-social-media.fromSections.blog.desc':
      'Recibe un borrador con un texto basado en el artículo, su enlace y su imagen, listo para ajustar antes de que salga.',
    'solutions-social-media.fromSections.offer.title': 'Una oferta de ventas',
    'solutions-social-media.fromSections.offer.desc':
      'Comparte una oferta con su nombre, su descripción y el enlace para agendar una cita contigo o comprarla en su tienda.',
    'solutions-social-media.fromSections.originLabel': 'Con su origen',
    'solutions-social-media.fromSections.origin':
      'Cada borrador guarda de dónde salió, así tu equipo sabe si una publicación nació en el Estudio creativo, en el blog o en una oferta.',

    'solutions-social-media.review.eyebrow':
      'Revisión diaria',
    'solutions-social-media.review.title':
      'Revisamos tus redes todos los días',
    'solutions-social-media.review.desc':
      'Entérate a tiempo de que un perfil dejó de funcionar, se quedó callado o está mal enlazado en tu sitio. No publicamos por ti ni creamos cuentas.',
    'solutions-social-media.review.states.title':
      'Conectadas, publicando y enlazadas',
    'solutions-social-media.review.states.desc':
      'Ves las tres respuestas por cada sitio y perfil. En algunas redes no podemos leer lo que publicas por fuera, y te lo decimos.',
    'solutions-social-media.review.fix.title':
      'Lo evidente se corrige solo',
    'solutions-social-media.review.fix.desc':
      'En los sitios hechos con la plataforma, agregamos el enlace que falta o arreglamos el que abre la pantalla de administración. Nunca cambiamos un enlace a otro perfil.',
    'solutions-social-media.review.task.title':
      'Lo demás es una tarea',
    'solutions-social-media.review.task.desc':
      'Una tarea por problema, con los pasos. Se cierra sola cuando queda resuelto. En los sitios que no están hechos con la plataforma, creamos la tarea y no cambiamos nada.',

    'solutions-social-media.howItWorks.eyebrow': 'Cómo funciona',
    'solutions-social-media.howItWorks.lead': 'Cuatro pasos, de tus perfiles a la publicación.',
    'solutions-social-media.howItWorks.aria': 'Flujo de una publicación',
    'solutions-social-media.step.connect': 'Conecta tus perfiles una sola vez',
    'solutions-social-media.step.draft': 'Escribe una publicación o créala desde otra sección',
    'solutions-social-media.step.approve': 'Envíala a aprobación si tu equipo lo pide',
    'solutions-social-media.step.publish': 'Prográmala y síguela en el calendario',

    'solutions-social-media.next.eyebrow': 'Siguiente paso',
    'solutions-social-media.next.title': 'Haz tu primera publicación',
    'solutions-social-media.next.desc':
      'Inicia sesión, abre Redes sociales en tu panel y conecta tus perfiles. Cada publicación que sale se paga con el saldo de tu espacio de trabajo, y los integradores también pueden crear y programar publicaciones por la API.',
  },
});
