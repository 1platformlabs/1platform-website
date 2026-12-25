import { defineMessages } from '@i18n/ui';

/**
 * Advertising solution page.
 *
 * Two things this copy must not do, both measured against production:
 *
 *  - Name the advertising network. The persisted config value is neutral on
 *    purpose because `App.config` is served verbatim to tenant admins, so the
 *    brand would leak through the admin API. The site says "the brand your ads
 *    are published as", which is the register the server already uses.
 *  - Promise an instant refund. Closing "stops delivery and lowers the account
 *    spend cap, then waits: the remainder is returned once the network's spend
 *    figure stops moving (its metrics keep updating for days). Nothing is
 *    credited here."
 *
 * And the distinction from Ad Revenue Tracking is drawn on PREREQUISITES, not
 * on "spend versus earn". Both are "connect an account, watch the numbers";
 * what actually separates them is that revenue tracking needs a registered
 * site, and campaigns need balance plus the vertical switched on for the
 * workspace by platform staff.
 */
export default defineMessages({
  en: {
    'solutions-ads.title': 'Advertising Campaigns — Run Paid Ads From Your Balance | One Platform',
    'solutions-ads.description':
      'Get people to message you on WhatsApp: build a campaign with several ads, set a daily budget from your workspace balance, and get back whatever was not spent when it closes.',
    'solutions-ads.jsonld.areaServed': 'Worldwide',

    'solutions-ads.hero.headline': 'Advertise from the balance you already have',
    'solutions-ads.hero.subheadline':
      'Run campaigns that start WhatsApp conversations, with several ads each and a daily budget taken from your workspace balance. Read the results ad by ad in the same dashboard you invoice from. What you do not spend comes back.',
    'solutions-ads.hero.badge': 'Advertising Campaigns',
    'solutions-ads.hero.cta.secondary': 'See Pricing',

    'solutions-ads.whatYouGet.eyebrow': 'What you get',
    'solutions-ads.whatYouGet.lead':
      'Everything between deciding to advertise and seeing what it did.',

    'solutions-ads.feature.connect.title': 'Connect your brand',
    'solutions-ads.feature.connect.desc':
      'Authorise the brand your ads are published as. You choose which one, you grant the access, and you can disconnect it whenever you want.',
    'solutions-ads.feature.build.title': 'Build the campaign',
    'solutions-ads.feature.build.desc':
      'Pick the WhatsApp conversations objective, write several ads for the same campaign, each with its own image, and keep it as a draft until it reads the way you want.',
    'solutions-ads.feature.fund.title': 'Fund it from your balance',
    'solutions-ads.feature.fund.desc':
      'Set a daily budget backed by the workspace balance. If the balance no longer covers it, the campaign pauses by itself, and funding is protected against double charges, so a retry on a slow connection cannot debit you twice.',
    'solutions-ads.feature.results.title': 'Read the results',
    'solutions-ads.feature.results.desc':
      'Spend, conversations and cost per conversation come back ad by ad, with the age of the data attached, so you know which ad works and how fresh the figure is.',

    'solutions-ads.balance.eyebrow': 'Where the money comes from',
    'solutions-ads.balance.title': 'Your balance, not a second card',
    'solutions-ads.balance.desc':
      'A campaign is funded from the same workspace balance you use for the rest of the platform. There is no separate billing relationship to set up and no second invoice to reconcile.',
    'solutions-ads.balance.settlement':
      'When you close a campaign, delivery stops and the spend ceiling comes down straight away. The unspent remainder is returned once the reported spend settles, which is not the same instant: those figures keep moving for days after a campaign ends, and paying the difference back early would mean paying it twice.',
    'solutions-ads.balance.limits':
      'The funding range, the campaign quota and the settlement window that apply are the ones set for your workspace, and the platform reports them to you rather than hiding them in a form.',

    'solutions-ads.search.eyebrow': 'Search ads',
    'solutions-ads.search.title': 'Ads in the search engine',
    'solutions-ads.search.desc':
      'Show a text ad when someone searches for what you sell. You choose the keywords, write the ad and set a daily budget and a total cap; the campaign runs on your own ad account.',
    'solutions-ads.search.own':
      'Your own account, no prepaid funding. The search network bills your ad account directly, so nothing is taken from your workspace balance and there is nothing to be returned afterwards.',
    'solutions-ads.search.keywords':
      'Results per keyword. See the impressions, clicks, cost and conversions of each search term you bid on, with the age of the data attached.',
    'solutions-ads.search.admin':
      'Linked by an administrator of the workspace, with their own authorisation. A workspace has one search account, and it can be unlinked whenever nothing is left unsettled on it.',
    'solutions-ads.search.acceptableUse':
      'Used only for the campaigns you ask for. The linked account is used to create, run and report your search campaigns and nothing else, and campaigns that promote intimate images of anyone without their consent are not allowed.',

    'solutions-ads.vsRevenue.eyebrow': 'Not the same thing',
    'solutions-ads.vsRevenue.title': 'This is not ad revenue tracking',
    'solutions-ads.vsRevenue.desc':
      'The platform already offers ad revenue tracking, and the two look alike from a distance: both connect an account and show you numbers. The difference is what each one needs before it can do anything at all.',
    'solutions-ads.vsRevenue.thisOne':
      'Campaigns need a balance to spend and the capability switched on for your workspace by our team. It is opt-in, and money leaves.',
    'solutions-ads.vsRevenue.otherOne':
      'Revenue tracking needs a site you have already registered on the platform, and reports what that site earned. Nothing is spent and nothing is opted into.',
    'solutions-ads.vsRevenue.linkCue': 'See ad revenue tracking',

    'solutions-ads.availability.eyebrow': 'Availability',
    'solutions-ads.availability.title': 'Switched on per workspace',
    'solutions-ads.availability.desc':
      'Advertising does not arrive turned on with a new account. Our team enables it for a workspace, which is why you will not find it in the dashboard until it has been. If you want it, ask and we will turn it on.',
    'solutions-ads.availability.note':
      'Enabling is per workspace, not per account. If you run more than one, switching it on for one leaves the others as they were.',

    'solutions-ads.whatItReplaces.eyebrow': 'What it replaces',
    'solutions-ads.whatItReplaces.lead': 'The detour advertising usually takes.',
    'solutions-ads.compare.billing.without': 'A second billing relationship, with its own card and invoice',
    'solutions-ads.compare.billing.with': 'Budget taken from the balance you already fund',
    'solutions-ads.compare.retry.without': 'A retry on a slow connection charging the budget twice',
    'solutions-ads.compare.retry.with': 'Funding that recognises the same intent and charges once',
    'solutions-ads.compare.leftover.without': 'Whatever you did not spend left sitting somewhere else',
    'solutions-ads.compare.leftover.with': 'The remainder returned to your balance after settlement',
    'solutions-ads.compare.reporting.without': 'Numbers copied between one console and your books',
    'solutions-ads.compare.reporting.with': 'Spend and results beside the rest of your account',

    'solutions-ads.howItWorks.eyebrow': 'How it works',
    'solutions-ads.howItWorks.lead': 'Draft, publish, pause, close.',
    'solutions-ads.howItWorks.aria': 'Campaign lifecycle',
    'solutions-ads.step.connect': 'Connect the brand',
    'solutions-ads.step.draft': 'Draft the ads',
    'solutions-ads.step.fund': 'Set the daily budget',
    'solutions-ads.step.publish': 'Publish it',
    'solutions-ads.step.close': 'Close and settle',

    'solutions-ads.related.eyebrow': 'Related',
    'solutions-ads.related.lead': 'What advertising usually sits next to.',
    'solutions-ads.related.content.title': 'AI Content',
    'solutions-ads.related.content.desc':
      'Write what the campaign points at before you pay to send people to it.',
    'solutions-ads.related.payments.desc':
      'Fund the balance a campaign spends from, and invoice what the campaign sells.',
    'solutions-ads.related.developers.title': 'For developers',
    'solutions-ads.related.developers.desc':
      'The advertising reference, plus ad revenue tracking, in the API documentation.',

    'solutions-ads.next.eyebrow': 'Next step',
    'solutions-ads.next.title': 'Ask us to switch it on',
    'solutions-ads.next.desc':
      'Advertising is enabled per workspace. Tell us which one, and it appears in your dashboard alongside everything else.',
    'solutions-ads.next.linkCue': 'Read the advertising reference',
    'solutions-ads.next.actions.contact': 'Let’s Talk',
  },

  es: {
    'solutions-ads.title': 'Campañas publicitarias — Anúnciate con tu saldo | One Platform',
    'solutions-ads.description':
      'Consigue que te escriban por WhatsApp: arma una campaña con varios anuncios, define un presupuesto diario con el saldo de tu espacio de trabajo y recupera lo que no se gastó cuando cierra.',
    'solutions-ads.jsonld.areaServed': 'Global',

    'solutions-ads.hero.headline': 'Anúnciate con el saldo que ya tienes',
    'solutions-ads.hero.subheadline':
      'Lanza campañas que abren conversaciones por WhatsApp, con varios anuncios cada una y un presupuesto diario tomado del saldo de tu espacio de trabajo. Lee los resultados anuncio por anuncio en el mismo panel desde el que facturas. Lo que no gastas vuelve.',
    'solutions-ads.hero.badge': 'Campañas publicitarias',
    'solutions-ads.hero.cta.secondary': 'Ver precios',

    'solutions-ads.whatYouGet.eyebrow': 'Qué obtienes',
    'solutions-ads.whatYouGet.lead':
      'Todo lo que hay entre decidir anunciarte y ver qué resultó.',

    'solutions-ads.feature.connect.title': 'Conecta tu marca',
    'solutions-ads.feature.connect.desc':
      'Autoriza la marca con la que se publican tus anuncios. Tú eliges cuál, tú otorgas el acceso, y puedes desconectarla cuando quieras.',
    'solutions-ads.feature.build.title': 'Arma la campaña',
    'solutions-ads.feature.build.desc':
      'Elige el objetivo de conversaciones por WhatsApp, escribe varios anuncios para la misma campaña, cada uno con su imagen, y déjala como borrador hasta que diga lo que quieres decir.',
    'solutions-ads.feature.fund.title': 'Fondéala con tu saldo',
    'solutions-ads.feature.fund.desc':
      'Define un presupuesto diario respaldado por el saldo del espacio de trabajo. Si el saldo deja de cubrirlo, la campaña se pausa sola, y el fondeo está protegido contra cobros dobles, así que un reintento en una conexión lenta no puede debitarte dos veces.',
    'solutions-ads.feature.results.title': 'Lee los resultados',
    'solutions-ads.feature.results.desc':
      'El gasto, las conversaciones y el costo por conversación vuelven anuncio por anuncio, con la antigüedad del dato incluida, para que sepas cuál anuncio funciona y qué tan fresca es la cifra.',

    'solutions-ads.balance.eyebrow': 'De dónde sale el dinero',
    'solutions-ads.balance.title': 'Tu saldo, no una segunda tarjeta',
    'solutions-ads.balance.desc':
      'Una campaña se fondea con el mismo saldo del espacio de trabajo que usas para el resto de la plataforma. No hay una relación de cobro aparte que dar de alta ni una segunda factura que conciliar.',
    'solutions-ads.balance.settlement':
      'Cuando cierras una campaña, la entrega se detiene y el tope de gasto baja de inmediato. El remanente no gastado se devuelve una vez que el gasto reportado se concilia, que no es el mismo instante: esas cifras se siguen moviendo durante días después de que una campaña termina, y devolver la diferencia antes significaría devolverla dos veces.',
    'solutions-ads.balance.limits':
      'El rango de fondeo, el cupo de campañas y la ventana de conciliación que aplican son los definidos para tu espacio de trabajo, y la plataforma te los informa en vez de esconderlos dentro de un formulario.',

    'solutions-ads.search.eyebrow': 'Anuncios en el buscador',
    'solutions-ads.search.title': 'Anuncios en el buscador',
    'solutions-ads.search.desc':
      'Muestra un anuncio de texto cuando alguien busca lo que vendes. Tú eliges las palabras clave, escribes el anuncio y fijas un presupuesto diario y un tope total; la campaña corre en tu propia cuenta de anuncios.',
    'solutions-ads.search.own':
      'Tu cuenta propia, sin fondeo previo. La red de búsqueda le cobra directamente a tu cuenta de anuncios, así que no se descuenta nada del saldo de tu espacio de trabajo y no hay nada que devolver después.',
    'solutions-ads.search.keywords':
      'Resultados por palabra clave. Mira las impresiones, los clics, el costo y las conversiones de cada búsqueda por la que pujas, con la antigüedad del dato incluida.',
    'solutions-ads.search.admin':
      'La vincula un administrador del espacio de trabajo, con su propia autorización. Un espacio tiene una cuenta de búsqueda y se puede desvincular cuando no queda nada sin liquidar en ella.',
    'solutions-ads.search.acceptableUse':
      'Sólo para las campañas que pides. La cuenta vinculada se usa para crear, publicar e informar tus campañas de búsqueda y para nada más, y no se permiten campañas que promocionen imágenes íntimas de nadie sin su consentimiento.',

    'solutions-ads.vsRevenue.eyebrow': 'No es lo mismo',
    'solutions-ads.vsRevenue.title': 'Esto no es seguimiento de ingresos publicitarios',
    'solutions-ads.vsRevenue.desc':
      'La plataforma ya ofrece seguimiento de ingresos publicitarios, y de lejos los dos se parecen: los dos conectan una cuenta y te muestran números. La diferencia es qué necesita cada uno antes de poder hacer nada.',
    'solutions-ads.vsRevenue.thisOne':
      'Las campañas necesitan saldo para gastar y que nuestro equipo habilite la capacidad para tu espacio de trabajo. Es a pedido, y el dinero sale.',
    'solutions-ads.vsRevenue.otherOne':
      'El seguimiento de ingresos necesita un sitio que ya diste de alta en la plataforma, e informa lo que ese sitio ganó. No se gasta nada y no hay nada que pedir.',
    'solutions-ads.vsRevenue.linkCue': 'Ver seguimiento de ingresos publicitarios',

    'solutions-ads.availability.eyebrow': 'Disponibilidad',
    'solutions-ads.availability.title': 'Se habilita por espacio de trabajo',
    'solutions-ads.availability.desc':
      'La publicidad no llega encendida con una cuenta nueva. Nuestro equipo la habilita para un espacio de trabajo, y por eso no la encontrarás en el panel hasta que lo haya hecho. Si la quieres, pídela y la encendemos.',
    'solutions-ads.availability.note':
      'La habilitación es por espacio de trabajo, no por cuenta. Si manejas más de uno, encenderla en uno deja a los demás como estaban.',

    'solutions-ads.whatItReplaces.eyebrow': 'Qué reemplaza',
    'solutions-ads.whatItReplaces.lead': 'El rodeo que suele dar la publicidad.',
    'solutions-ads.compare.billing.without': 'Una segunda relación de cobro, con su tarjeta y su factura',
    'solutions-ads.compare.billing.with': 'Presupuesto tomado del saldo que ya fondeas',
    'solutions-ads.compare.retry.without': 'Un reintento en una conexión lenta cobrando el presupuesto dos veces',
    'solutions-ads.compare.retry.with': 'Un fondeo que reconoce la misma intención y cobra una vez',
    'solutions-ads.compare.leftover.without': 'Lo que no gastaste quedando parado en otro lado',
    'solutions-ads.compare.leftover.with': 'El remanente devuelto a tu saldo tras la conciliación',
    'solutions-ads.compare.reporting.without': 'Números copiados entre una consola ajena y tus libros',
    'solutions-ads.compare.reporting.with': 'Gasto y resultados junto al resto de tu cuenta',

    'solutions-ads.howItWorks.eyebrow': 'Cómo funciona',
    'solutions-ads.howItWorks.lead': 'Borrador, publicación, pausa, cierre.',
    'solutions-ads.howItWorks.aria': 'Ciclo de vida de una campaña',
    'solutions-ads.step.connect': 'Conecta la marca',
    'solutions-ads.step.draft': 'Arma los anuncios',
    'solutions-ads.step.fund': 'Define el presupuesto diario',
    'solutions-ads.step.publish': 'Publícala',
    'solutions-ads.step.close': 'Cierra y concilia',

    'solutions-ads.related.eyebrow': 'Relacionado',
    'solutions-ads.related.lead': 'Junto a qué suele ir la publicidad.',
    'solutions-ads.related.content.title': 'Contenido con IA',
    'solutions-ads.related.content.desc':
      'Escribe aquello a lo que apunta la campaña antes de pagar por mandarle gente.',
    'solutions-ads.related.payments.desc':
      'Fondea el saldo del que gasta una campaña, y factura lo que esa campaña vende.',
    'solutions-ads.related.developers.title': 'Para desarrolladores',
    'solutions-ads.related.developers.desc':
      'La referencia de publicidad, y también la de ingresos publicitarios, en la documentación de la API.',

    'solutions-ads.next.eyebrow': 'Siguiente paso',
    'solutions-ads.next.title': 'Pídenos que la encendamos',
    'solutions-ads.next.desc':
      'La publicidad se habilita por espacio de trabajo. Dinos cuál, y aparece en tu panel junto a todo lo demás.',
    'solutions-ads.next.linkCue': 'Leer la referencia de publicidad',
    'solutions-ads.next.actions.contact': 'Hablemos',
  },
});
