// Marco común: menú, sección activa, filtro del catálogo y propuesta de venta.
type Raiz = ParentNode
const $ = <T extends HTMLElement = HTMLElement>(s: string, r: Raiz = document): T => r.querySelector<T>(s)!
const $$ = <T extends HTMLElement = HTMLElement>(s: string, r: Raiz = document): T[] => [...r.querySelectorAll<T>(s)]

const menu = $('.menu');
const nav = $('#nav');
const abrir = (si: boolean) => {
  menu.setAttribute('aria-expanded', String(si));
  nav.classList.toggle('open', si);
};
menu.addEventListener('click', () => abrir(!nav.classList.contains('open')));
document.addEventListener('click', ev => { if (!menu.contains(ev.target as Node)) abrir(false); });
document.addEventListener('focusin', ev => { if (!(ev.target as Element).closest('.top')) abrir(false); });
document.addEventListener('keydown', ev => {
  if (ev.key === 'Escape' && nav.classList.contains('open')) { abrir(false); menu.focus(); }
});
matchMedia('(max-width: 860px)').addEventListener('change', () => abrir(false));

// Enlace activo: la última sección cuyo inicio pasó bajo la cabecera.
const aqui = $$<HTMLAnchorElement>('a:not(.cta)', nav).filter(a => a.pathname === location.pathname);
const secciones = aqui.flatMap(a => { const s = a.hash ? document.querySelector(a.hash) : null; return s ? [[a, s] as const] : []; });
aqui.filter(a => !a.hash).forEach(a => a.setAttribute('aria-current', 'page'));
if (secciones.length) {
  let espera = 0;
  const marcar = () => {
    espera = 0;
    const y = innerHeight * 0.4;
    const activa = secciones.filter(([, s]) => {
      const r = s.getBoundingClientRect();
      return r.top <= y && r.bottom > 100;
    }).pop();
    secciones.forEach(([a]) => activa?.[0] === a ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current'));
  };
  addEventListener('scroll', () => { espera ||= requestAnimationFrame(marcar); }, { passive: true });
  marcar();
}

const filtros = $$('[data-filtro]');
filtros.forEach(boton => boton.addEventListener('click', () => {
  const cat = boton.dataset.filtro;
  const apps = $$('[data-categoria]');
  filtros.forEach(b => b.setAttribute('aria-pressed', String(b === boton)));
  apps.forEach(a => { a.hidden = Boolean(cat) && a.dataset.categoria !== cat; });
  $('.catalogo').classList.toggle('filtrado', Boolean(cat));
  const n = apps.filter(a => !a.hidden).length;
  $('.cuenta').textContent = n === 1 ? '1 app' : `${n} apps`;
}));

const cajon = document.querySelector<HTMLDialogElement>('.cajon');
if (cajon) {
  const form = $<HTMLFormElement>('form', cajon);
  const app = $<HTMLInputElement>('#f-app');
  const borrador = $<HTMLTextAreaElement>('#draft');
  const aviso = $('[role=status]', cajon);
  const error = $('#e-app');
  const invalido = (si: boolean) => { app.setAttribute('aria-invalid', String(si)); error.hidden = !si; };
  const redactar = () => {
    const v: Record<string, string> = Object.fromEntries([...new FormData(form)].map(([k, x]) => [k, String(x).trim().replace(/\.$/, '')]));
    const datos = [['Para qué sirve', v.uso], ['Personas al mes', v.gente], ['Ingresos al mes', v.ingreso], ['Por qué la vendo', v.motivo]];
    borrador.value = [`Hola, quiero vender mi app${v.app ? ` ${v.app}` : ''}.\n`,
      ...datos.filter(([, x]) => x).map(([k, x]) => `${k}: ${x}.`)].join('\n').trim();
  };
  redactar();
  form.addEventListener('input', () => { redactar(); aviso.textContent = ''; if (app.value.trim()) invalido(false); });
  $('#pitch').addEventListener('click', () => cajon.showModal());
  $('.close', cajon).addEventListener('click', () => cajon.close());
  cajon.addEventListener('click', ev => { if (ev.target === cajon) cajon.close(); });
  cajon.addEventListener('close', () => { aviso.textContent = ''; invalido(false); });
  form.addEventListener('submit', async ev => {
    ev.preventDefault();
    if (!app.value.trim()) { invalido(true); app.focus(); return; }
    try {
      await navigator.clipboard.writeText(borrador.value);
      aviso.textContent = 'Mensaje copiado.';
    } catch {
      borrador.focus();
      borrador.select();
      aviso.textContent = 'El mensaje quedó seleccionado. Cópialo desde tu dispositivo.';
    }
  });
}

export {}
