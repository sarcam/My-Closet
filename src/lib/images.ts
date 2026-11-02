import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import * as ImagePicker from 'expo-image-picker';
import { BUCKET, supabase } from './supabase';

/** Abre la cámara o la galería y devuelve la URI temporal elegida. */
export async function pickImage(source: 'camera' | 'library'): Promise<string | null> {
  if (source === 'camera') {
    const perm = await ImagePicker.requestCameraPermissionsAsync();
    if (!perm.granted) throw new Error('Necesito permiso para usar la cámara.');
  }
  const opts: ImagePicker.ImagePickerOptions = { mediaTypes: ['images'], quality: 0.9 };
  const result =
    source === 'camera' ? await ImagePicker.launchCameraAsync(opts) : await ImagePicker.launchImageLibraryAsync(opts);
  if (result.canceled || !result.assets?.length) return null;
  return result.assets[0].uri;
}

function base64ToBytes(b64: string): Uint8Array {
  const bin = atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return bytes;
}

/** Elige varias fotos de la galería a la vez (en la web abre el selector de archivos). */
export async function pickImages(limit: number): Promise<string[]> {
  const result = await ImagePicker.launchImageLibraryAsync({
    mediaTypes: ['images'],
    quality: 0.9,
    allowsMultipleSelection: true,
    selectionLimit: limit,
  });
  if (result.canceled) return [];
  return result.assets.slice(0, limit).map((a) => a.uri);
}

/** Reduce la foto a JPEG y la sube a la carpeta privada del usuario. Devuelve la ruta. */
export async function uploadImage(uri: string, prefix: string, maxSide = 1280): Promise<string> {
  const ctx = ImageManipulator.manipulate(uri);
  const ref = await ctx.renderAsync();
  if (Math.max(ref.width, ref.height) > maxSide) {
    ctx.resize(ref.width >= ref.height ? { width: maxSide } : { height: maxSide });
  }
  const out = await (await ctx.renderAsync()).saveAsync({ format: SaveFormat.JPEG, compress: 0.85, base64: true });

  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) throw new Error('Inicia sesión de nuevo.');
  const path = `${auth.user.id}/${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}.jpg`;
  const { error } = await supabase.storage
    .from(BUCKET)
    .upload(path, base64ToBytes(out.base64!), { contentType: 'image/jpeg' });
  if (error) throw new Error(`No se pudo subir la foto: ${error.message}`);
  return path;
}

const SIGNED_URL_TTL = 60 * 60 * 24 * 7; // 7 días: la app puede quedar abierta mucho tiempo

/** URLs firmadas para mostrar fotos privadas. */
export async function signedUrls(paths: string[]): Promise<Map<string, string>> {
  const unique = [...new Set(paths.filter(Boolean))];
  if (!unique.length) return new Map();
  const { data, error } = await supabase.storage.from(BUCKET).createSignedUrls(unique, SIGNED_URL_TTL);
  if (error) throw error;
  return new Map(data.flatMap((d) => (d.path && d.signedUrl ? [[d.path, d.signedUrl] as const] : [])));
}

export function deleteImages(paths: (string | undefined)[]) {
  const list = paths.filter((p): p is string => !!p);
  if (list.length) supabase.storage.from(BUCKET).remove(list);
}
