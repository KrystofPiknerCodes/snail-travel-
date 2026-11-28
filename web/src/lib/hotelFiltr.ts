// Sdílená data pro filtr hotelů (components/HotelFiltr.astro + public/js/hotely-filter.js).
// Filtr je na /hotely, na destinaci (sekce Zájezdy) i na oblasti (seznam hotelů) —
// Kristýnino zadání 28. 11. 2026: "filtry už na úrovni celé destinace, případně oblasti".
import type { CollectionEntry } from 'astro:content';
import { cenovaKategorie } from './cena';

export const norm = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

export interface FiltrPolozka {
  hotel: CollectionEntry<'hotel'>;
  /** Nejvyšší destinace v řetězu (Madeira, Botswana) — filtr Destinace na /hotely. */
  zeme: string;
  /** Oblast, pod kterou hotel patří (Funchal…) — filtr Oblast na destinaci. */
  oblast?: string;
}

// Rychlé kapsle pod tlačítky — přesně to, co Kristýna vyjmenovala: adults only,
// vhodné pro rodiny, golf, wellness, privátní vily. Ukazují se vždy (i zašedlé),
// ostatní odznáčky jsou v okénku "Typ dovolené".
export const RYCHLE_ODZNAKY = ['jen-dospeli', 's-detmi', 'golf', 'wellness', 'vily'] as const;

/** data-* atributy na <li> karty hotelu, podle kterých filtruje JS. */
export function filtrData(p: FiltrPolozka, poradi: number): Record<string, string> {
  const h = p.hotel.data;
  return {
    'data-id': p.hotel.id,
    'data-poradi': String(poradi),
    'data-cena': h.cena_od != null ? String(cenovaKategorie(h.cena_od).uroven) : '',
    'data-cenaod': h.cena_od != null ? String(h.cena_od) : '',
    'data-nazev': norm(h.nazev),
    'data-zeme': norm(p.zeme),
    'data-oblast': p.oblast ? norm(p.oblast) : '',
    'data-hvezdy': String(h.hvezdy ?? ''),
    'data-retezec': norm(h.retezec ?? ''),
    'data-strava': h.strava.join(' '),
    'data-odznaky': h.odznaky.join(' '),
  };
}
