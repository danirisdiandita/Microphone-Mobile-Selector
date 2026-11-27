import { Tabs } from 'expo-router/js-tabs';

import { useTheme } from '@/theme';

export default function TabsLayout() {
  const { colors, typography } = useTheme();
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.accent,
        tabBarInactiveTintColor: colors.textTertiary,
        tabBarStyle: { backgroundColor: colors.surface, borderTopColor: colors.border, borderTopWidth: 1 },
        tabBarIconStyle: { display: 'none' },
        tabBarLabelStyle: { ...typography.heading, fontSize: 13 },
        tabBarItemStyle: { minHeight: 48, justifyContent: 'center' },
        sceneStyle: { backgroundColor: colors.background },
      }}
    >
      <Tabs.Screen name="index" options={{ title: 'Devices' }} />
      <Tabs.Screen name="test" options={{ title: 'Test' }} />
      <Tabs.Screen name="diagnostics" options={{ title: 'Diagnostics' }} />
    </Tabs>
  );
}
