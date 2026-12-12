import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useEffect, useState } from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { ErrorState } from '@/components/common/ErrorState';
import { RootNavigator } from '@/navigation/RootNavigator';
import { bootstrap } from '@/store/bootstrap';
import { useTheme } from '@/theme/useTheme';

// Must run at module level, before the first render hides the splash screen.
SplashScreen.preventAutoHideAsync();

type Status = 'loading' | 'ready' | 'error';

export default function App() {
  const [status, setStatus] = useState<Status>('loading');
  const { dark } = useTheme();

  const load = useCallback(() => {
    bootstrap().then(
      () => setStatus('ready'),
      (error: unknown) => {
        console.error('Bootstrap failed', error);
        setStatus('error');
      },
    );
  }, []);

  useEffect(load, [load]);

  useEffect(() => {
    if (status !== 'loading') {
      SplashScreen.hideAsync();
    }
  }, [status]);

  const retry = () => {
    setStatus('loading');
    load();
  };

  if (status === 'loading') return null;

  return (
    <SafeAreaProvider>
      {status === 'ready' ? (
        <RootNavigator />
      ) : (
        <ErrorState message="BackQuest could not open its local data." onRetry={retry} />
      )}
      <StatusBar style={dark ? 'light' : 'dark'} />
    </SafeAreaProvider>
  );
}
