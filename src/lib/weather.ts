import * as Location from 'expo-location';
import type { WeatherSnapshot } from './types';

const DESCRIPTIONS: [number, string, string][] = [
  [0, 'Despejado', '☀️'],
  [3, 'Parcialmente nublado', '⛅'],
  [48, 'Niebla', '🌫️'],
  [57, 'Llovizna', '🌦️'],
  [67, 'Lluvia', '🌧️'],
  [77, 'Nieve', '❄️'],
  [82, 'Chubascos', '🌧️'],
  [86, 'Nevadas', '🌨️'],
  [99, 'Tormenta', '⛈️'],
];

/** Descripción del código WMO que entrega Open-Meteo. */
export function describeWeather(code: number): { label: string; emoji: string } {
  const [, label, emoji] = DESCRIPTIONS.find(([max]) => code <= max) ?? DESCRIPTIONS[DESCRIPTIONS.length - 1];
  return { label, emoji };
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
