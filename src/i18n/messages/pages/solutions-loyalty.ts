import { defineMessages } from '@i18n/ui';

/**
 * Loyalty solution page (epic vertical-lealtad, LEA-12).
 *
 * The page template carries NO literal copy: every string below is read by key,
 * because a tenant (and the platform itself in API mode) renders this page with
 * its own copy loaded through the API, and `t()` throws on a missing key.
 *
 * Wording rules: never name a provider or a vendor; no prices, no figures, no
 * "free" and no claims about results; describe only what the stamp card does
 * today (a card of stamps per visit or purchase, the reward is a single-use
 * coupon issued automatically). The route stays hidden until it is published in
 * the tenant's pages (an ops step), after the vertical is switched on.
 */
export default defineMessages({
  en: {
    'solutions-loyalty.title': 'Loyalty — A stamp card that rewards every return visit | One Platform',
    'solutions-loyalty.description':
      'Give your customers a stamp card: every visit or purchase adds a stamp, and a full card earns a single-use coupon automatically. For restaurants and stores, under your own brand.',
    'solutions-loyalty.jsonld.areaServed': 'Worldwide',

    'solutions-loyalty.hero.badge': 'Loyalty',
    'solutions-loyalty.hero.headline': 'A stamp card that fills itself. Customers come back for the reward.',
    'solutions-loyalty.hero.subheadline':
      'Add a stamp for each visit or purchase, and when the card is full your customer receives a single-use coupon automatically. You choose the goal, the minimum purchase and the reward.',
    'solutions-loyalty.hero.cta.primary': 'Set up my stamp card',
    'solutions-loyalty.hero.cta.secondary': 'See how it works',

    'solutions-loyalty.whatYouGet.eyebrow': 'What you get',
    'solutions-loyalty.whatYouGet.lead':
      'The paper stamp card, without the paper: it is counted for you and nobody loses it in a wallet.',
    'solutions-loyalty.feature.stamps.title': 'A stamp per visit or purchase',
    'solutions-loyalty.feature.stamps.desc':
      'Choose how many stamps complete a card and the minimum purchase that earns one. Each stamp is counted once, even if the same sale is reported twice.',
    'solutions-loyalty.feature.reward.title': 'The reward is a coupon, issued for you',
    'solutions-loyalty.feature.reward.desc':
      'When the card is complete, the customer gets a single-use coupon: a percentage or a fixed amount off, valid for the days you set.',
    'solutions-loyalty.feature.rules.title': 'Rules you control',
    'solutions-loyalty.feature.rules.desc':
      'Count at most one stamp per day, pause the program whenever you need to, and change the goal without starting over.',

    'solutions-loyalty.howItWorks.eyebrow': 'How it works',
    'solutions-loyalty.howItWorks.lead': 'Four steps, from the program to the reward.',
    'solutions-loyalty.howItWorks.aria': 'Loyalty flow',
    'solutions-loyalty.step.program': 'Set the goal, the minimum purchase and the reward',
    'solutions-loyalty.step.visit': 'Your customer visits or buys and gets a stamp',
    'solutions-loyalty.step.card': 'The card fills up, one stamp at a time',
    'solutions-loyalty.step.reward': 'A single-use coupon is issued and ready to redeem',

    'solutions-loyalty.guardrails.eyebrow': 'What you can set',
    'solutions-loyalty.guardrails.title': 'The card follows your rules',
    'solutions-loyalty.guardrails.desc':
      'A stamp only counts when the purchase meets what you defined, and the reward coupon works once.',
    'solutions-loyalty.guardrails.includedLabel': 'Included',
    'solutions-loyalty.guardrails.visits': 'Stamps for visits or purchases above a minimum you set',
    'solutions-loyalty.guardrails.daily': 'An optional limit of one stamp per customer per day',
    'solutions-loyalty.guardrails.expiry': 'A validity period for each reward coupon',
    'solutions-loyalty.guardrails.refund': 'A refunded purchase takes its stamp back',

    'solutions-loyalty.whoFor.eyebrow': 'Who it is for',
    'solutions-loyalty.whoFor.title': 'For restaurants and stores, under your brand',
    'solutions-loyalty.whoFor.desc':
      'Use it for the people who walk into your restaurant or shop and for the buyers of your online store. The card runs under your own brand, with your name and your colors.',
    'solutions-loyalty.whoFor.note':
      'You tell us who your customer is and when a visit or purchase happened; we count the stamps and issue the reward. Letting your customer know about their progress is up to you.',

    'solutions-loyalty.next.eyebrow': 'Next step',
    'solutions-loyalty.next.title': 'Set up your first stamp card',
    'solutions-loyalty.next.desc':
      'Sign in, open Loyalty from Coupons in your panel and create your program. Integrators can also manage it through the API.',
  },
  es: {
    'solutions-loyalty.title': 'Lealtad — Una tarjeta de sellos que premia cada regreso | One Platform',
    'solutions-loyalty.description':
      'Dale a tus clientes una tarjeta de sellos: cada visita o compra suma un sello y una tarjeta completa gana un cupón de un solo uso de forma automática. Para restaurantes y tiendas, con tu propia marca.',
    'solutions-loyalty.jsonld.areaServed': 'Todo el mundo',

    'solutions-loyalty.hero.badge': 'Lealtad',
    'solutions-loyalty.hero.headline': 'Una tarjeta de sellos que se llena sola. Tus clientes vuelven por el premio.',
    'solutions-loyalty.hero.subheadline':
      'Suma un sello por cada visita o compra y, cuando la tarjeta se completa, tu cliente recibe un cupón de un solo uso de forma automática. Tú eliges cuántos sellos, la compra mínima y el premio.',
    'solutions-loyalty.hero.cta.primary': 'Configurar mi tarjeta de sellos',
    'solutions-loyalty.hero.cta.secondary': 'Ver cómo funciona',

    'solutions-loyalty.whatYouGet.eyebrow': 'Qué obtienes',
    'solutions-loyalty.whatYouGet.lead':
      'La tarjeta de sellos de papel, sin el papel: se cuenta por ti y nadie la pierde en la billetera.',
    'solutions-loyalty.feature.stamps.title': 'Un sello por visita o compra',
    'solutions-loyalty.feature.stamps.desc':
      'Elige cuántos sellos completan una tarjeta y la compra mínima que da uno. Cada sello se cuenta una sola vez, aunque la misma venta se reporte dos veces.',
    'solutions-loyalty.feature.reward.title': 'El premio es un cupón, emitido por ti',
    'solutions-loyalty.feature.reward.desc':
      'Al completar la tarjeta, el cliente recibe un cupón de un solo uso: un porcentaje o un monto fijo de descuento, válido por los días que definas.',
    'solutions-loyalty.feature.rules.title': 'Reglas que tú controlas',
    'solutions-loyalty.feature.rules.desc':
      'Cuenta como máximo un sello por día, pausa el programa cuando lo necesites y cambia la cantidad de sellos sin empezar de cero.',

    'solutions-loyalty.howItWorks.eyebrow': 'Cómo funciona',
    'solutions-loyalty.howItWorks.lead': 'Cuatro pasos, del programa al premio.',
    'solutions-loyalty.howItWorks.aria': 'Flujo de lealtad',
    'solutions-loyalty.step.program': 'Define los sellos, la compra mínima y el premio',
    'solutions-loyalty.step.visit': 'Tu cliente visita o compra y recibe un sello',
    'solutions-loyalty.step.card': 'La tarjeta se llena, un sello a la vez',
    'solutions-loyalty.step.reward': 'Se emite un cupón de un solo uso listo para canjear',

    'solutions-loyalty.guardrails.eyebrow': 'Lo que puedes definir',
    'solutions-loyalty.guardrails.title': 'La tarjeta sigue tus reglas',
    'solutions-loyalty.guardrails.desc':
      'Un sello sólo cuenta cuando la compra cumple lo que definiste, y el cupón del premio sirve una sola vez.',
    'solutions-loyalty.guardrails.includedLabel': 'Incluido',
    'solutions-loyalty.guardrails.visits': 'Sellos por visitas o compras desde un mínimo que tú fijas',
    'solutions-loyalty.guardrails.daily': 'Un límite opcional de un sello por cliente por día',
    'solutions-loyalty.guardrails.expiry': 'Un periodo de validez para cada cupón de premio',
    'solutions-loyalty.guardrails.refund': 'Una compra reembolsada se lleva su sello',

    'solutions-loyalty.whoFor.eyebrow': 'Para quién es',
    'solutions-loyalty.whoFor.title': 'Para restaurantes y tiendas, con tu marca',
    'solutions-loyalty.whoFor.desc':
      'Úsala con quienes entran a tu restaurante o negocio y con los compradores de tu tienda en línea. La tarjeta funciona con tu propia marca, con tu nombre y tus colores.',
    'solutions-loyalty.whoFor.note':
      'Tú nos dices quién es tu cliente y cuándo ocurrió una visita o compra; nosotros contamos los sellos y emitimos el premio. Avisarle a tu cliente de su avance te corresponde a ti.',

    'solutions-loyalty.next.eyebrow': 'Siguiente paso',
    'solutions-loyalty.next.title': 'Configura tu primera tarjeta de sellos',
    'solutions-loyalty.next.desc':
      'Inicia sesión, abre Lealtad desde Cupones en tu panel y crea tu programa. Los integradores también pueden gestionarlo por API.',
  },
});
