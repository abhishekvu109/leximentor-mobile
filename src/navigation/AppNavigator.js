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

// ── Cashflow screens ──────────────────────────────────────────────────────────
import { LoginScreen } from '../screens/auth/LoginScreen';
import { DashboardScreen } from '../screens/cashflow/DashboardScreen';
import { HouseholdsScreen } from '../screens/cashflow/HouseholdsScreen';
import { HouseholdDetailScreen } from '../screens/cashflow/HouseholdDetailScreen';
import { ExpenseLogsScreen } from '../screens/cashflow/ExpenseLogsScreen';
import { EarningsScreen } from '../screens/cashflow/EarningsScreen';
import { DepositsScreen } from '../screens/cashflow/DepositsScreen';
import { AnalyticsScreen } from '../screens/cashflow/AnalyticsScreen';
import { CategoriesScreen } from '../screens/cashflow/CategoriesScreen';

// ── FitMate screens ───────────────────────────────────────────────────────────
import { DashboardScreen as FitDashboard } from '../screens/fitmate/dashboard/DashboardScreen';
import { RoutinesScreen } from '../screens/fitmate/routines/RoutinesScreen';
import { RoutineDetailScreen } from '../screens/fitmate/routines/RoutineDetailScreen';
import { CreateRoutineScreen } from '../screens/fitmate/routines/CreateRoutineScreen';
import { ExercisesScreen } from '../screens/fitmate/exercises/ExercisesScreen';
import { ExerciseDetailScreen } from '../screens/fitmate/exercises/ExerciseDetailScreen';
import { NutritionScreen } from '../screens/fitmate/nutrition/NutritionScreen';
import { TrainingTypesScreen } from '../screens/fitmate/more/TrainingTypesScreen';
import { BodyPartsScreen } from '../screens/fitmate/more/BodyPartsScreen';

import { colors } from '../theme/colors';
import { colors as fmColors } from '../theme/fitmateColors';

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

// ─── Cashflow tab navigator ───────────────────────────────────────────────────
const CashflowTabs = () => {
  const insets = useSafeAreaInsets();
  const TAB_HEIGHT = 56 + insets.bottom;
  const cfTabOpts = {
    tabBarActiveTintColor: colors.primary,
    tabBarInactiveTintColor: colors.gray400,
    tabBarStyle: { backgroundColor: colors.white, borderTopColor: colors.gray100, borderTopWidth: 1, height: TAB_HEIGHT, paddingBottom: insets.bottom + 2, paddingTop: 6 },
    tabBarLabelStyle: { fontSize: 11, fontWeight: '600' },
    headerShown: false,
  };
  return (
    <Tab.Navigator screenOptions={({ route }) => ({
      ...cfTabOpts,
      tabBarIcon: ({ focused, color, size }) => (
        <Ionicons name={tabIcon(route.name, focused)} size={size} color={color} />
      ),
    })}>
      <Tab.Screen name="Dashboard"  component={DashboardStackNavigator}  options={{ title: 'Dashboard' }} />
      <Tab.Screen name="Households" component={HouseholdsStackNavigator} options={{ title: 'Households' }} />
      <Tab.Screen name="ExpenseLogs" component={ExpenseLogsScreen} options={{ title: 'Expenses', headerShown: true, headerStyle: { backgroundColor: colors.white }, headerTitleStyle: { fontWeight: '700', color: colors.text } }} />
      <Tab.Screen name="Earnings" component={EarningsScreen} options={{ title: 'Earnings', headerShown: true, headerStyle: { backgroundColor: colors.white }, headerTitleStyle: { fontWeight: '700', color: colors.text } }} />
      <Tab.Screen name="More" component={MoreStackNavigator} options={{ title: 'More' }} />
    </Tab.Navigator>
  );
};

// ─── FitMate stacks ───────────────────────────────────────────────────────────
const fmHeader = {
  headerStyle: { backgroundColor: fmColors.white },
  headerTitleStyle: { fontWeight: '700', color: fmColors.text },
  headerTintColor: fmColors.primary,
};

const RoutinesStack = createNativeStackNavigator();
const RoutinesStackNavigator = () => (
  <RoutinesStack.Navigator screenOptions={fmHeader}>
    <RoutinesStack.Screen name="RoutinesList"  component={RoutinesScreen}      options={{ title: 'Routines' }} />
    <RoutinesStack.Screen
      name="RoutineDetail"
      component={RoutineDetailScreen}
      options={({ navigation }) => ({
        title: 'Routine Detail',
        headerLeft: () => (
          <TouchableOpacity onPress={() => navigation.goBack()} style={{ paddingRight: 10 }}>
            <Ionicons name="chevron-back" size={26} color={fmColors.primary} />
          </TouchableOpacity>
        ),
      })}
    />
    <RoutinesStack.Screen name="CreateRoutine" component={CreateRoutineScreen} options={{ title: 'New Routine' }} />
  </RoutinesStack.Navigator>
);

const FmMoreStack = createNativeStackNavigator();
const FmMoreHomeScreen = ({ navigation }) => {
  const { logout } = useAuth();
  const insets = useSafeAreaInsets();
  const items = [
    { label: 'Exercises',      icon: 'barbell-outline', screen: 'Exercises',     color: fmColors.primary },
    { label: 'Training Types', icon: 'list-outline',    screen: 'TrainingTypes', color: fmColors.secondary },
    { label: 'Body Parts',     icon: 'body-outline',    screen: 'BodyParts',     color: fmColors.info },
  ];
  return (
    <View style={[moreStyles.container, { paddingBottom: insets.bottom + 16, backgroundColor: fmColors.background }]}>
      {items.map(item => (
        <TouchableOpacity key={item.screen} style={moreStyles.menuItem} onPress={() => navigation.navigate(item.screen)} activeOpacity={0.7}>
          <View style={[moreStyles.menuIcon, { backgroundColor: item.color + '18' }]}>
            <Ionicons name={item.icon} size={24} color={item.color} />
          </View>
          <Text style={moreStyles.menuLabel}>{item.label}</Text>
          <Ionicons name="chevron-forward" size={20} color={fmColors.gray400} />
        </TouchableOpacity>
      ))}
      <TouchableOpacity style={[moreStyles.menuItem, { marginTop: 20 }]}
        onPress={() => Alert.alert('Sign Out', 'Are you sure?', [{ text: 'Cancel', style: 'cancel' }, { text: 'Sign Out', style: 'destructive', onPress: logout }])}
        activeOpacity={0.7}>
        <View style={[moreStyles.menuIcon, { backgroundColor: fmColors.dangerLight }]}>
          <Ionicons name="log-out-outline" size={24} color={fmColors.danger} />
        </View>
        <Text style={[moreStyles.menuLabel, { color: fmColors.danger }]}>Sign Out</Text>
        <Ionicons name="chevron-forward" size={20} color={fmColors.gray400} />
      </TouchableOpacity>
    </View>
  );
};
const FmMoreStackNavigator = () => (
  <FmMoreStack.Navigator screenOptions={fmHeader}>
    <FmMoreStack.Screen name="FmMoreHome"     component={FmMoreHomeScreen}    options={{ title: 'More' }} />
    <FmMoreStack.Screen name="Exercises"      component={ExercisesScreen}     options={{ title: 'Exercises' }} />
    <FmMoreStack.Screen name="ExerciseDetail" component={ExerciseDetailScreen} options={{ title: 'Exercise' }} />
    <FmMoreStack.Screen name="TrainingTypes"  component={TrainingTypesScreen} options={{ title: 'Training Types' }} />
    <FmMoreStack.Screen name="BodyParts"      component={BodyPartsScreen}     options={{ title: 'Body Parts' }} />
  </FmMoreStack.Navigator>
);

// ─── FitMate tab navigator ────────────────────────────────────────────────────
const FitmateTabs = () => {
  const insets = useSafeAreaInsets();
  const TAB_HEIGHT = 56 + insets.bottom;
  const fmTabIcons = {
    FmDashboard: { active: 'home',       inactive: 'home-outline' },
    Routines:    { active: 'barbell',    inactive: 'barbell-outline' },
    Nutrition:   { active: 'restaurant', inactive: 'restaurant-outline' },
    FmMore:      { active: 'grid',       inactive: 'grid-outline' },
  };
  return (
    <Tab.Navigator screenOptions={({ route }) => ({
      tabBarIcon: ({ focused, color, size }) => {
        const ic = fmTabIcons[route.name];
        return <Ionicons name={focused ? ic?.active : ic?.inactive || 'ellipse-outline'} size={size} color={color} />;
      },
      tabBarActiveTintColor: fmColors.primary,
      tabBarInactiveTintColor: fmColors.gray400,
      tabBarStyle: { backgroundColor: fmColors.white, borderTopColor: fmColors.gray100, borderTopWidth: 1, height: TAB_HEIGHT, paddingBottom: insets.bottom + 2, paddingTop: 6 },
      tabBarLabelStyle: { fontSize: 11, fontWeight: '600' },
      headerShown: false,
    })}>
      <Tab.Screen name="FmDashboard" component={FitDashboard} options={{ title: 'Dashboard', headerShown: false }} />
      <Tab.Screen name="Routines"    component={RoutinesStackNavigator} options={{ title: 'Routines' }} />
      <Tab.Screen name="Nutrition"   component={NutritionScreen} options={{ title: 'Nutrition', headerShown: true, headerStyle: { backgroundColor: fmColors.white }, headerTitleStyle: { fontWeight: '700', color: fmColors.text }, headerTintColor: fmColors.primary }} />
      <Tab.Screen name="FmMore"      component={FmMoreStackNavigator} options={{ title: 'More' }} />
    </Tab.Navigator>
  );
};

// ─── Multi-app Hub (user has both roles) ──────────────────────────────────────
const HubStack = createNativeStackNavigator();

const HubHomeScreen = ({ navigation }) => {
  const { user, logout } = useAuth();
  const insets = useSafeAreaInsets();
  const apps = [
    { id: 'cashflow', label: 'Cashflow', subtitle: 'Track income & expenses', icon: 'wallet-outline', color: colors.primary, bg: colors.primaryLight, screen: 'CashflowApp' },
    { id: 'fitmate',  label: 'FitMate',  subtitle: 'Workouts & nutrition',    icon: 'barbell-outline', color: fmColors.primary, bg: fmColors.primaryLight, screen: 'FitmateApp' },
  ];
  return (
    <View style={[hubStyles.container, { paddingTop: insets.top + 16, paddingBottom: insets.bottom + 24 }]}>
      <View style={hubStyles.header}>
        <View>
          <Text style={hubStyles.title}>LexiMentor</Text>
          <Text style={hubStyles.subtitle}>Hello, {user?.username}!</Text>
        </View>
        <TouchableOpacity onPress={() => Alert.alert('Sign Out', 'Are you sure?', [{ text: 'Cancel', style: 'cancel' }, { text: 'Sign Out', style: 'destructive', onPress: logout }])}>
          <View style={hubStyles.logoutBtn}>
            <Ionicons name="log-out-outline" size={22} color={colors.danger} />
          </View>
        </TouchableOpacity>
      </View>
      <Text style={hubStyles.sectionLabel}>Your Apps</Text>
      {apps.map(app => (
        <TouchableOpacity key={app.id} style={hubStyles.appCard} onPress={() => navigation.navigate(app.screen)} activeOpacity={0.8}>
          <View style={[hubStyles.appIcon, { backgroundColor: app.bg }]}>
            <Ionicons name={app.icon} size={32} color={app.color} />
          </View>
          <View style={hubStyles.appBody}>
            <Text style={hubStyles.appName}>{app.label}</Text>
            <Text style={hubStyles.appSubtitle}>{app.subtitle}</Text>
          </View>
          <Ionicons name="chevron-forward" size={22} color="#9CA3AF" />
        </TouchableOpacity>
      ))}
    </View>
  );
};

const HubNavigator = () => (
  <HubStack.Navigator screenOptions={{ headerShown: false }}>
    <HubStack.Screen name="HubHome"     component={HubHomeScreen} />
    <HubStack.Screen name="CashflowApp" component={CashflowTabs} options={{ animation: 'slide_from_right' }} />
    <HubStack.Screen name="FitmateApp"  component={FitmateTabs}  options={{ animation: 'slide_from_right' }} />
  </HubStack.Navigator>
);

// ─── Auth stack ───────────────────────────────────────────────────────────────
const AuthStack = () => (
  <Stack.Navigator screenOptions={{ headerShown: false }}>
    <Stack.Screen name="Login" component={LoginScreen} />
  </Stack.Navigator>
);

// ─── Root navigator ───────────────────────────────────────────────────────────
export const AppNavigator = () => {
  const { user, loading, hasAccess } = useAuth();
  const insets = useSafeAreaInsets();

  if (loading) {
    return (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.primary, paddingBottom: insets.bottom, paddingTop: insets.top }}>
        <Ionicons name="wallet" size={48} color={colors.white} />
        <Text style={{ color: colors.white, marginTop: 16, fontSize: 18, fontWeight: '700' }}>LexiMentor</Text>
        <ActivityIndicator color={colors.white} style={{ marginTop: 20 }} />
      </View>
    );
  }

  const renderApp = () => {
    if (!user?.authenticated) return <AuthStack />;
    const hasCf = hasAccess('cashflow');
    const hasFm = hasAccess('fitmate');
    if (hasCf && hasFm) return <HubNavigator />;
    if (hasFm) return <FitmateTabs />;
    return <CashflowTabs />; // default / cashflow-only / no recognised role
  };

  return (
    <ToastProvider>
      <NavigationContainer>
        {renderApp()}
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

const hubStyles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F9FAFB', paddingHorizontal: 20 },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 32 },
  title: { fontSize: 24, fontWeight: '800', color: '#111827' },
  subtitle: { fontSize: 14, color: '#6B7280', marginTop: 2 },
  logoutBtn: { width: 40, height: 40, borderRadius: 12, backgroundColor: '#FEE2E2', alignItems: 'center', justifyContent: 'center' },
  sectionLabel: { fontSize: 13, fontWeight: '600', color: '#6B7280', textTransform: 'uppercase', letterSpacing: 0.5, marginBottom: 14 },
  appCard: {
    flexDirection: 'row', alignItems: 'center', gap: 16,
    backgroundColor: '#fff', borderRadius: 20, padding: 20, marginBottom: 16,
    shadowColor: '#000', shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.07, shadowRadius: 8, elevation: 3,
    borderWidth: 1, borderColor: '#F3F4F6',
  },
  appIcon: { width: 60, height: 60, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  appBody: { flex: 1 },
  appName: { fontSize: 18, fontWeight: '700', color: '#111827' },
  appSubtitle: { fontSize: 13, color: '#6B7280', marginTop: 2 },
});
