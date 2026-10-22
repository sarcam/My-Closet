import { Platform } from 'react-native';
import { supabase } from './supabase';

/**
 * La prueba virtual corre en el servidor (api/tryon.ts en Vercel), que guarda
 * la API key de OpenAI. Aquí solo pedimos que vista la foto del usuario con
 * las prendas de un look y esperamos la ruta de la imagen resultante.
 */
const apiBase = Platform.OS === 'web' ? '' : (process.env.EXPO_PUBLIC_API_URL ?? '');

export async function requestTryOn(lookId: string): Promise<string> {
  const { data } = await supabase.auth.getSession();
  const token = data.session?.access_token;
  if (!token) throw new Error('Inicia sesión de nuevo.');
  if (Platform.OS !== 'web' && !apiBase) throw new Error('Falta EXPO_PUBLIC_API_URL para la app nativa.');

  const res = await fetch(`${apiBase}/api/tryon`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ lookId }),
  });
  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(body.error ?? `Error ${res.status} en la prueba virtual`);
  return body.tryonPath as string;
}
