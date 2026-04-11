import React from 'react';
import {
  ActivityIndicator, View, Text, TouchableOpacity, StyleSheet, Alert,
} from 'react-native';
import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';

import { useAuth } from '../context/AuthContext';
import { ToastProvider } from '../context/ToastContext';
import { LoginScreen } from '../screens/auth/LoginScreen';
import { DashboardScreen } from '../screens/cashflow/DashboardScreen';
import { HouseholdsScreen } from '../screens/cashflow/HouseholdsScreen';
import { HouseholdDetailScreen } from '../screens/cashflow/HouseholdDetailScreen';
import { ExpenseLogsScreen } from '../screens/cashflow/ExpenseLogsScreen';
import { EarningsScreen } from '../screens/cashflow/EarningsScreen';
import { DepositsScreen } from '../screens/cashflow/DepositsScreen';
import { AnalyticsScreen } from '../screens/cashflow/AnalyticsScreen';
import { CategoriesScreen } from '../screens/cashflow/CategoriesScreen';
import { colors } from '../theme/colors';

const Stack = createNativeStackNavigator();
const Tab = createBottomTabNavigator();

const tabIcon = (routeName, focused) => {
  const icons = {
    Dashboard:  focused ? 'home'        : 'home-outline',
    Households: focused ? 'people'      : 'people-outline',
    ExpenseLogs:focused ? 'receipt'     : 'receipt-outline',
    Earnings:   focused ? 'trending-up' : 'trending-up-outline',
    More:       focused ? 'grid'        : 'grid-outline',
  };
  return icons[routeName] || 'ellipse-outline';
};

// ─── More stack ───────────────────────────────────────────────────────────────
const MoreStack = createNativeStackNavigator();

const MoreHomeScreen = ({ navigation }) => {
  const { logout } = useAuth();
  const insets = useSafeAreaInsets();
  const menuItems = [
    { label: 'Deposits',   icon: 'save-outline',      screen: 'Deposits',   color: colors.info },
    { label: 'Analytics',  icon: 'analytics-outline', screen: 'Analytics',  color: colors.primary },
    { label: 'Categories', icon: 'pricetag-outline',  screen: 'Categories', color: colors.warning },
  ];

  return (
    <View style={[moreStyles.container, { paddingBottom: insets.bottom + 16 }]}>
      {menuItems.map((item) => (
        <TouchableOpacity
          key={item.screen}
          style={moreStyles.menuItem}
          onPress={() => navigation.navigate(item.screen)}
          activeOpacity={0.7}
        >
          <View style={[moreStyles.menuIcon, { backgroundColor: item.color + '18' }]}>
            <Ionicons name={item.icon} size={24} color={item.color} />
          </View>
          <Text style={moreStyles.menuLabel}>{item.label}</Text>
          <Ionicons name="chevron-forward" size={20} color={colors.gray400} />
        </TouchableOpacity>
      ))}

      <TouchableOpacity
        style={[moreStyles.menuItem, { marginTop: 20 }]}
        onPress={() =>
          Alert.alert('Sign Out', 'Are you sure?', [
            { text: 'Cancel', style: 'cancel' },
            { text: 'Sign Out', style: 'destructive', onPress: logout },
          ])
        }
        activeOpacity={0.7}
      >
        <View style={[moreStyles.menuIcon, { backgroundColor: colors.dangerLight }]}>
          <Ionicons name="log-out-outline" size={24} color={colors.danger} />
        </View>
        <Text style={[moreStyles.menuLabel, { color: colors.danger }]}>Sign Out</Text>
        <Ionicons name="chevron-forward" size={20} color={colors.gray400} />
      </TouchableOpacity>
    </View>
  );
};

const MoreStackNavigator = () => (
  <MoreStack.Navigator
    screenOptions={{
      headerStyle: { backgroundColor: colors.white },
      headerTitleStyle: { fontWeight: '700', color: colors.text },
      headerTintColor: colors.primary,
    }}
  >
    <MoreStack.Screen name="MoreHome"   component={MoreHomeScreen}   options={{ title: 'More' }} />
    <MoreStack.Screen name="Deposits"   component={DepositsScreen}   options={{ title: 'Deposits' }} />
    <MoreStack.Screen name="Analytics"  component={AnalyticsScreen}  options={{ title: 'Analytics' }} />
    <MoreStack.Screen name="Categories" component={CategoriesScreen} options={{ title: 'Categories' }} />
  </MoreStack.Navigator>
);

// ─── Households stack ─────────────────────────────────────────────────────────
const HouseholdsStack = createNativeStackNavigator();
const HouseholdsStackNavigator = () => (
  <HouseholdsStack.Navigator
    screenOptions={{
      headerStyle: { backgroundColor: colors.white },
      headerTitleStyle: { fontWeight: '700', color: colors.text },
      headerTintColor: colors.primary,
    }}
  >
    <HouseholdsStack.Screen name="HouseholdsList" component={HouseholdsScreen} options={{ title: 'Households' }} />
    <HouseholdsStack.Screen
      name="HouseholdDetail"
      component={HouseholdDetailScreen}
      options={({ route }) => ({ title: route.params?.household?.name || 'Household' })}
    />
    <HouseholdsStack.Screen name="Categories" component={CategoriesScreen} options={{ title: 'Categories' }} />
  </HouseholdsStack.Navigator>
);

// ─── Dashboard stack ──────────────────────────────────────────────────────────
const DashboardStack = createNativeStackNavigator();
const DashboardStackNavigator = () => (
  <DashboardStack.Navigator
    screenOptions={{
      headerStyle: { backgroundColor: colors.primary },
      headerTitleStyle: { fontWeight: '700', color: colors.white },
      headerTintColor: colors.white,
    }}
  >
    <DashboardStack.Screen name="DashboardHome" component={DashboardScreen}       options={{ title: 'Cashflow' }} />
    <DashboardStack.Screen
      name="HouseholdDetail"
      component={HouseholdDetailScreen}
      options={({ route }) => ({ title: route.params?.household?.name || 'Household' })}
    />
    <DashboardStack.Screen name="ExpenseLogs" component={ExpenseLogsScreen}  options={{ title: 'Expense Logs' }} />
    <DashboardStack.Screen name="Households"  component={HouseholdsScreen}   options={{ title: 'Households' }} />
    <DashboardStack.Screen name="Categories"  component={CategoriesScreen}   options={{ title: 'Categories' }} />
  </DashboardStack.Navigator>
);

// ─── Main tab navigator ───────────────────────────────────────────────────────
// Must be a named function (not an arrow at module scope) so it can use hooks.
const MainTabs = () => {
  const insets = useSafeAreaInsets();

  // The visible tab icon + label area is 56 px tall.
  // Add the device's bottom inset (gesture bar / button bar) on top of that.
  const TAB_HEIGHT = 56 + insets.bottom;

  return (
    <Tab.Navigator
      screenOptions={({ route }) => ({
        tabBarIcon: ({ focused, color, size }) => (
          <Ionicons name={tabIcon(route.name, focused)} size={size} color={color} />
        ),
        tabBarActiveTintColor:   colors.primary,
        tabBarInactiveTintColor: colors.gray400,
        tabBarStyle: {
          backgroundColor: colors.white,
          borderTopColor:  colors.gray100,
          borderTopWidth:  1,
          height:          TAB_HEIGHT,
          // Leave room at bottom for the gesture / nav bar
          paddingBottom:   insets.bottom + 2,
          paddingTop:      6,
        },
        tabBarLabelStyle: { fontSize: 11, fontWeight: '600' },
        headerShown: false,
      })}
    >
      <Tab.Screen name="Dashboard"  component={DashboardStackNavigator}  options={{ title: 'Dashboard' }} />
      <Tab.Screen name="Households" component={HouseholdsStackNavigator} options={{ title: 'Households' }} />
      <Tab.Screen
        name="ExpenseLogs"
        component={ExpenseLogsScreen}
        options={{
          title: 'Expenses',
          headerShown: true,
          headerStyle:      { backgroundColor: colors.white },
          headerTitleStyle: { fontWeight: '700', color: colors.text },
        }}
      />
      <Tab.Screen
        name="Earnings"
        component={EarningsScreen}
        options={{
          title: 'Earnings',
          headerShown: true,
          headerStyle:      { backgroundColor: colors.white },
          headerTitleStyle: { fontWeight: '700', color: colors.text },
        }}
      />
      <Tab.Screen name="More" component={MoreStackNavigator} options={{ title: 'More' }} />
    </Tab.Navigator>
  );
};

// ─── Auth stack ───────────────────────────────────────────────────────────────
const AuthStack = () => (
  <Stack.Navigator screenOptions={{ headerShown: false }}>
    <Stack.Screen name="Login" component={LoginScreen} />
  </Stack.Navigator>
);

// ─── Root navigator ───────────────────────────────────────────────────────────
export const AppNavigator = () => {
  const { user, loading } = useAuth();
  const insets = useSafeAreaInsets();

  if (loading) {
    return (
      <View style={{
        flex: 1,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: colors.primary,
        paddingBottom: insets.bottom,
        paddingTop: insets.top,
      }}>
        <Ionicons name="wallet" size={48} color={colors.white} />
        <Text style={{ color: colors.white, marginTop: 16, fontSize: 18, fontWeight: '700' }}>
          LexiMentor
        </Text>
        <ActivityIndicator color={colors.white} style={{ marginTop: 20 }} />
      </View>
    );
  }

  return (
    <ToastProvider>
      <NavigationContainer>
        {user?.authenticated ? <MainTabs /> : <AuthStack />}
      </NavigationContainer>
    </ToastProvider>
  );
};

// ─── Styles ───────────────────────────────────────────────────────────────────
const moreStyles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background, padding: 20 },
  menuItem: {
    flexDirection: 'row', alignItems: 'center', gap: 14,
    backgroundColor: colors.white, borderRadius: 16, padding: 16, marginBottom: 12,
    shadowColor: '#000', shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05, shadowRadius: 4, elevation: 2,
    borderWidth: 1, borderColor: colors.gray100,
  },
  menuIcon: { width: 44, height: 44, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  menuLabel: { flex: 1, fontSize: 16, fontWeight: '600', color: colors.text },
});
