/** Invented listings for the directory specs. No real business, phone or address. */
import type { FakeDirectory, FakeListing } from './fake-modules';

const JALISCO = { slug: 'jalisco', name: 'Jalisco' };
const GUADALAJARA = { slug: 'guadalajara', name: 'Guadalajara' };
const CHECKED = '2026-12-10';
const WEEK = ['mon', 'tue', 'wed', 'thu', 'fri'];

/** Everything filled in. */
export function completeListing(slug: string, name: string, extra: Partial<FakeListing> = {}): FakeListing {
  return {
    slug, name, state: JALISCO, city: GUADALAJARA, categories: ['dentales'],
    address: 'Av. Ejemplo 123, Col. Centro', lat: null, lng: null,
    phones: ['+523312345678'], whatsapp: '+523387654321', website: 'https://www.consultorio.example/',
    hours: [
      { label: null, days: WEEK, opens: '09:00', closes: '14:00', all_day: false },
      { label: null, days: WEEK, opens: '16:00', closes: '19:00', all_day: false },
      { label: null, days: ['sat'], opens: '09:00', closes: '13:00', all_day: false },
      { label: 'Urgencias', days: ['sat', 'sun'], opens: null, closes: null, all_day: true },
    ],
    description: 'Consulta general y atención infantil.',
    attributes: { seguros: ['Aseguradora Uno', 'Aseguradora Dos'], estacionamiento: false },
    faq: [{ question: '¿Necesito cita?', answer: 'Sí. Llama antes de ir.' }],
    facts: {
      address: { source_id: 'registro', checked_at: CHECKED }, phones: { source_id: 'registro', checked_at: CHECKED },
      location: { source_id: 'registro', checked_at: CHECKED }, hours: { source_id: 'sitio-oficial', checked_at: '2026-12-12' }, 'field:seguros': { source_id: 'sitio-oficial', checked_at: '2026-12-12' },
    },
    quality: 'complete', status: 'published', updated_at: '2026-12-12T15:00:00+00:00',
    ...extra,
  };
}

/** Only a name, a place and a phone. */
export const partialListing = (slug: string, name: string, extra: Partial<FakeListing> = {}): FakeListing =>
  completeListing(slug, name, { address: null, whatsapp: null, website: null, hours: [], description: null, attributes: {}, faq: [], facts: {}, quality: 'partial', ...extra });

export const basicListing = (slug: string, name: string, extra: Partial<FakeListing> = {}): FakeListing =>
  partialListing(slug, name, { phones: [], categories: [], quality: 'basic', ...extra });

export function directory(listings: FakeListing[], extra: Partial<FakeDirectory> = {}): FakeDirectory {
  return {
    base: 'clinicas', singular: 'clínica', plural: 'clínicas', schema_type: 'MedicalClinic',
    fields: [
      { key: 'seguros', label: 'Seguros aceptados', type: 'list' },
      { key: 'estacionamiento', label: 'Estacionamiento', type: 'boolean' },
      { key: 'idiomas', label: 'Idiomas', type: 'text' },
    ],
    categories: [{ id: 'dentales', name: 'Clínicas dentales' }, { id: 'cardiologia', name: 'Cardiología' }, { id: 'sin-fichas', name: 'Sin fichas' }],
    sources: [
      { id: 'registro', name: 'Registro público de ejemplo', url: 'https://registro.example/', note: 'Datos transformados por este sitio.' },
      { id: 'sitio-oficial', name: 'Sitio oficial del negocio', url: null, note: null },
    ],
    listings, reads: [], reports: [], ...extra,
  };
}

const ZAPOPAN = { slug: 'zapopan', name: 'Zapopan' };
const LEON = { slug: 'leon', name: 'León' };
const GUANAJUATO = { slug: 'guanajuato', name: 'Guanajuato' };

/** 26 complete dental clinics in Guadalajara (two pages), 3 in Zapopan, 1 in León, and the poor ones. */
export function sampleListings(): FakeListing[] {
  return [
    completeListing('sonrisa-norte', 'Clínica Sonrisa Norte', { categories: ['dentales', 'cardiologia'] }),
    ...Array.from({ length: 25 }, (_, i) => completeListing(`dental-${i + 1}`, `Dental Ejemplo ${String(i + 1).padStart(2, '0')}`)),
    ...Array.from({ length: 3 }, (_, i) => completeListing(`zapopan-${i + 1}`, `Centro Zapopan ${i + 1}`, { city: ZAPOPAN })),
    completeListing('cardio-leon', 'Corazón León', { state: GUANAJUATO, city: LEON, categories: ['cardiologia'], lat: 21.1236, lng: -101.68 }),
    partialListing('sin-datos', 'Consultorio Sin Datos'),
    basicListing('basica', 'Consultorio Básico'),
    completeListing('oculta', 'Clínica Oculta', { status: 'hidden' }),
    completeListing('borrador', 'Clínica Borrador', { status: 'draft' }),
  ];
}
