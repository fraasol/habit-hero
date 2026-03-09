// App.tsx
import { useEffect, useRef } from 'react';
import { NavigationContainer } from '@react-navigation/native';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { Platform, Text } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { AuthProvider, useAuth } from './contexts/AuthContext';
import { LoginScreen } from './screens/LoginScreen';
import { DailyScreen } from './screens/DailyScreen';
import { ManageScreen } from './screens/ManageScreen';
import { StatsScreen } from './screens/StatsScreen';
import { SocialScreen } from './screens/SocialScreen';

const Tab = createBottomTabNavigator();

function AppNavigator() {
  const { user, loading } = useAuth();
  const navigationRef = useRef<any>(null);

  // Legge il codice amico dall'URL e naviga alla tab Social
  useEffect(() => {
    if (Platform.OS === 'web' && typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      const code = params.get('code');
      if (code && navigationRef.current) {
        // Piccolo delay per aspettare che il navigator sia pronto
        setTimeout(() => {
          navigationRef.current?.navigate('Social', { pendingCode: code });
          // Pulisce l'URL
          window.history.replaceState({}, '', '/');
        }, 500);
      }
    }
  }, [user]); // Si riesegue quando l'utente fa login

  if (loading) return null;
  if (!user) return <LoginScreen />;

  return (
    <NavigationContainer ref={navigationRef}>
      <Tab.Navigator
        screenOptions={{
          headerShown: false,
          tabBarStyle: {
            backgroundColor: '#fdfaf4',
            borderTopColor: '#e2d9c8',
          },
          tabBarActiveTintColor: '#3d6b4f',
          tabBarInactiveTintColor: '#8a7d6b',
        }}
      >
        <Tab.Screen name="Oggi" component={DailyScreen} options={{ tabBarIcon: () => <Text>📅</Text> }} />
        <Tab.Screen name="Abitudini" component={ManageScreen} options={{ tabBarIcon: () => <Text>✏️</Text> }} />
        <Tab.Screen name="Statistiche" component={StatsScreen} options={{ tabBarIcon: () => <Text>📊</Text> }} />
        <Tab.Screen name="Social" component={SocialScreen} options={{ tabBarIcon: () => <Text>🌍</Text> }} />
      </Tab.Navigator>
    </NavigationContainer>
  );
}

export default function App() {
  return (
    <SafeAreaProvider>
      <AuthProvider>
        <AppNavigator />
      </AuthProvider>
    </SafeAreaProvider>
  );
}