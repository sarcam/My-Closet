import { createClient } from '@supabase/supabase-js';
import { json } from '../server/common';

/**
 * GET /api/keepalive — lo llama la tarea programada de Vercel una vez al día
 * (ver "crons" en vercel.json).
 *
 * Supabase pausa los proyectos del plan gratuito tras una semana sin actividad.
 * Una consulta mínima a la base de datos cada día cuenta como actividad y
 * evita la pausa. Solo responde a Vercel: exige el CRON_SECRET que Vercel envía
 * en el encabezado Authorization.
 */
export async function GET(request: Request): Promise<Response> {
  const secret = process.env.CRON_SECRET;
  if (!secret || request.headers.get('authorization') !== `Bearer ${secret}`) {
    return json(401, { error: 'No autorizado.' });
  }

  const url = process.env.EXPO_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !anonKey) return json(500, { error: 'Faltan las variables de Supabase en el servidor.' });

  const db = createClient(url, anonKey, { auth: { persistSession: false, autoRefreshToken: false } });
  // Sin sesión, RLS no devuelve filas, pero la consulta igual llega a Postgres.
  const { error } = await db.from('garments').select('id', { count: 'exact', head: true });
  if (error) {
    console.error('keepalive', error);
    return json(502, { error: `Supabase respondió con un error: ${error.message}` });
  }
  return json(200, { ok: true, at: new Date().toISOString() });
}
