import React, { useState, useEffect, useCallback } from 'react';
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity,
  RefreshControl, ActivityIndicator,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAuth } from '../../../context/AuthContext';
import { useToast } from '../../../context/ToastContext';
import { fetchData, postData } from '../../../services/dataService';
import { API_FM_ANALYTICS, API_FM_ROUTINES } from '../../../constants/api';
import { EmptyState } from '../../../components/common/EmptyState';
import { colors } from '../../../theme/fitmateColors';
import { formatDate, today } from '../../../utils/formatters';

const STATUS_COLORS = {
  completed: { bg: colors.successLight, text: colors.success },
  scheduled: { bg: colors.infoLight, text: colors.info },
  in_progress: { bg: colors.warningLight, text: colors.warning },
  not_started: { bg: colors.gray100, text: colors.textSecondary },
};

const greetingPrefix = () => {
  const h = new Date().getHours();
  if (h < 12) return 'Good morning';
  if (h < 17) return 'Good afternoon';
  return 'Good evening';
};

export const DashboardScreen = ({ navigation }) => {
  const { user } = useAuth();
  const toast = useToast();
  const insets = useSafeAreaInsets();

  const [summary, setSummary] = useState(null);
  const [recentRoutines, setRecentRoutines] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const loadData = useCallback(async () => {
    try {
      const [analyticsRes, routinesRes] = await Promise.all([
        fetchData(`${API_FM_ANALYTICS}/overall?username=${user?.username}`).catch(() => null),
        postData(`${API_FM_ROUTINES}/search`, { username: user?.username, page: 0, size: 5, sortBy: 'routineDate', sortDir: 'desc' }).catch(() => null),
      ]);
      if (analyticsRes) {
        const data = analyticsRes?.data ?? analyticsRes;
        setSummary(data?.summary ?? data);
      }
      const routineList = routinesRes?.data?.content ?? routinesRes?.data ?? routinesRes?.content ?? [];
      setRecentRoutines(Array.isArray(routineList) ? routineList : []);
    } catch (err) {
      toast(err.message, 'error');
    }
  }, [user]);

  const fetchAll = async () => {
    setLoading(true);
    await loadData();
    setLoading(false);
  };

  const onRefresh = async () => {
    setRefreshing(true);
    await loadData();
    setRefreshing(false);
  };

  useEffect(() => { fetchAll(); }, []);

  const StatCard = ({ label, value, icon, color }) => (
    <View style={[styles.statCard, { borderLeftColor: color }]}>
      <View style={[styles.statIcon, { backgroundColor: color + '20' }]}>
        <Ionicons name={icon} size={20} color={color} />
      </View>
      <Text style={styles.statValue}>{value ?? '-'}</Text>
      <Text style={styles.statLabel}>{label}</Text>
    </View>
  );

  const RoutineCard = ({ routine }) => {
    const sc = STATUS_COLORS[routine.status?.toLowerCase()] || STATUS_COLORS.not_started;
    return (
      <TouchableOpacity
        style={styles.routineCard}
        onPress={() => navigation.navigate('Routines', { screen: 'RoutineDetail', params: { routineRefId: routine.refId } })}
        activeOpacity={0.75}
      >
        <View style={styles.routineLeft}>
          <View style={styles.routineIconWrap}>
            <Ionicons name="calendar-outline" size={18} color={colors.primary} />
          </View>
        </View>
        <View style={styles.routineBody}>
          <View style={styles.routineTitleRow}>
            <Text style={styles.routineTitle} numberOfLines={1}>
              {routine.description || 'Workout'}
            </Text>
            <View style={[styles.statusBadge, { backgroundColor: sc.bg }]}>
              <Text style={[styles.statusText, { color: sc.text }]}>{routine.status}</Text>
            </View>
          </View>
          <Text style={styles.routineMeta}>
            {routine.training?.name || '-'}  Â·  {formatDate(routine.workoutDate)}
          </Text>
          <View style={styles.routineStats}>
            <View style={styles.routineStatItem}>
              <Ionicons name="time-outline" size={12} color={colors.textSecondary} />
              <Text style={styles.routineStatText}>{routine.durationInMinutes ?? '-'} min</Text>
            </View>
            <View style={styles.routineStatItem}>
              <Ionicons name="flame-outline" size={12} color={colors.warning} />
              <Text style={styles.routineStatText}>{routine.burntCalories ?? '-'} kcal</Text>
            </View>
          </View>
        </View>
      </TouchableOpacity>
    );
  };

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator color={colors.primary} size="large" />
      </View>
    );
  }

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={{ paddingBottom: insets.bottom + 24 }}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={[colors.primary]} />}
      showsVerticalScrollIndicator={false}
    >
      {/* Header */}
      <View style={[styles.header, { paddingTop: insets.top + 16 }]}>
        <View>
          <Text style={styles.greeting}>{greetingPrefix()}, {user?.username}!</Text>
          <Text style={styles.dateText}>{new Date().toLocaleDateString('en-IN', { weekday: 'long', day: '2-digit', month: 'long' })}</Text>
        </View>
        <View style={styles.headerIcon}>
          <Ionicons name="barbell" size={28} color={colors.white} />
        </View>
      </View>

      {/* Stats */}
      <View style={styles.statsRow}>
        <StatCard label="Workouts" value={summary?.totalRoutinesCompleted} icon="barbell-outline" color={colors.primary} />
        <StatCard label="Calories Burnt" value={summary?.totalCaloriesBurnt} icon="flame-outline" color={colors.warning} />
        <StatCard label="Duration (min)" value={summary?.totalWorkoutDurationMinutes ? Math.round(summary.totalWorkoutDurationMinutes) : null} icon="time-outline" color={colors.info} />
      </View>

      {/* Quick Actions */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Quick Actions</Text>
        <View style={styles.quickActions}>
          <TouchableOpacity
            style={styles.quickBtn}
            onPress={() => navigation.navigate('Routines', { screen: 'CreateRoutine' })}
            activeOpacity={0.8}
          >
            <Ionicons name="add-circle-outline" size={24} color={colors.primary} />
            <Text style={styles.quickBtnText}>New Routine</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.quickBtn}
            onPress={() => navigation.navigate('Nutrition')}
            activeOpacity={0.8}
          >
            <Ionicons name="restaurant-outline" size={24} color={colors.secondary} />
            <Text style={styles.quickBtnText}>Log Food</Text>
          </TouchableOpacity>
        </View>
      </View>

      {/* Recent Routines */}
      <View style={styles.section}>
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>Recent Routines</Text>
          <TouchableOpacity onPress={() => navigation.navigate('Routines')}>
            <Text style={styles.seeAll}>See all</Text>
          </TouchableOpacity>
        </View>
        {recentRoutines.length === 0 ? (
          <EmptyState
            icon="barbell-outline"
            title="No workouts yet"
            message="Start your first routine to see it here!"
          />
        ) : (
          recentRoutines.map((r, i) => <RoutineCard key={r.refId ?? i} routine={r} />)
        )}
      </View>
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.background },

  header: {
    backgroundColor: colors.primary,
    paddingHorizontal: 20,
    paddingBottom: 24,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  greeting: { fontSize: 20, fontWeight: '800', color: colors.white },
  dateText: { fontSize: 13, color: 'rgba(255,255,255,0.8)', marginTop: 2 },
  headerIcon: {
    width: 48, height: 48, borderRadius: 16,
    backgroundColor: 'rgba(255,255,255,0.2)',
    alignItems: 'center', justifyContent: 'center',
  },

  statsRow: {
    flexDirection: 'row',
    padding: 16,
    gap: 10,
    marginTop: -12,
  },
  statCard: {
    flex: 1,
    backgroundColor: colors.white,
    borderRadius: 14,
    padding: 12,
    borderLeftWidth: 3,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 6,
    elevation: 2,
  },
  statIcon: {
    width: 34, height: 34, borderRadius: 10,
    alignItems: 'center', justifyContent: 'center', marginBottom: 8,
  },
  statValue: { fontSize: 20, fontWeight: '800', color: colors.text },
  statLabel: { fontSize: 11, color: colors.textSecondary, marginTop: 2 },

  section: { paddingHorizontal: 16, marginTop: 8 },
  sectionHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 },
  sectionTitle: { fontSize: 16, fontWeight: '700', color: colors.text, marginBottom: 12 },
  seeAll: { fontSize: 13, color: colors.primary, fontWeight: '600' },

  quickActions: { flexDirection: 'row', gap: 12, marginBottom: 8 },
  quickBtn: {
    flex: 1, flexDirection: 'row', alignItems: 'center', gap: 8,
    backgroundColor: colors.white, borderRadius: 14, padding: 14,
    borderWidth: 1, borderColor: colors.gray100,
    shadowColor: '#000', shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05, shadowRadius: 4, elevation: 1,
  },
  quickBtnText: { fontSize: 13, fontWeight: '600', color: colors.text },

  routineCard: {
    flexDirection: 'row', gap: 12,
    backgroundColor: colors.white, borderRadius: 14, padding: 14, marginBottom: 10,
    shadowColor: '#000', shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06, shadowRadius: 6, elevation: 2,
    borderWidth: 1, borderColor: colors.gray100,
  },
  routineLeft: {},
  routineIconWrap: {
    width: 40, height: 40, borderRadius: 12,
    backgroundColor: colors.primaryLight,
    alignItems: 'center', justifyContent: 'center',
  },
  routineBody: { flex: 1 },
  routineTitleRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 },
  routineTitle: { fontSize: 14, fontWeight: '700', color: colors.text, flex: 1 },
  statusBadge: { borderRadius: 8, paddingHorizontal: 8, paddingVertical: 3, marginLeft: 8 },
  statusText: { fontSize: 11, fontWeight: '700' },
  routineMeta: { fontSize: 12, color: colors.textSecondary, marginBottom: 6 },
  routineStats: { flexDirection: 'row', gap: 14 },
  routineStatItem: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  routineStatText: { fontSize: 12, color: colors.textSecondary },
});

