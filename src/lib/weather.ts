import * as Location from 'expo-location';
import type { IconName } from '../components/ui';
import type { WeatherSnapshot } from './types';

const DESCRIPTIONS: [number, string, IconName][] = [
  [0, 'Despejado', 'sunny-outline'],
  [3, 'Parcialmente nublado', 'partly-sunny-outline'],
  [48, 'Niebla', 'cloudy-outline'],
  [57, 'Llovizna', 'rainy-outline'],
  [67, 'Lluvia', 'rainy-outline'],
  [77, 'Nieve', 'snow-outline'],
  [82, 'Chubascos', 'rainy-outline'],
  [86, 'Nevadas', 'snow-outline'],
  [99, 'Tormenta', 'thunderstorm-outline'],
];

/** Descripción e ícono del código WMO que entrega Open-Meteo. */
export function describeWeather(code: number): { label: string; icon: IconName } {
  const [, label, icon] = DESCRIPTIONS.find(([max]) => code <= max) ?? DESCRIPTIONS[DESCRIPTIONS.length - 1];
  return { label, icon };
}

/**
 * Pronóstico de los próximos días para la ubicación actual.
 * Usa Open-Meteo (gratis, sin API key).
 */
export async function fetchForecast(days = 7): Promise<WeatherSnapshot[]> {
  const { status } = await Location.requestForegroundPermissionsAsync();
  if (status !== 'granted') throw new Error('Sin permiso de ubicación');

  const pos =
    (await Location.getLastKnownPositionAsync()) ??
    (await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced }));
  const { latitude, longitude } = pos.coords;

  let placeName: string | undefined;
  try {
    const [place] = await Location.reverseGeocodeAsync({ latitude, longitude });
    placeName = place?.city ?? place?.subregion ?? place?.region ?? undefined;
  } catch {
    // El nombre del lugar es solo decorativo.
  }

  const url =
    `https://api.open-meteo.com/v1/forecast?latitude=${latitude}&longitude=${longitude}` +
    `&daily=temperature_2m_max,temperature_2m_min,precipitation_probability_max,weather_code` +
    `&timezone=auto&forecast_days=${days}`;
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Clima no disponible (${res.status})`);
  const json = await res.json();
  const d = json.daily;
  return (d.time as string[]).map((date, i) => ({
    date,
    tempMax: Math.round(d.temperature_2m_max[i]),
    tempMin: Math.round(d.temperature_2m_min[i]),
    precipitationProbability: d.precipitation_probability_max[i] ?? 0,
    weatherCode: d.weather_code[i] ?? 0,
    latitude,
    placeName,
  }));
}
