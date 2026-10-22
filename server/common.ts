import { createClient, type SupabaseClient, type User } from '@supabase/supabase-js';

/** Utilidades compartidas por las funciones de /api (fuera de api/ para que Vercel no las publique). */

export const BUCKET = 'closet';

export const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

export class HttpError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}

/**
 * Valida la sesión de Supabase del encabezado Authorization y devuelve un
 * cliente que actúa como ese usuario (RLS aplica a todas sus consultas).
 * Con `requireAllowed`, además exige que el correo esté en ALLOWED_EMAILS:
 * así nadie más gasta tus créditos de OpenAI.
 */
export async function authenticate(
  request: Request,
  { requireAllowed = true } = {},
): Promise<{ db: SupabaseClient; user: User }> {
  const url = process.env.EXPO_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !anonKey) throw new HttpError(500, 'Faltan las variables de Supabase en el servidor.');

  const token = request.headers.get('authorization')?.replace(/^Bearer\s+/i, '');
  if (!token) throw new HttpError(401, 'Falta la sesión.');

  const db = createClient(url, anonKey, {
    global: { headers: { Authorization: `Bearer ${token}` } },
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data, error } = await db.auth.getUser(token);
  if (error || !data.user) throw new HttpError(401, 'Sesión inválida. Vuelve a iniciar sesión.');

  if (requireAllowed) {
    const allowed = (process.env.ALLOWED_EMAILS ?? '')
      .split(',')
      .map((e) => e.trim().toLowerCase())
      .filter(Boolean);
    if (!allowed.includes((data.user.email ?? '').toLowerCase())) {
      throw new HttpError(403, 'Tu correo no está autorizado para usar la IA (revisa ALLOWED_EMAILS).');
    }
  }
  return { db, user: data.user };
}

/** Envuelve un handler para convertir errores en respuestas JSON. */
export const handle =
  (fn: (request: Request) => Promise<Response>) =>
  async (request: Request): Promise<Response> => {
    try {
      return await fn(request);
    } catch (e) {
      if (e instanceof HttpError) return json(e.status, { error: e.message });
      if (isOpenAIError(e)) return json(502, { error: openAIMessage(e) });
      console.error(e);
      return json(500, { error: (e as Error).message || 'Error inesperado.' });
    }
  };

export async function download(db: SupabaseClient, path: string): Promise<Buffer> {
  const { data, error } = await db.storage.from(BUCKET).download(path);
  if (error || !data) throw new Error(`No pude leer la foto ${path}`);
  return Buffer.from(await data.arrayBuffer());
}

export async function upload(db: SupabaseClient, path: string, bytes: Buffer, contentType: string) {
  const { error } = await db.storage.from(BUCKET).upload(path, bytes, { contentType });
  if (error) throw new Error(`No se pudo guardar la imagen: ${error.message}`);
}

/** Evita que un usuario lea rutas de otra carpeta (RLS también lo impide; esto da un error claro). */
export function assertOwnPath(user: User, path: unknown): string {
  if (typeof path !== 'string' || !path.startsWith(`${user.id}/`)) throw new HttpError(400, 'Ruta de imagen inválida.');
  return path;
}

export const mimeOf = (path: string) => (path.endsWith('.png') ? 'image/png' : 'image/jpeg');

type OpenAIError = Error & { status: number; code?: string | null; type?: string };

/** Errores de la API de OpenAI (por forma, para no depender de la instancia del módulo). */
const isOpenAIError = (e: unknown): e is OpenAIError =>
  e instanceof Error && typeof (e as { status?: unknown }).status === 'number' && 'requestID' in e;

/** Errores de OpenAI explicados en español. */
function openAIMessage(e: OpenAIError): string {
  if (e.code === 'insufficient_quota' || e.code === 'credit_balance_exhausted' || e.type === 'insufficient_quota')
    return 'Tu cuenta de OpenAI no tiene créditos. Agrega saldo en platform.openai.com → Settings → Billing y vuelve a intentarlo.';
  if (e.status === 401) return 'La API key de OpenAI no es válida. Revísala en Vercel (OPENAI_API_KEY).';
  if (e.status === 429) return 'OpenAI está recibiendo demasiadas solicitudes. Espera un momento y vuelve a intentarlo.';
  if (e.code === 'moderation_blocked' || /safety|moderation/i.test(e.message))
    return 'OpenAI rechazó la imagen por sus políticas de contenido. Prueba con otra foto.';
  return `OpenAI respondió con un error: ${e.message}`;
}
