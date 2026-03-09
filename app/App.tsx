// App.tsx
import { NavigationContainer } from '@react-navigation/native';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { Text } from 'react-native';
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
  if (loading) return null;
  if (!user) return <LoginScreen />;

  return (
    <NavigationContainer>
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