import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  View, Text, StyleSheet, FlatList, TouchableOpacity,
  RefreshControl, Alert, ActivityIndicator, ScrollView, Platform,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '../../../context/AuthContext';
import { useToast } from '../../../context/ToastContext';
import { postData, deleteData } from '../../../services/dataService';
import { API_FM_ROUTINES } from '../../../constants/api';
import { EmptyState } from '../../../components/common/EmptyState';
import { BottomSheet } from '../../../components/common/BottomSheet';
import { DatePickerInput } from '../../../components/common/DatePickerInput';
import { Button } from '../../../components/common/Button';
import { colors } from '../../../theme/fitmateColors';
import { formatDate, getCurrentMonthDates } from '../../../utils/formatters';

const PAGE_SIZE = 10;

const STATUS_TABS = [
  { label: 'All', value: 'all' },
  { label: 'Pending', value: 'pending' },
  { label: 'Completed', value: 'completed' },
];

const STATUS_COLORS = {
  completed: { bg: colors.successLight, text: colors.success },
  scheduled: { bg: colors.infoLight, text: colors.info },
  in_progress: { bg: colors.warningLight, text: colors.warning },
  not_started: { bg: colors.gray100, text: colors.textSecondary },
};

export const RoutinesScreen = ({ navigation }) => {
  const { user } = useAuth();
  const toast = useToast();

  const [allRoutines, setAllRoutines] = useState([]);
  const [displayedRoutines, setDisplayedRoutines] = useState([]);
  const [currentPage, setCurrentPage] = useState(1);
  const [loadingMore, setLoadingMore] = useState(false);

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [showFilter, setShowFilter] = useState(false);
  const [statusTab, setStatusTab] = useState('all');

  const { from, to } = getCurrentMonthDates();
  const [filter, setFilter] = useState({ workoutDateFrom: from, workoutDateTo: to });

  // Client-side status filtering matching web UI (all / pending / completed)
  const filteredRoutines = useMemo(() => {
    if (statusTab === 'completed') return allRoutines.filter(r => r.status?.toLowerCase() === 'completed');
    if (statusTab === 'pending') return allRoutines.filter(r => r.status?.toLowerCase() !== 'completed');
    return allRoutines;
  }, [allRoutines, statusTab]);

  const totalCount = filteredRoutines.length;
  const hasMore = displayedRoutines.length < totalCount;

  const loadRoutines = useCallback(async () => {
    try {
      const payload = {
        username: user?.username,
        ...(filter.workoutDateFrom && { workoutDateFrom: filter.workoutDateFrom }),
        ...(filter.workoutDateTo && { workoutDateTo: filter.workoutDateTo }),
        page: 0,
        size: 200,
        sortBy: 'routineDate',
        sortDir: 'desc',
      };
      const res = await postData(`${API_FM_ROUTINES}/search`, payload);
      const list = res?.data?.content ?? res?.data ?? res?.content ?? [];
      setAllRoutines(Array.isArray(list) ? list : []);
      setCurrentPage(1);
    } catch (err) {
      toast(err.message, 'error');
    }
  }, [user, filter]);

  const fetchAll = async () => {
    setLoading(true);
    await loadRoutines();
    setLoading(false);
  };

  const onRefresh = async () => {
    setRefreshing(true);
    await loadRoutines();
    setRefreshing(false);
  };

  useEffect(() => { fetchAll(); }, []);

  // Re-slice when tab or underlying data changes
  useEffect(() => {
    setCurrentPage(1);
    setDisplayedRoutines(filteredRoutines.slice(0, PAGE_SIZE));
  }, [filteredRoutines]);

  const loadNextPage = useCallback(() => {
    if (loadingMore || !hasMore) return;
    setLoadingMore(true);
    const nextPage = currentPage + 1;
    setCurrentPage(nextPage);
    setDisplayedRoutines(filteredRoutines.slice(0, nextPage * PAGE_SIZE));
    setLoadingMore(false);
  }, [loadingMore, hasMore, currentPage, filteredRoutines]);

  const handleDelete = (routine) => {
    Alert.alert('Delete Routine', `Delete "${routine.description || 'this routine'}"?`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete', style: 'destructive',
        onPress: async () => {
          try {
            await deleteData(API_FM_ROUTINES, [{ refId: String(routine.refId) }]);
            toast('Routine deleted');
            await loadRoutines();
          } catch (err) { toast(err.message, 'error'); }
        },
      },
    ]);
  };

  const applyFilter = async () => {
    setShowFilter(false);
    setLoading(true);
    await loadRoutines();
    setLoading(false);
  };

  const renderFooter = () => {
    if (!hasMore && totalCount > 0) {
      return (
        <View style={styles.footerEnd}>
          <Text style={styles.footerEndText}>Showing all {totalCount} routine{totalCount !== 1 ? 's' : ''}</Text>
        </View>
      );
    }
    if (!hasMore) return null;
    return (
      <View style={styles.footerLoader}>
        {loadingMore ? (
          <ActivityIndicator color={colors.primary} size="small" />
        ) : (
          <TouchableOpacity style={styles.loadMoreBtn} onPress={loadNextPage}>
            <Ionicons name="chevron-down-circle-outline" size={18} color={colors.primary} />
            <Text style={styles.loadMoreText}>Load more · {totalCount - displayedRoutines.length} remaining</Text>
          </TouchableOpacity>
        )}
      </View>
    );
  };

  const renderItem = ({ item: routine }) => {
    const sc = STATUS_COLORS[routine.status?.toLowerCase()] || STATUS_COLORS.not_started;
    const drillCount = routine.drills?.length ?? 0;
    return (
      <TouchableOpacity
        style={styles.card}
        onPress={() => navigation.navigate('RoutineDetail', { routineRefId: routine.refId })}
        activeOpacity={0.8}
      >
        <View style={styles.cardLeft}>
          <View style={styles.cardIcon}>
            <Ionicons name="calendar-outline" size={18} color={colors.primary} />
          </View>
        </View>
        <View style={styles.cardBody}>
          <View style={styles.cardTitleRow}>
            <Text style={styles.cardTitle} numberOfLines={1}>{routine.description || 'Workout'}</Text>
            <View style={[styles.statusBadge, { backgroundColor: sc.bg }]}>
              <Text style={[styles.statusText, { color: sc.text }]}>{routine.status}</Text>
            </View>
          </View>
          <Text style={styles.cardMeta}>
            {routine.training?.name || '-'}  ·  {formatDate(routine.workoutDate)}
          </Text>
          <View style={styles.cardStats}>
            <View style={styles.statItem}>
              <Ionicons name="time-outline" size={12} color={colors.textSecondary} />
              <Text style={styles.statText}>{routine.durationInMinutes ?? '-'} min</Text>
            </View>
            <View style={styles.statItem}>
              <Ionicons name="flame-outline" size={12} color={colors.warning} />
              <Text style={styles.statText}>{routine.burntCalories ?? '-'} kcal</Text>
            </View>
            <View style={styles.statItem}>
              <Ionicons name="barbell-outline" size={12} color={colors.info} />
              <Text style={styles.statText}>{drillCount} drills</Text>
            </View>
          </View>
        </View>
        <View style={styles.cardActions}>
          <TouchableOpacity
            onPress={() => navigation.navigate('CreateRoutine', { routine })}
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            style={styles.actionBtn}
          >
            <Ionicons name="pencil-outline" size={16} color={colors.primary} />
          </TouchableOpacity>
          <TouchableOpacity
            onPress={() => handleDelete(routine)}
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            style={styles.actionBtn}
          >
            <Ionicons name="trash-outline" size={16} color={colors.danger} />
          </TouchableOpacity>
        </View>
      </TouchableOpacity>
    );
  };

  return (
    <View style={styles.container}>
      {/* Summary bar */}
      <View style={styles.summaryBar}>
        <View>
          <Text style={styles.summaryLabel}>Routines</Text>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <Text style={styles.summaryValue}>{totalCount}</Text>
            {totalCount > 0 && (
              <Text style={styles.pageChip}>{displayedRoutines.length} / {totalCount}</Text>
            )}
          </View>
        </View>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
          <TouchableOpacity style={styles.filterBtn} onPress={() => setShowFilter(true)}>
            <Ionicons name="filter-outline" size={18} color={colors.primary} />
            <Text style={styles.filterText}>Filter</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.addFab}
            onPress={() => navigation.navigate('CreateRoutine', {})}
          >
            <Ionicons name="add" size={22} color={colors.white} />
          </TouchableOpacity>
        </View>
      </View>

      {/* Status Tabs */}
      <View style={styles.tabsRow}>
        {STATUS_TABS.map(tab => {
          const active = statusTab === tab.value;
          return (
            <TouchableOpacity
              key={tab.value}
              style={[styles.tab, active && styles.tabActive]}
              onPress={() => setStatusTab(tab.value)}
              activeOpacity={0.8}
            >
              <Text style={[styles.tabText, active && styles.tabTextActive]}>
                {tab.label}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>

      {loading ? (
        <View style={styles.center}><ActivityIndicator color={colors.primary} size="large" /></View>
      ) : (
        <FlatList
          data={displayedRoutines}
          keyExtractor={item => String(item.refId)}
          renderItem={renderItem}
          contentContainerStyle={styles.listContent}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={[colors.primary]} />}
          showsVerticalScrollIndicator={false}
          onEndReached={loadNextPage}
          onEndReachedThreshold={0.3}
          ListFooterComponent={renderFooter}
          ListEmptyComponent={
            <EmptyState icon="barbell-outline" title="No routines found" message="Create your first routine or adjust filters" />
          }
        />
      )}

      {/* Filter Sheet — date range only */}
      <BottomSheet visible={showFilter} onClose={() => setShowFilter(false)} title="Filter by Date">
        <DatePickerInput
          label="From Date"
          value={filter.workoutDateFrom}
          onChange={v => setFilter(f => ({ ...f, workoutDateFrom: v }))}
        />
        <DatePickerInput
          label="To Date"
          value={filter.workoutDateTo}
          onChange={v => setFilter(f => ({ ...f, workoutDateTo: v }))}
        />
        <Button title="Apply Filter" onPress={applyFilter} style={{ marginTop: 8 }} />
        <Button title="Reset" onPress={() => {
          const { from, to } = getCurrentMonthDates();
          setFilter({ workoutDateFrom: from, workoutDateTo: to });
        }} variant="secondary" style={{ marginTop: 10 }} />
      </BottomSheet>
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },

  summaryBar: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    backgroundColor: colors.white, paddingHorizontal: 20, paddingVertical: 14,
    borderBottomWidth: 1, borderBottomColor: colors.gray100,
  },
  summaryLabel: { fontSize: 12, color: colors.textSecondary },
  summaryValue: { fontSize: 22, fontWeight: '800', color: colors.text, marginTop: 2 },
  pageChip: {
    fontSize: 11, color: colors.primary, fontWeight: '600',
    backgroundColor: colors.primaryLight, borderRadius: 8,
    paddingHorizontal: 8, paddingVertical: 3,
  },
  filterBtn: {
    flexDirection: 'row', alignItems: 'center', gap: 5,
    borderWidth: 1, borderColor: colors.primary, borderRadius: 10,
    paddingHorizontal: 12, paddingVertical: 7,
  },
  filterText: { fontSize: 13, color: colors.primary, fontWeight: '600' },
  addFab: {
    width: 42, height: 42, borderRadius: 14,
    backgroundColor: colors.primary,
    alignItems: 'center', justifyContent: 'center',
  },

  tabsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 10,
    backgroundColor: colors.white,
    borderBottomWidth: 1,
    borderBottomColor: colors.gray100,
  },
  tab: {
    marginRight: 8,
    paddingHorizontal: 20,
    paddingVertical: 8,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: colors.gray300,
    backgroundColor: colors.white,
  },
  tabActive: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  tabText: { fontSize: 13, fontWeight: '600', color: colors.textSecondary },
  tabTextActive: { fontSize: 13, fontWeight: '600', color: colors.white },

  listContent: { padding: 16, paddingBottom: 30 },

  card: {
    flexDirection: 'row', alignItems: 'flex-start', gap: 10,
    backgroundColor: colors.white, borderRadius: 16, padding: 14, marginBottom: 10,
    shadowColor: '#000', shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06, shadowRadius: 6, elevation: 2,
    borderWidth: 1, borderColor: colors.gray100,
  },
  cardLeft: {},
  cardIcon: {
    width: 40, height: 40, borderRadius: 12,
    backgroundColor: colors.primaryLight,
    alignItems: 'center', justifyContent: 'center',
  },
  cardBody: { flex: 1 },
  cardTitleRow: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4,
  },
  cardTitle: { fontSize: 14, fontWeight: '700', color: colors.text, flex: 1 },
  statusBadge: { borderRadius: 8, paddingHorizontal: 8, paddingVertical: 3, marginLeft: 6 },
  statusText: { fontSize: 11, fontWeight: '700' },
  cardMeta: { fontSize: 12, color: colors.textSecondary, marginBottom: 6 },
  cardStats: { flexDirection: 'row', gap: 12 },
  statItem: { flexDirection: 'row', alignItems: 'center', gap: 3 },
  statText: { fontSize: 11, color: colors.textSecondary },
  cardActions: { justifyContent: 'flex-start', gap: 8, paddingTop: 2 },
  actionBtn: {
    width: 30, height: 30, borderRadius: 8,
    alignItems: 'center', justifyContent: 'center',
    backgroundColor: colors.gray100,
  },

  footerLoader: { paddingVertical: 16, alignItems: 'center' },
  loadMoreBtn: {
    flexDirection: 'row', alignItems: 'center', gap: 8,
    backgroundColor: colors.white, borderRadius: 12,
    paddingHorizontal: 20, paddingVertical: 10,
    borderWidth: 1, borderColor: colors.primary,
  },
  loadMoreText: { fontSize: 13, color: colors.primary, fontWeight: '600' },
  footerEnd: { paddingVertical: 20, alignItems: 'center' },
  footerEndText: { fontSize: 12, color: colors.textSecondary },

  filterLabel: { fontSize: 13, fontWeight: '600', color: colors.textSecondary, marginBottom: 6 },
  filterSelect: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    borderWidth: 1.5, borderColor: colors.gray200, borderRadius: 12,
    backgroundColor: colors.white, paddingHorizontal: 14, paddingVertical: 13,
  },
  filterSelectText: { fontSize: 15, color: colors.text },
});
