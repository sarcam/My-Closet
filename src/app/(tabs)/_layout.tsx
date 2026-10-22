import { Tabs } from 'expo-router';
import { Text } from 'react-native';
import { theme } from '../../components/ui';

const icon = (emoji: string) =>
  function TabIcon({ focused }: { focused: boolean }) {
    return <Text style={{ fontSize: 20, opacity: focused ? 1 : 0.5 }}>{emoji}</Text>;
  };

export default function TabsLayout() {
  return (
    <Tabs
      screenOptions={{
        headerStyle: { backgroundColor: theme.bg },
        headerTintColor: theme.ink,
        sceneStyle: { backgroundColor: theme.bg },
        tabBarActiveTintColor: theme.accent,
        tabBarStyle: { backgroundColor: theme.card },
      }}
    >
      <Tabs.Screen name="index" options={{ title: 'Mi clóset', tabBarIcon: icon('👚') }} />
      <Tabs.Screen name="combine" options={{ title: 'Combinar', tabBarIcon: icon('✨') }} />
      <Tabs.Screen name="looks" options={{ title: 'Looks', tabBarIcon: icon('📸') }} />
      <Tabs.Screen name="stats" options={{ title: 'Estadísticas', tabBarIcon: icon('📊') }} />
      <Tabs.Screen name="profile" options={{ title: 'Mi foto', tabBarIcon: icon('🙂') }} />
    </Tabs>
  );
}
