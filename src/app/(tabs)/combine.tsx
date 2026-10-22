import { router } from 'expo-router';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { OutfitPieces } from '../../components/OutfitPieces';
import { Button, Chip, Row, Section, theme } from '../../components/ui';
import { EVENTS, SEASONS } from '../../lib/catalog';
import { feelsLike, recommendOutfits, seasonFor } from '../../lib/recommend';
import { notify } from '../../lib/dialog';
import { useStore } from '../../lib/store';
import type { EventType, Outfit, Season, WeatherSnapshot } from '../../lib/types';
import { describeWeather, fetchForecast } from '../../lib/weather';

const dayLabel = (iso: string, i: number) => {
  if (i === 0) return 'Hoy';
  if (i === 1) return 'Mañana';
  const d = new Date(`${iso}T12:00:00`);
  return d.toLocaleDateString('es', { weekday: 'short', day: 'numeric' });
};

export default function CombineScreen() {
  const { garments, createLook } = useStore();
  const [event, setEvent] = useState<EventType>('casual');
  const [forecast, setForecast] = useState<WeatherSnapshot[]>([]);
  const [dayIdx, setDayIdx] = useState(0);
  const [weatherError, setWeatherError] = useState<string>();
  const [loadingWeather, setLoadingWeather] = useState(true);
  const [seasonOverride, setSeasonOverride] = useState<Season | 'auto'>('auto');
  const [savedIds, setSavedIds] = useState<Record<string, string>>({});

  const fetchWeather = useCallback(
    () =>
      fetchForecast()
        .then((f) => {
          setForecast(f);
          setWeatherError(undefined);
        })
        .catch((e: Error) => setWeatherError(e.message))
        .finally(() => setLoadingWeather(false)),
    [],
  );

  useEffect(() => {
    fetchWeather();
  }, [fetchWeather]);

  const loadWeather = () => {
    setLoadingWeather(true);
    fetchWeather();
  };

  const weather = forecast[dayIdx];
  const autoSeason = seasonFor(weather ? new Date(`${weather.date}T12:00:00`) : new Date(), weather?.latitude);
  const season = seasonOverride === 'auto' ? autoSeason : seasonOverride;

  const { outfits, warnings } = useMemo(
    () => recommendOutfits(garments, { event, season, weather }),
    [garments, event, season, weather],
  );

  const byId = useMemo(() => new Map(garments.map((g) => [g.id, g])), [garments]);
  const keyOf = (o: Outfit) => [...o.garmentIds].sort().join('|');

  const save = async (o: Outfit, tryOn: boolean) => {
    try {
      const id = savedIds[keyOf(o)] ?? (await createLook(o.garmentIds, event));
      setSavedIds((m) => ({ ...m, [keyOf(o)]: id }));
      if (tryOn) router.push({ pathname: '/look/[id]', params: { id, tryon: '1' } });
    } catch (e) {
      notify('No se pudo guardar el look', (e as Error).message);
    }
  };

  return (
    <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 48, width: '100%', maxWidth: 900, alignSelf: 'center' }}>
      <Section title="¿A dónde vas?">
        <Row>
          {EVENTS.map((e) => (
            <Chip key={e.key} label={`${e.emoji} ${e.label}`} selected={event === e.key} onPress={() => setEvent(e.key)} />
          ))}
        </Row>
      </Section>

      <Section title={`Clima${weather?.placeName ? ` en ${weather.placeName}` : ''}`}>
        {loadingWeather ? (
          <ActivityIndicator color={theme.accent} />
        ) : weatherError ? (
          <Pressable onPress={loadWeather}>
            <Text style={styles.muted}>
              No pude obtener el clima ({weatherError}). Toca para reintentar. Mientras tanto uso la temporada.
            </Text>
          </Pressable>
        ) : (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
            {forecast.map((w, i) => {
              const d = describeWeather(w.weatherCode);
              const sel = i === dayIdx;
              return (
                <Pressable key={w.date} onPress={() => setDayIdx(i)} style={[styles.day, sel && styles.daySel]}>
                  <Text style={[styles.dayName, sel && { color: '#fff' }]}>{dayLabel(w.date, i)}</Text>
                  <Text style={{ fontSize: 22 }}>{d.emoji}</Text>
                  <Text style={[styles.dayTemp, sel && { color: '#fff' }]}>
                    {w.tempMax}° / {w.tempMin}°
                  </Text>
                  <Text style={[styles.dayRain, sel && { color: '#fff' }]}>💧 {w.precipitationProbability}%</Text>
                </Pressable>
              );
            })}
          </ScrollView>
        )}
        {weather && (
          <Text style={[styles.muted, { marginTop: 8 }]}>
            {describeWeather(weather.weatherCode).label} · se siente como {feelsLike(weather)}°C
          </Text>
        )}
      </Section>

      <Section title="Temporada">
        <Row>
          <Chip
            label={`Auto${seasonOverride === 'auto' ? ` (${autoSeason ? SEASONS.find((s) => s.key === autoSeason)!.label : 'trópico'})` : ''}`}
            selected={seasonOverride === 'auto'}
            onPress={() => setSeasonOverride('auto')}
          />
          {SEASONS.map((s) => (
            <Chip key={s.key} label={s.label} selected={seasonOverride === s.key} onPress={() => setSeasonOverride(s.key)} />
          ))}
        </Row>
      </Section>

      <Text style={styles.h2}>Te recomiendo</Text>
      {warnings.map((w) => (
        <Text key={w} style={styles.warning}>
          ⚠️ {w}
        </Text>
      ))}

      {outfits.map((o, i) => {
        const pieces = o.garmentIds.map((id) => byId.get(id)!).filter(Boolean);
        const saved = !!savedIds[keyOf(o)];
        return (
          <View key={keyOf(o)} style={styles.card}>
            <Text style={styles.cardTitle}>Opción {i + 1}</Text>
            <OutfitPieces garments={pieces} />
            {o.reasons.map((r) => (
              <Text key={r} style={styles.reason}>
                • {r}
              </Text>
            ))}
            <View style={{ flexDirection: 'row', gap: 10, marginTop: 12 }}>
              <Button
                title={saved ? 'Guardado ✓' : 'Guardar'}
                variant="secondary"
                disabled={saved}
                style={{ flex: 1 }}
                onPress={() => save(o, false)}
              />
              <Button title="Probármelo 🪄" style={{ flex: 1 }} onPress={() => save(o, true)} />
            </View>
          </View>
        );
      })}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  muted: { color: theme.muted, fontSize: 14, lineHeight: 20 },
  day: {
    alignItems: 'center',
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderRadius: 14,
    backgroundColor: theme.card,
    borderWidth: 1,
    borderColor: theme.line,
    minWidth: 76,
  },
  daySel: { backgroundColor: theme.ink, borderColor: theme.ink },
  dayName: { fontSize: 13, fontWeight: '600', color: theme.ink, textTransform: 'capitalize' },
  dayTemp: { fontSize: 13, color: theme.ink },
  dayRain: { fontSize: 11, color: theme.muted },
  h2: { fontSize: 22, fontWeight: '700', color: theme.ink, marginBottom: 12 },
  warning: { color: theme.accent, marginBottom: 8, lineHeight: 20 },
  card: { backgroundColor: theme.card, borderRadius: 18, padding: 14, marginBottom: 14, borderWidth: 1, borderColor: theme.line },
  cardTitle: { fontWeight: '700', fontSize: 16, color: theme.ink, marginBottom: 10 },
  reason: { color: theme.muted, fontSize: 13, marginTop: 6 },
});
