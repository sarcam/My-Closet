import { Platform } from 'react-native';
import { supabase } from './supabase';
import type { Category, Season, Style, Warmth } from './types';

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
};

/** Detecta y etiqueta la prenda (o las prendas de un outfit) de una foto ya subida. */
export const analyzePhoto = async (imagePath: string, mode: 'single' | 'outfit') =>
  (await post<{ items: DetectedItem[] }>('/api/analyze', { imagePath, mode })).items;

/** Genera una foto limpia, tipo catálogo, de la prenda descrita; devuelve su ruta. */
export const cutoutGarment = async (imagePath: string, description: string) =>
  (await post<{ path: string }>('/api/cutout', { imagePath, description })).path;
