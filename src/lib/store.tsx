import type { Session } from '@supabase/supabase-js';
import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { deleteImages, signedUrls } from './images';
import { supabase } from './supabase';
import type { EventType, Garment, Profile, SavedLook } from './types';

type GarmentRow = {
  id: string;
  image_path: string;
  name: string;
  category: Garment['category'];
  color: string;
  styles: Garment['styles'];
  seasons: Garment['seasons'];
  warmth: Garment['warmth'];
  favorite: boolean;
  created_at: string;
  last_worn_at: string | null;
};

type LookRow = {
  id: string;
  garment_ids: string[];
  event: EventType;
  tryon_path: string | null;
  note: string | null;
  created_at: string;
};

const toGarment = (r: GarmentRow, urls: Map<string, string>): Garment => ({
  id: r.id,
  imagePath: r.image_path,
  imageUri: urls.get(r.image_path) ?? '',
  name: r.name,
  category: r.category,
  color: r.color,
  styles: r.styles,
  seasons: r.seasons,
  warmth: r.warmth,
  favorite: r.favorite,
  createdAt: Date.parse(r.created_at),
  lastWornAt: r.last_worn_at ? Date.parse(r.last_worn_at) : undefined,
});

const toLook = (r: LookRow, urls: Map<string, string>): SavedLook => ({
  id: r.id,
  garmentIds: r.garment_ids,
  event: r.event,
  createdAt: Date.parse(r.created_at),
  tryOnPath: r.tryon_path ?? undefined,
  tryOnUri: r.tryon_path ? urls.get(r.tryon_path) : undefined,
  note: r.note ?? undefined,
});

/** Datos editables de una prenda (sin id ni URLs). */
export type GarmentInput = Omit<Garment, 'id' | 'imageUri' | 'createdAt' | 'lastWornAt'>;

type Store = {
  session: Session | null;
  /** true cuando ya sabemos si hay sesión. */
  authReady: boolean;
  /** true cuando ya cargaron los datos del usuario. */
  ready: boolean;
  garments: Garment[];
  looks: SavedLook[];
  profile: Profile;
  saveGarment: (input: GarmentInput, id?: string) => Promise<void>;
  removeGarment: (id: string) => Promise<void>;
  createLook: (garmentIds: string[], event: EventType) => Promise<string>;
  reloadLook: (id: string) => Promise<void>;
  removeLook: (id: string) => Promise<void>;
  markWorn: (garmentIds: string[]) => Promise<void>;
  setProfilePhoto: (path: string) => Promise<void>;
  signOut: () => Promise<void>;
};

const Ctx = createContext<Store | null>(null);

function check<T>(res: { data: T; error: { message: string } | null }): T {
  if (res.error) throw new Error(res.error.message);
  return res.data;
}

async function fetchUserData() {
  const [g, l, p] = await Promise.all([
    supabase.from('garments').select('*').order('created_at', { ascending: false }),
    supabase.from('looks').select('*').order('created_at', { ascending: false }),
    supabase.from('profiles').select('photo_path').maybeSingle(),
  ]);
  const gRows = check(g) as GarmentRow[];
  const lRows = check(l) as LookRow[];
  const photoPath = (check(p) as { photo_path: string | null } | null)?.photo_path ?? undefined;
  const urls = await signedUrls([
    ...gRows.map((r) => r.image_path),
    ...lRows.map((r) => r.tryon_path ?? ''),
    photoPath ?? '',
  ]);
  return {
    garments: gRows.map((r) => toGarment(r, urls)),
    looks: lRows.map((r) => toLook(r, urls)),
    profile: { photoPath, photoUri: photoPath ? urls.get(photoPath) : undefined } as Profile,
  };
}

export function StoreProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [ready, setReady] = useState(false);
  const [garments, setGarments] = useState<Garment[]>([]);
  const [looks, setLooks] = useState<SavedLook[]>([]);
  const [profile, setProfile] = useState<Profile>({});

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session);
      setAuthReady(true);
    });
    const { data } = supabase.auth.onAuthStateChange((_event, s) => {
      setSession(s);
      if (!s) {
        setGarments([]);
        setLooks([]);
        setProfile({});
        setReady(false);
      }
    });
    return () => data.subscription.unsubscribe();
  }, []);

  const userId = session?.user.id;

  useEffect(() => {
    if (!userId) return;
    fetchUserData()
      .then((d) => {
        setGarments(d.garments);
        setLooks(d.looks);
        setProfile(d.profile);
      })
      .catch((e) => console.warn('No se pudieron cargar los datos', e))
      .finally(() => setReady(true));
  }, [userId]);

  const store = useMemo<Store>(
    () => ({
      session,
      authReady,
      ready,
      garments,
      looks,
      profile,

      saveGarment: async (input, id) => {
        const row = {
          image_path: input.imagePath,
          name: input.name,
          category: input.category,
          color: input.color,
          styles: input.styles,
          seasons: input.seasons,
          warmth: input.warmth,
          favorite: input.favorite,
        };
        const old = garments.find((g) => g.id === id);
        const saved = check(
          id
            ? await supabase.from('garments').update(row).eq('id', id).select().single()
            : await supabase.from('garments').insert(row).select().single(),
        ) as GarmentRow;
        const urls = await signedUrls([saved.image_path]);
        const garment = toGarment(saved, urls);
        setGarments((gs) => (old ? gs.map((g) => (g.id === id ? garment : g)) : [garment, ...gs]));
        if (old && old.imagePath !== input.imagePath) deleteImages([old.imagePath]);
      },

      removeGarment: async (id) => {
        const g = garments.find((x) => x.id === id);
        const affected = looks.filter((l) => l.garmentIds.includes(id));
        if (affected.length) check(await supabase.from('looks').delete().in('id', affected.map((l) => l.id)));
        check(await supabase.from('garments').delete().eq('id', id));
        deleteImages([g?.imagePath, ...affected.map((l) => l.tryOnPath)]);
        setGarments((gs) => gs.filter((x) => x.id !== id));
        setLooks((ls) => ls.filter((l) => !l.garmentIds.includes(id)));
      },

      createLook: async (garmentIds, event) => {
        const row = check(
          await supabase.from('looks').insert({ garment_ids: garmentIds, event }).select().single(),
        ) as LookRow;
        setLooks((ls) => [toLook(row, new Map()), ...ls]);
        return row.id;
      },

      reloadLook: async (id) => {
        const row = check(await supabase.from('looks').select('*').eq('id', id).single()) as LookRow;
        const urls = await signedUrls([row.tryon_path ?? '']);
        setLooks((ls) => ls.map((l) => (l.id === id ? toLook(row, urls) : l)));
      },

      removeLook: async (id) => {
        const look = looks.find((l) => l.id === id);
        check(await supabase.from('looks').delete().eq('id', id));
        deleteImages([look?.tryOnPath]);
        setLooks((ls) => ls.filter((l) => l.id !== id));
      },

      markWorn: async (ids) => {
        const now = new Date();
        check(await supabase.from('garments').update({ last_worn_at: now.toISOString() }).in('id', ids));
        setGarments((gs) => gs.map((g) => (ids.includes(g.id) ? { ...g, lastWornAt: now.getTime() } : g)));
      },

      setProfilePhoto: async (path) => {
        check(
          await supabase
            .from('profiles')
            .upsert({ user_id: userId, photo_path: path, updated_at: new Date().toISOString() }),
        );
        const urls = await signedUrls([path]);
        if (profile.photoPath && profile.photoPath !== path) deleteImages([profile.photoPath]);
        setProfile({ photoPath: path, photoUri: urls.get(path) });
      },

      signOut: async () => {
        await supabase.auth.signOut();
      },
    }),
    [session, authReady, ready, garments, looks, profile, userId],
  );

  return <Ctx.Provider value={store}>{children}</Ctx.Provider>;
}

export function useStore() {
  const s = useContext(Ctx);
  if (!s) throw new Error('useStore debe usarse dentro de StoreProvider');
  return s;
}
