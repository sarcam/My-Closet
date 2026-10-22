export type Category = 'top' | 'bottom' | 'dress' | 'outerwear' | 'socks' | 'shoes' | 'accessory';

export type Style = 'casual' | 'business' | 'formal' | 'party' | 'sport' | 'beach';

export type Season = 'spring' | 'summer' | 'autumn' | 'winter';

/** 1 = ligera (calor), 2 = media, 3 = abrigada (frío). */
export type Warmth = 1 | 2 | 3;

export type Garment = {
  id: string;
  /** Ruta en Supabase Storage. */
  imagePath: string;
  /** URL firmada temporal para mostrar la foto. */
  imageUri: string;
  /** Foto original (sin recortar, o del outfit completo) si la principal es un recorte. */
  originalPath?: string;
  name: string;
  category: Category;
  color: string;
  styles: Style[];
  /** Vacío significa "todo el año". */
  seasons: Season[];
  warmth: Warmth;
  favorite: boolean;
  createdAt: number;
  lastWornAt?: number;
};

export type EventType =
  | 'casual'
  | 'work'
  | 'formal'
  | 'party'
  | 'date'
  | 'sport'
  | 'beach';

export type WeatherSnapshot = {
  date: string;
  tempMax: number;
  tempMin: number;
  precipitationProbability: number;
  weatherCode: number;
  latitude: number;
  placeName?: string;
};

export type OutfitContext = {
  event: EventType;
  /** null = clima tropical / sin estaciones marcadas: decide solo la temperatura. */
  season: Season | null;
  weather?: WeatherSnapshot;
};

export type Outfit = {
  garmentIds: string[];
  score: number;
  reasons: string[];
};

export type SavedLook = {
  id: string;
  garmentIds: string[];
  event: EventType;
  createdAt: number;
  tryOnPath?: string;
  tryOnUri?: string;
  note?: string;
};

export type Profile = {
  photoPath?: string;
  photoUri?: string;
};
