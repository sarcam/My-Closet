import { Tabs } from 'expo-router';
import { Icon, theme, type IconName } from '../../components/ui';

const tab = (title: string, icon: IconName, active: IconName) => ({
  title,
  tabBarIcon: ({ focused }: { focused: boolean }) => (
    <Icon name={focused ? active : icon} size={22} color={focused ? theme.ink : theme.faint} />
  ),
});

export default function TabsLayout() {
  return (
    <Tabs
      screenOptions={{
        headerStyle: { backgroundColor: theme.bg },
        headerShadowVisible: false,
        headerTitleStyle: { fontSize: 18, fontWeight: '700', color: theme.ink },
        headerTintColor: theme.ink,
        sceneStyle: { backgroundColor: theme.bg },
        tabBarActiveTintColor: theme.ink,
        tabBarInactiveTintColor: theme.faint,
        tabBarLabelStyle: { fontSize: 11, fontWeight: '600' },
        tabBarStyle: { backgroundColor: theme.card, borderTopColor: theme.line },
      }}
    >
      <Tabs.Screen name="index" options={tab('Clóset', 'shirt-outline', 'shirt')} />
      <Tabs.Screen name="combine" options={tab('Combinar', 'sparkles-outline', 'sparkles')} />
      <Tabs.Screen name="looks" options={tab('Looks', 'albums-outline', 'albums')} />
      <Tabs.Screen name="stats" options={tab('Análisis', 'analytics-outline', 'analytics')} />
      <Tabs.Screen name="profile" options={tab('Perfil', 'person-circle-outline', 'person-circle')} />
    </Tabs>
  );
}
