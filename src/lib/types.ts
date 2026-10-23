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

/** Preferencias de estilo que usa el estilista con IA. Todo es opcional. */
export type StyleProfile = {
  /** Para quién es la ropa: guía cortes y sugerencias. */
  wear?: 'masculino' | 'femenino' | 'neutro';
  vibes?: string[];
  favorColors?: string[];
  avoidColors?: string[];
  fit?: 'ajustado' | 'regular' | 'holgado';
  notes?: string;
};

export type Profile = {
  photoPath?: string;
  photoUri?: string;
  style?: StyleProfile;
};

export type ColorSwatch = { name: string; hex: string };

/** Colorimetría y tipo de cuerpo (pestaña Perfil → Análisis personal). */
export type PersonalAnalysis = {
  photoPaths: string[];
  measurements: import('./body').Measurements;
  body?: {
    shape: import('./body').BodyShape;
    label: string;
    description: string;
    /** Siluetas, cortes y prendas que favorecen. */
    favors: string[];
    avoid: string[];
  };
  colorimetry?: {
    season: string;
    undertone: string;
    contrast: string;
    summary: string;
    palette: ColorSwatch[];
    neutrals: ColorSwatch[];
    avoid: ColorSwatch[];
    metals: string;
  };
  updatedAt: string;
};

export type AuditReason = 'poco_uso' | 'colorimetria' | 'tipo_cuerpo' | 'repetida' | 'estilo';

/** Auditoría del clóset: prendas que conviene sacar o revisar. */
export type ClosetAudit = {
  summary: string;
  items: { garmentId: string; verdict: 'sacar' | 'revisar'; reasons: AuditReason[]; explanation: string }[];
  createdAt: string;
};

/** Compras sugeridas que favorecen el cuerpo y la colorimetría y llenan huecos del clóset. */
export type ShoppingList = {
  summary: string;
  items: {
    name: string;
    category: Category;
    colorName: string;
    hex: string;
    why: string;
    priority: 'alta' | 'media' | 'baja';
    /** Prendas del clóset con las que combina. */
    pairsWith: string[];
  }[];
  createdAt: string;
};

export type Insights = { personal?: PersonalAnalysis; audit?: ClosetAudit; shopping?: ShoppingList };
