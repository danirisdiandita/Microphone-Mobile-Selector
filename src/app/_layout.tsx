import { QueryClientProvider } from '@tanstack/react-query';
import { DarkTheme, DefaultTheme, Stack, ThemeProvider } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useState, type ReactNode } from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { createQueryClient } from '@/hooks/queryClient';
import { useDeviceEvents } from '@/hooks/useDeviceEvents';
import { useTheme } from '@/theme';

function DeviceEvents({ children }: { children: ReactNode }) {
  useDeviceEvents();
  return children;
}

export default function RootLayout() {
  const [queryClient] = useState(createQueryClient);
  const theme = useTheme();
  const navTheme = theme.scheme === 'dark' ? DarkTheme : DefaultTheme;

  return (
    <SafeAreaProvider>
      <QueryClientProvider client={queryClient}>
        <DeviceEvents>
          <ThemeProvider
            value={{
              ...navTheme,
              colors: {
                ...navTheme.colors,
                primary: theme.colors.accent,
                background: theme.colors.background,
                card: theme.colors.surface,
                text: theme.colors.textPrimary,
                border: theme.colors.border,
              },
            }}
          >
            <StatusBar style={theme.scheme === 'dark' ? 'light' : 'dark'} />
            <Stack screenOptions={{ headerShown: false }} />
          </ThemeProvider>
        </DeviceEvents>
      </QueryClientProvider>
    </SafeAreaProvider>
  );
}
