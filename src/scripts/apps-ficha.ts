// Ficha de una app: demostración del lector y buscador de obras.
type Raiz = ParentNode
const $ = <T extends HTMLElement = HTMLElement>(s: string, r: Raiz = document): T => r.querySelector<T>(s)!
const $$ = <T extends HTMLElement = HTMLElement>(s: string, r: Raiz = document): T[] => [...r.querySelectorAll<T>(s)]

const lector = document.querySelector<HTMLElement>('.lector');
if (lector) {
  const libros: Record<string, { titulo: string; fondo: string; capitulo: string; texto: string }> = JSON.parse($('#muestras').textContent ?? '{}');
  const LETRAS = [14, 16, 18, 20, 22, 26, 30]; // los siete pasos de la app
  const VELOCIDADES = [0.75, 1, 1.25, 1.5, 2];
  const TOTAL = 60;
  let letra = 3, vel = 1, t = 0, reloj = 0;
  const tiempo = $<HTMLInputElement>('#d-tiempo');
  const play = $('#d-play');
  const mmss = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
  const pintar = () => {
    tiempo.value = String(t);
    tiempo.setAttribute('aria-valuetext', `${mmss(t)} de 1:00`);
    $('#d-ahora').textContent = mmss(t);
  };
  const sonar = (si: boolean) => {
    clearInterval(reloj);
    reloj = 0;
    if (si) {
      if (t >= TOTAL) t = 0;
      reloj = window.setInterval(() => {
        t = Math.min(TOTAL, t + 0.25 * VELOCIDADES[vel]);
        pintar();
        if (t >= TOTAL) sonar(false);
      }, 250);
    }
    play.classList.toggle('suena', si);
    play.setAttribute('aria-label', si ? 'Pausar' : 'Reproducir');
  };
  const modo = (m?: string) => {
    $$('.modo button', lector).forEach(b => b.setAttribute('aria-pressed', String(b.dataset.modo === m)));
    $('#d-leer').hidden = m !== 'leer';
    $('#d-escuchar').hidden = m === 'leer';
    $('#d-ajustes').hidden = m !== 'leer';
    if (m !== 'leer') ajustes(false); else sonar(false);
  };
  const ajustes = (si: boolean) => {
    $('#ajustes').hidden = !si;
    $('#d-ajustes').setAttribute('aria-expanded', String(si));
  };
  $$('.modo button', lector).forEach(b => b.addEventListener('click', () => modo(b.dataset.modo)));
  $('#d-ajustes').addEventListener('click', () => ajustes($('#ajustes').hidden));
  $$('[data-letra]').forEach(b => b.addEventListener('click', () => {
    letra += Number(b.dataset.letra);
    lector.style.setProperty('--letra', `${LETRAS[letra]}px`);
    $<HTMLButtonElement>('[data-letra="-1"]').disabled = letra === 0;
    $<HTMLButtonElement>('[data-letra="1"]').disabled = letra === LETRAS.length - 1;
  }));
  $$('[data-fondo]').forEach(b => b.addEventListener('click', () => {
    lector.dataset.tema = b.dataset.fondo;
    $$('[data-fondo]').forEach(x => x.setAttribute('aria-pressed', String(x === b)));
  }));
  play.addEventListener('click', () => sonar(!reloj));
  tiempo.addEventListener('input', () => { t = Number(tiempo.value); pintar(); });
  $$('[data-salto]').forEach(b => b.addEventListener('click', () => {
    t = Math.max(0, Math.min(TOTAL, t + Number(b.dataset.salto)));
    pintar();
  }));
  const velocidad = $('#d-vel');
  velocidad.addEventListener('click', () => {
    vel = (vel + 1) % VELOCIDADES.length;
    velocidad.textContent = `${VELOCIDADES[vel]}×`;
    velocidad.setAttribute('aria-label', `Velocidad: ${VELOCIDADES[vel]}×`);
  });
  const elegir = (radio: HTMLInputElement) => {
    const x = libros[radio.value];
    if (!x) return;
    $('#d-titulo').textContent = x.titulo;
    $('#d-capitulo').textContent = $('#d-capitulo2').textContent = x.capitulo;
    $('#d-texto').textContent = x.texto;
    $('#d-leer').scrollTop = 0;
    $('#d-cubierta').replaceChildren(radio.nextElementSibling!.cloneNode(true));
    $('#demo').style.setProperty('--libro', x.fondo);
    t = 0;
    sonar(false);
    pintar();
  };
  $$<HTMLInputElement>('input[name=libro]').forEach(r => {
    r.addEventListener('change', () => elegir(r));
    if (r.checked && r !== $('input[name=libro]')) elegir(r); // el navegador restauró otra opción
  });
  document.addEventListener('visibilitychange', () => { if (document.hidden) sonar(false); });
}

const buscar = document.querySelector<HTMLInputElement>('#buscar');
if (buscar) {
  const llano = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
  const filas = $$<HTMLTableRowElement>('tbody tr').map(tr => [tr, llano(`${tr.cells[0]?.textContent} ${tr.cells[1]?.textContent}`)] as const);
  const filtrar = () => {
    const palabras = llano(buscar.value).split(/\s+/).filter(Boolean);
    let n = 0;
    filas.forEach(([tr, texto]) => { tr.hidden = !palabras.every(p => texto.includes(p)); n += Number(!tr.hidden); });
    $('#hallados').textContent = n === 1 ? '1 obra' : `${n} obras`;
    $('.vacio').hidden = n > 0;
    $('table').hidden = n === 0;
  };
  buscar.addEventListener('input', filtrar);
  $('#limpiar').addEventListener('click', () => { buscar.value = ''; filtrar(); buscar.focus(); });
  filtrar();
}

export {}
