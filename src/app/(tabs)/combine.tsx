import { router } from 'expo-router';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { OutfitPieces } from '../../components/OutfitPieces';
import { StylistPanel } from '../../components/StylistPanel';
import { Button, Card, Chip, Icon, Note, Row, Section, text, theme } from '../../components/ui';
import type { StylistLook } from '../../lib/api';
import { eventDef, EVENTS, SEASONS } from '../../lib/catalog';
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
  const keyOf = (o: Pick<Outfit, 'garmentIds'>) => [...o.garmentIds].sort().join('|');

  const save = async (o: Pick<Outfit, 'garmentIds'>, tryOn: boolean, note?: string) => {
    try {
      const id = savedIds[keyOf(o)] ?? (await createLook(o.garmentIds, event, note));
      setSavedIds((m) => ({ ...m, [keyOf(o)]: id }));
      if (tryOn) router.push({ pathname: '/look/[id]', params: { id, tryon: '1' } });
    } catch (e) {
      notify('No se pudo guardar el look', (e as Error).message);
    }
  };

  return (
    <ScrollView contentContainerStyle={styles.page}>
      <Section title={`Día y clima${weather?.placeName ? ` · ${weather.placeName}` : ''}`}>
        {loadingWeather ? (
          <ActivityIndicator color={theme.muted} />
        ) : weatherError ? (
          <Pressable onPress={loadWeather}>
            <Note icon="cloud-offline-outline" text={`No pude obtener el clima (${weatherError}). Toca para reintentar; mientras tanto uso la temporada.`} />
          </Pressable>
        ) : (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
            {forecast.map((w, i) => {
              const d = describeWeather(w.weatherCode);
              const sel = i === dayIdx;
              const fg = sel ? '#fff' : theme.ink;
              return (
                <Pressable
                  key={w.date}
                  onPress={() => setDayIdx(i)}
                  style={[styles.day, sel && styles.daySel]}
                  accessibilityRole="button"
                  accessibilityState={{ selected: sel }}
                >
                  <Text style={[styles.dayName, { color: fg }]}>{dayLabel(w.date, i)}</Text>
                  <Icon name={d.icon} size={22} color={fg} />
                  <Text style={[styles.dayTemp, { color: fg }]}>
                    {w.tempMax}° / {w.tempMin}°
                  </Text>
                  <View style={styles.rain}>
                    <Icon name="water-outline" size={11} color={sel ? '#fff' : theme.muted} />
                    <Text style={[styles.dayRain, sel && { color: '#fff' }]}>{w.precipitationProbability}%</Text>
                  </View>
                </Pressable>
              );
            })}
          </ScrollView>
        )}
        {weather && (
          <Text style={[text.small, { marginTop: 8 }]}>
            {describeWeather(weather.weatherCode).label} · se siente como {feelsLike(weather)} °C
          </Text>
        )}
      </Section>

      <Section title="Ocasión">
        <Row>
          {EVENTS.map((e) => (
            <Chip key={e.key} icon={e.icon} label={e.label} selected={event === e.key} onPress={() => setEvent(e.key)} />
          ))}
        </Row>
      </Section>

      <Section title="Temporada">
        <Row>
          <Chip
            label={`Automática${seasonOverride === 'auto' ? ` · ${autoSeason ? SEASONS.find((s) => s.key === autoSeason)!.label : 'trópico'}` : ''}`}
            selected={seasonOverride === 'auto'}
            onPress={() => setSeasonOverride('auto')}
          />
          {SEASONS.map((s) => (
            <Chip key={s.key} label={s.label} selected={seasonOverride === s.key} onPress={() => setSeasonOverride(s.key)} />
          ))}
        </Row>
      </Section>

      <StylistPanel
        garments={byId}
        eventLabel={eventDef(event).label}
        context={{
          event: eventDef(event).label,
          date: weather?.date,
          placeName: weather?.placeName,
          season,
          weather: weather && {
            tempMax: weather.tempMax,
            tempMin: weather.tempMin,
            precipitationProbability: weather.precipitationProbability,
            description: describeWeather(weather.weatherCode).label,
          },
        }}
        isSaved={(l: StylistLook) => !!savedIds[keyOf(l)]}
        onSave={(l: StylistLook, tryOn: boolean) => save(l, tryOn, `${l.title}: ${l.why}`)}
      />

      <View style={{ marginTop: 32, marginBottom: 12 }}>
        <Text style={text.h2}>Sugerencias rápidas</Text>
        <Text style={text.small}>Combinaciones instantáneas por clima, ocasión y color, sin IA.</Text>
      </View>
      {warnings.map((w) => (
        <View key={w} style={{ marginBottom: 8 }}>
          <Note icon="alert-circle-outline" text={w} />
        </View>
      ))}

      <View style={{ gap: 14 }}>
        {outfits.map((o, i) => {
          const pieces = o.garmentIds.map((id) => byId.get(id)!).filter(Boolean);
          const saved = !!savedIds[keyOf(o)];
          return (
            <Card key={keyOf(o)}>
              <Text style={[text.h3, { marginBottom: 12 }]}>Opción {i + 1}</Text>
              <OutfitPieces garments={pieces} />
              <View style={{ marginTop: 10, gap: 6 }}>
                {o.reasons.map((r) => (
                  <View key={r} style={{ flexDirection: 'row', gap: 8 }}>
                    <Icon name="checkmark" size={15} color={theme.success} />
                    <Text style={[text.muted, { flex: 1 }]}>{r}</Text>
                  </View>
                ))}
              </View>
              <View style={{ flexDirection: 'row', gap: 10, marginTop: 14 }}>
                <Button
                  title={saved ? 'Guardado' : 'Guardar'}
                  icon={saved ? 'checkmark' : 'bookmark-outline'}
                  variant="secondary"
                  disabled={saved}
                  small
                  style={{ flex: 1 }}
                  onPress={() => save(o, false)}
                />
                <Button title="Probármelo" icon="body-outline" small style={{ flex: 1 }} onPress={() => save(o, true)} />
              </View>
            </Card>
          );
        })}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  page: { padding: 16, paddingBottom: 48, width: '100%', maxWidth: 900, alignSelf: 'center' },
  day: {
    alignItems: 'center',
    gap: 4,
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderRadius: 16,
    backgroundColor: theme.card,
    borderWidth: 1,
    borderColor: theme.line,
    minWidth: 78,
  },
  daySel: { backgroundColor: theme.ink, borderColor: theme.ink },
  dayName: { fontSize: 13, fontWeight: '600', textTransform: 'capitalize' },
  dayTemp: { fontSize: 13, fontWeight: '500' },
  rain: { flexDirection: 'row', alignItems: 'center', gap: 3 },
  dayRain: { fontSize: 11, color: theme.muted },
});
