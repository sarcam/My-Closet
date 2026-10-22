import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { ActivityIndicator, View } from 'react-native';
import { theme } from '../components/ui';
import { StoreProvider, useStore } from '../lib/store';

function RootStack() {
  const { session, authReady } = useStore();

  if (!authReady) {
    return (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: theme.bg }}>
        <ActivityIndicator color={theme.accent} />
      </View>
    );
  }

  return (
    <Stack
      screenOptions={{
        headerStyle: { backgroundColor: theme.bg },
        headerTintColor: theme.ink,
        contentStyle: { backgroundColor: theme.bg },
        headerBackTitle: 'Atrás',
      }}
    >
      <Stack.Protected guard={!!session}>
        <Stack.Screen name="(tabs)" options={{ headerShown: false, title: 'Mi Clóset' }} />
        <Stack.Screen name="garment/edit" options={{ title: 'Prenda', presentation: 'modal' }} />
        <Stack.Screen name="garment/outfit" options={{ title: 'Agregar desde outfit', presentation: 'modal' }} />
        <Stack.Screen name="look/[id]" options={{ title: 'Look' }} />
      </Stack.Protected>
      <Stack.Protected guard={!session}>
        <Stack.Screen name="login" options={{ headerShown: false, title: 'Entrar' }} />
      </Stack.Protected>
    </Stack>
  );
}

export default function RootLayout() {
  return (
    <StoreProvider>
      <StatusBar style="dark" />
      <RootStack />
    </StoreProvider>
  );
}
