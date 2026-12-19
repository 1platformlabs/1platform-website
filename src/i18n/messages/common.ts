import { defineMessages } from '@i18n/ui';

/**
 * Shell copy: header, footer, layouts and the shared components.
 *
 * Terminology follows the vocabulary already in use on developer.1platform.pro,
 * which is Spanish-only and which a visitor experiences as the same product:
 * contenido, dominios, saldo, facturación, tienda, panel, funciones, precios,
 * soluciones. Where that site and this one name the same thing, they now name
 * it with the same word.
 *
 * One thing deliberately stays in English in both trees because it is brand,
 * not copy: the product name "One Platform". The slogan ("One platform. Every
 * solution.") lives with the home copy (`pages/home.ts`), where the section
 * that carries it is.
 */
export default defineMessages({
  en: {
    // — Header ————————————————————————————————————————————————
    'nav.solutions': 'Solutions',
    'nav.pricing': 'Pricing',
    'nav.docs': 'Docs',
    'nav.blog': 'Blog',
    'nav.aria.main': 'Main navigation',
    'nav.aria.toggleMenu': 'Open or close the menu',

    'nav.solutions.onlineStore': 'Online Store',
    'nav.solutions.content': 'Website & Content',
    'nav.solutions.deliveries': 'Deliveries',
    'nav.solutions.reviewPlates': 'Review plates',
    'nav.solutions.prospecting': 'Prospecting',
    'nav.solutions.coupons': 'Coupons',
    'nav.solutions.knowledgeBase': 'Knowledge base',
    'nav.solutions.socialMedia': 'Social media',
    'nav.solutions.contentSites': 'Content sites',
    'nav.solutions.ads': 'Advertising',
    'nav.solutions.whitelabel': 'Whitelabel Dashboard',
    'nav.solutions.payments': 'Payments & Invoicing',
    'nav.solutions.viewAll': 'View all solutions',

    'cta.getStarted': 'Go to your panel',
    'cta.signIn': 'Sign In',
    'cta.launchStore': 'Launch Your Store',
    'cta.viewDocs': 'Read API Docs',

    // — Announcement bar ————————————————————————————————————————
    'announcement.aria': 'Latest update',
    'announcement.cta': 'See what changed',

    // — Footer ————————————————————————————————————————————————
    // `footer.cta.body` is still read by /solutions/; the footer itself no
    // longer carries a closing CTA (LMW-10).
    'footer.cta.body':
      'Start with one platform. Sell online, issue invoices, and publish content — from one dashboard, one API, one bill.',
    'footer.col.product': 'Product',
    'footer.col.resources': 'Resources',
    'footer.col.company': 'Company',
    'footer.link.forAgencies': 'For Agencies',
    'footer.link.forDevelopers': 'For Developers',
    'footer.link.allSolutions': 'All Solutions',
    'footer.link.documentation': 'Documentation',
    'footer.link.apiReference': 'API Reference',
    'footer.link.codeExamples': 'Code Examples',
    'footer.link.changelog': 'Changelog',
    'footer.link.about': 'About',
    'footer.link.terms': 'Terms of Service',
    'footer.link.privacy': 'Privacy Policy',
    'footer.link.cookiePreferences': 'Cookie preferences',
    'footer.copyright': '© {year} 1Platform Labs. All rights reserved.',

    // — Layout chrome —————————————————————————————————————————
    'layout.skipToContent': 'Skip to main content',
    'layout.logoLabel': 'One Platform Home',
    'layout.rssTitle': 'One Platform Blog',

    // — Shared components —————————————————————————————————————
    'check.yes': 'Yes',
    'check.no': 'No',
    'breadcrumb.aria': 'Breadcrumb',
    'breadcrumb.home': 'Home',
    'toc.title': 'On this page',
    'toc.aria': 'Table of contents',
    'related.title': 'Keep reading',
    'share.label': 'Share',
    'share.x': 'Share on X (Twitter)',
    'share.linkedin': 'Share on LinkedIn',
    'share.copyLink': 'Copy link',
    'share.copied': 'Link copied',
    'share.copyFailed': 'Could not copy the link',
    // Three jobs, three keys. The visible label is deliberately terser than the
    // accessible name — collapsing them onto one key renamed the button AND
    // shortened its accessible name, which is an accessibility regression
    // wearing a rename's clothes.
    'code.copy': 'Copy',
    'code.copyAria': 'Copy code to clipboard',
    'code.copied': 'Copied!',
    'code.copyFailed': 'Failed',

    // — Legal document set —————————————————————————————————————
    'legal.eyebrow': 'Legal',
    'legal.lastUpdated': 'Last updated',
    'legal.docsAria': 'Legal documents',
    'legal.doc.terms': 'Terms of Service',
    'legal.doc.privacy': 'Privacy Policy',
    'legal.doc.cookies': 'Cookie Policy',

    // — Language switcher —————————————————————————————————————
    'lang.label': 'Language',
    'lang.aria.current': 'Language: {language}',
    'lang.aria.switchTo': 'View this page in {language}',
    'lang.unavailable': 'Not available in {language}',

    // — The organisation behind the site ——————————————————————
    // The LEGAL entity, which is not the brand: "One Platform" is what the site
    // calls itself, "1Platform Labs" is who signs the terms. It lives here as
    // copy rather than as a manifest field because that is what it is — a
    // rendered string, in the tenant's own language, that a tenant sets for
    // itself. It was six hardcoded literals inside JSON-LD blocks before this
    // key existed, and a grep for the brand did not find them all.
    'org.legalName': '1Platform Labs',
  },
  es: {
    // — Cabecera ——————————————————————————————————————————————
    'nav.solutions': 'Soluciones',
    'nav.pricing': 'Precios',
    'nav.docs': 'Docs',
    'nav.blog': 'Blog',
    'nav.aria.main': 'Navegación principal',
    'nav.aria.toggleMenu': 'Abrir o cerrar el menú',

    'nav.solutions.onlineStore': 'Tienda online',
    'nav.solutions.content': 'Sitio web y contenido',
    'nav.solutions.deliveries': 'Envíos',
    'nav.solutions.reviewPlates': 'Placas de reseñas',
    'nav.solutions.prospecting': 'Prospección',
    'nav.solutions.coupons': 'Cupones',
    'nav.solutions.knowledgeBase': 'Base de conocimiento',
    'nav.solutions.socialMedia': 'Redes sociales',
    'nav.solutions.contentSites': 'Sitios de contenido',
    'nav.solutions.ads': 'Publicidad',
    'nav.solutions.whitelabel': 'Panel de marca blanca',
    'nav.solutions.payments': 'Pagos y facturación',
    'nav.solutions.viewAll': 'Ver todas las soluciones',

    'cta.getStarted': 'Ir a tu panel',
    'cta.signIn': 'Iniciar sesión',
    'cta.launchStore': 'Lanza tu tienda',
    'cta.viewDocs': 'Ver documentación de la API',

    // — Barra de novedades ————————————————————————————————————
    'announcement.aria': 'Última novedad',
    'announcement.cta': 'Ver qué cambió',

    // — Pie de página —————————————————————————————————————————
    'footer.cta.body':
      'Empieza con una sola plataforma. Vende por internet, emite facturas y publica contenido — desde un panel, una API y una sola factura.',
    'footer.col.product': 'Producto',
    'footer.col.resources': 'Recursos',
    'footer.col.company': 'Empresa',
    'footer.link.forAgencies': 'Para agencias',
    'footer.link.forDevelopers': 'Para desarrolladores',
    'footer.link.allSolutions': 'Todas las soluciones',
    'footer.link.documentation': 'Documentación',
    'footer.link.apiReference': 'Referencia de la API',
    'footer.link.codeExamples': 'Ejemplos de código',
    'footer.link.changelog': 'Novedades',
    'footer.link.about': 'Nosotros',
    'footer.link.terms': 'Términos del servicio',
    'footer.link.privacy': 'Política de privacidad',
    'footer.link.cookiePreferences': 'Preferencias de cookies',
    'footer.copyright': '© {year} 1Platform Labs. Todos los derechos reservados.',

    // — Estructura de la página ———————————————————————————————
    'layout.skipToContent': 'Saltar al contenido principal',
    'layout.logoLabel': 'Inicio de One Platform',
    'layout.rssTitle': 'Blog de One Platform',

    // — Componentes compartidos ———————————————————————————————
    'check.yes': 'Sí',
    'check.no': 'No',
    'breadcrumb.aria': 'Ruta de navegación',
    'breadcrumb.home': 'Inicio',
    'toc.title': 'En esta página',
    'toc.aria': 'Índice de contenidos',
    'related.title': 'Sigue leyendo',
    'share.label': 'Compartir',
    'share.x': 'Compartir en X (Twitter)',
    'share.linkedin': 'Compartir en LinkedIn',
    'share.copyLink': 'Copiar enlace',
    'share.copied': 'Enlace copiado',
    'share.copyFailed': 'No se pudo copiar el enlace',
    'code.copy': 'Copiar',
    'code.copyAria': 'Copiar el código al portapapeles',
    'code.copied': '¡Copiado!',
    'code.copyFailed': 'Error',

    // — Conjunto de documentos legales —————————————————————————
    'legal.eyebrow': 'Legal',
    'legal.lastUpdated': 'Última actualización',
    'legal.docsAria': 'Documentos legales',
    'legal.doc.terms': 'Términos del servicio',
    'legal.doc.privacy': 'Política de privacidad',
    'legal.doc.cookies': 'Política de cookies',

    // — Selector de idioma ————————————————————————————————————
    'lang.label': 'Idioma',
    'lang.aria.current': 'Idioma: {language}',
    'lang.aria.switchTo': 'Ver esta página en {language}',
    'lang.unavailable': 'No disponible en {language}',

    // — La organización detrás del sitio ——————————————————————
    'org.legalName': '1Platform Labs',
  },
});
