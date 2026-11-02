import { Platform } from 'react-native';
import { supabase } from './supabase';
import type { Measurements } from './body';
import type { Category, ClosetAudit, PersonalAnalysis, Season, ShoppingList, Style, Warmth } from './types';

/**
 * Llamadas a las funciones del servidor (api/*.ts en Vercel), que guardan la
 * API key de OpenAI. En la web usan el mismo dominio; la app nativa necesita
 * EXPO_PUBLIC_API_URL.
 */
const apiBase = Platform.OS === 'web' ? '' : (process.env.EXPO_PUBLIC_API_URL ?? '');

async function post<T>(path: string, body: unknown): Promise<T> {
  const { data } = await supabase.auth.getSession();
  const token = data.session?.access_token;
  if (!token) throw new Error('Inicia sesión de nuevo.');
  if (Platform.OS !== 'web' && !apiBase) throw new Error('Falta EXPO_PUBLIC_API_URL para la app nativa.');

  const res = await fetch(`${apiBase}${path}`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(json.error ?? `Error ${res.status} en ${path}`);
  return json as T;
}

/** Viste la foto del usuario con el look; devuelve la ruta de la imagen generada. */
export const requestTryOn = async (lookId: string) =>
  (await post<{ tryonPath: string }>('/api/tryon', { lookId })).tryonPath;

export type DetectedItem = {
  name: string;
  category: Category;
  color: string;
  styles: Style[];
  seasons: Season[];
  warmth: Warmth;
  /** Descripción en inglés para recortar exactamente esta prenda. */
  description: string;
  /** Índice (desde 0) de la foto donde mejor se ve, cuando se analizan varias. */
  photo: number;
};

/** Detecta y etiqueta la prenda (o las prendas de un outfit) de una foto ya subida. */
export const analyzePhoto = async (imagePath: string, mode: 'single' | 'outfit') =>
  (await post<{ items: DetectedItem[] }>('/api/analyze', { imagePath, mode })).items;

/** Detecta todas las prendas de varias fotos (sin repetir las que salen en más de una). */
export const analyzePhotos = async (imagePaths: string[]) =>
  (await post<{ items: DetectedItem[] }>('/api/analyze', { imagePaths, mode: 'outfit' })).items;

/** Colorimetría (con fotos) y tipo de cuerpo (con medidas). */
export const analyzePersonal = (photoPaths: string[], measurements: Measurements) =>
  post<PersonalAnalysis>('/api/personal', { photoPaths, measurements });

export const auditWardrobe = () => post<ClosetAudit>('/api/wardrobe', { kind: 'audit' });
export const suggestShopping = () => post<ShoppingList>('/api/wardrobe', { kind: 'shopping' });

/** Genera una foto limpia, tipo catálogo, de la prenda descrita; devuelve su ruta. */
export const cutoutGarment = async (imagePath: string, description: string) =>
  (await post<{ path: string }>('/api/cutout', { imagePath, description })).path;

export type StylistLook = { title: string; garmentIds: string[]; why: string; tips: string[]; avoid: string };
export type StylistResult = { dressCode: string; looks: StylistLook[]; missing: { item: string; why: string }[] };

/** Le pide al estilista con IA 3 looks para la ocasión, con tu clóset, tu estilo y el clima. */
export const askStylist = (body: {
  occasion: string;
  event?: string;
  date?: string;
  placeName?: string;
  season?: string | null;
  weather?: { tempMax: number; tempMin: number; precipitationProbability: number; description?: string };
}) => post<StylistResult>('/api/stylist', body);
