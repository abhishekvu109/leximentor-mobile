import React, { useState, useEffect, useCallback } from 'react';
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity,
  RefreshControl, ActivityIndicator, Alert,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAuth } from '../../../context/AuthContext';
import { useToast } from '../../../context/ToastContext';
import { fetchData, deleteData } from '../../../services/dataService';
import { API_FM_NUTRITION } from '../../../constants/api';
import { EmptyState } from '../../../components/common/EmptyState';
import { AddFoodSheet } from './AddFoodSheet';
import { BatchLogModal } from './BatchLogModal';
import { NutritionGoalSheet } from './NutritionGoalSheet';
import { colors } from '../../../theme/fitmateColors';
import { toISODateString } from '../../../utils/formatters';

const MEAL_TYPES = ['BREAKFAST', 'LUNCH', 'DINNER', 'SNACK'];

const MEAL_ICONS = {
  BREAKFAST: 'sunny-outline',
  LUNCH: 'restaurant-outline',
  DINNER: 'moon-outline',
  SNACK: 'cafe-outline',
};

const addDays = (dateStr, days) => {
  const parts = dateStr.split('-').map(Number);
  const d = new Date(parts[0], parts[1] - 1, parts[2]);
  d.setDate(d.getDate() + days);
  return toISODateString(d);
};

const displayDate = (dateStr) => {
  const parts = dateStr.split('-').map(Number);
  const d = new Date(parts[0], parts[1] - 1, parts[2]);
  const today = new Date();
  const todayStr = toISODateString(today);
  const yd = new Date(today); yd.setDate(yd.getDate() - 1);
  const yStr = toISODateString(yd);
  if (dateStr === todayStr) return 'Today';
  if (dateStr === yStr) return 'Yesterday';
  return d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short' });
};

export const NutritionScreen = () => {
  const { user } = useAuth();
  const toast = useToast();
  const insets = useSafeAreaInsets();

  const [selectedDate, setSelectedDate] = useState(toISODateString(new Date()));
  const [summary, setSummary] = useState(null);
  const [goal, setGoal] = useState(null);
  const [entries, setEntries] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const [showAddFood, setShowAddFood] = useState(false);
  const [addFoodMealType, setAddFoodMealType] = useState('BREAKFAST');
  const [editingEntry, setEditingEntry] = useState(null);
  const [showGoal, setShowGoal] = useState(false);
  const [showBatchLog, setShowBatchLog] = useState(false);

  const loadData = useCallback(async () => {
    try {
      const [summaryRes, entriesRes, goalRes] = await Promise.all([
        fetchData(`${API_FM_NUTRITION}/summary/daily?username=${user?.username}&date=${selectedDate}`).catch(() => null),
        fetchData(`${API_FM_NUTRITION}/entries?username=${user?.username}&fromDate=${selectedDate}&toDate=${selectedDate}`).catch(() => null),
        fetchData(`${API_FM_NUTRITION}/goals?username=${user?.username}`).catch(() => null),
      ]);
      setSummary(summaryRes?.data ?? summaryRes);
      setGoal(goalRes?.data ?? goalRes);
      const entryList = entriesRes?.data?.content ?? entriesRes?.data ?? entriesRes?.content ?? entriesRes ?? [];
      setEntries(Array.isArray(entryList) ? entryList : []);
    } catch (err) {
      toast(err.message, 'error');
    }
  }, [user, selectedDate]);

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

  useEffect(() => { fetchAll(); }, [selectedDate]);

  const handleDeleteEntry = (entry) => {
    Alert.alert('Delete Entry', `Delete "${entry.foodName || 'entry'}"?`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete', style: 'destructive',
        onPress: async () => {
          try {
            await deleteData(`${API_FM_NUTRITION}/entries/${entry.refId}?username=${user?.username}`);
            toast('Entry deleted');
            await loadData();
          } catch (err) { toast(err.message, 'error'); }
        },
      },
    ]);
  };

  const openAddFood = (mealType) => {
    setEditingEntry(null);
    setAddFoodMealType(mealType);
    setShowAddFood(true);
  };

  const openEditFood = (entry) => {
    setEditingEntry(entry);
    setShowAddFood(true);
  };

  const entriesForMeal = (mealType) =>
    entries.filter(e => (e.mealType || '').toUpperCase() === mealType);

  const CalorieBar = ({ consumed, target }) => {
    const pct = target > 0 ? Math.min((consumed || 0) / target, 1) : 0;
    return (
      <View style={styles.calBarWrap}>
        <View style={styles.calBarTrack}>
          <View style={[styles.calBarFill, { width: `${pct * 100}%` }]} />
        </View>
        <View style={styles.calBarLabels}>
          <Text style={styles.calBarLabel}>{consumed ?? 0} consumed</Text>
          <Text style={styles.calBarLabel}>{target ?? 0} target</Text>
        </View>
      </View>
    );
  };

  const MacroItem = ({ label, consumed, target, color }) => {
    const pct = target > 0 ? Math.min(100, Math.round(((consumed || 0) / target) * 100)) : 0;
    return (
      <View style={styles.macroItem}>
        <Text style={[styles.macroLabel, { color }]}>{label}</Text>
        <Text style={styles.macroValue}>{consumed ?? 0}g</Text>
        <Text style={styles.macroTarget}>/ {target ?? '-'}g</Text>
        {target > 0 && (
          <>
            <View style={styles.macroBarTrack}>
              <View style={[styles.macroBarFill, { width: `${pct}%`, backgroundColor: color }]} />
            </View>
            <Text style={[styles.macroPct, { color }]}>{pct}%</Text>
          </>
        )}
      </View>
    );
  };

  const calorieTarget = summary?.caloriesTarget ?? goal?.dailyCaloriesTarget;
  const calorieConsumed = summary?.consumedCalories ?? 0;
  const caloriesPct = calorieTarget > 0 ? Math.round((calorieConsumed / calorieTarget) * 100) : null;
  const statusBadge = caloriesPct === null ? null
    : caloriesPct > 110 ? { label: 'Over Target', color: colors.danger, bg: colors.dangerLight }
    : caloriesPct >= 90  ? { label: 'On Track',    color: colors.success, bg: colors.successLight }
    :                       { label: 'Under Target', color: colors.warning, bg: colors.warningLight };

  if (loading) {
    return <View style={styles.center}><ActivityIndicator color={colors.primary} size="large" /></View>;
  }

  return (
    <View style={styles.container}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: insets.bottom + 30 }}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={[colors.primary]} />}
      >
        {/* Date Selector */}
        <View style={styles.datePicker}>
          <TouchableOpacity onPress={() => setSelectedDate(d => addDays(d, -1))} style={styles.dateArrow}>
            <Ionicons name="chevron-back" size={22} color={colors.primary} />
          </TouchableOpacity>
          <View style={styles.dateCenter}>
            <Ionicons name="calendar-outline" size={16} color={colors.primary} />
            <Text style={styles.dateText}>{displayDate(selectedDate)}</Text>
          </View>
          <TouchableOpacity
            onPress={() => setSelectedDate(d => addDays(d, 1))}
            style={styles.dateArrow}
            disabled={selectedDate >= toISODateString(new Date())}
          >
            <Ionicons name="chevron-forward" size={22} color={selectedDate >= toISODateString(new Date()) ? colors.gray300 : colors.primary} />
          </TouchableOpacity>
        </View>

        {/* Calorie Summary */}
        <View style={styles.summaryCard}>
          <View style={styles.summaryHeader}>
            <Text style={styles.summaryTitle}>Daily Calories</Text>
            <View style={styles.summaryActions}>
              <TouchableOpacity onPress={() => setShowBatchLog(true)} style={styles.batchBtn}>
                <Ionicons name="list-outline" size={14} color={colors.secondary} />
                <Text style={styles.batchBtnText}>Batch Log</Text>
              </TouchableOpacity>
              <TouchableOpacity onPress={() => setShowGoal(true)} style={styles.goalBtn}>
                <Ionicons name="settings-outline" size={16} color={colors.primary} />
                <Text style={styles.goalBtnText}>Set Goal</Text>
              </TouchableOpacity>
            </View>
          </View>
          <View style={styles.calRow}>
            <Text style={styles.calConsumed}>{calorieConsumed}</Text>
            <Text style={styles.calSep}> / </Text>
            <Text style={styles.calTarget}>{calorieTarget ?? '-'} kcal</Text>
            {statusBadge && (
              <View style={[styles.statusBadge, { backgroundColor: statusBadge.bg }]}>
                <Text style={[styles.statusBadgeText, { color: statusBadge.color }]}>
                  {statusBadge.label}
                </Text>
              </View>
            )}
          </View>
          <CalorieBar consumed={calorieConsumed} target={calorieTarget} />

          <View style={styles.macrosRow}>
            <MacroItem label="Protein" consumed={summary?.consumedProtein} target={goal?.proteinTarget} color={colors.info} />
            <View style={styles.macroDivider} />
            <MacroItem label="Carbs" consumed={summary?.consumedCarbs} target={goal?.carbTarget} color={colors.warning} />
            <View style={styles.macroDivider} />
            <MacroItem label="Fat" consumed={summary?.consumedFat} target={goal?.fatTarget} color={colors.danger} />
          </View>
        </View>

        {/* Meal Sections */}
        {MEAL_TYPES.map(mealType => {
          const mealEntries = entriesForMeal(mealType);
          const mealCalories = mealEntries.reduce((s, e) => s + (e.calories || 0), 0);
          return (
            <View key={mealType} style={styles.mealSection}>
              <View style={styles.mealHeader}>
                <View style={styles.mealTitleRow}>
                  <View style={styles.mealIcon}>
                    <Ionicons name={MEAL_ICONS[mealType]} size={16} color={colors.primary} />
                  </View>
                  <Text style={styles.mealTitle}>{mealType}</Text>
                  {mealCalories > 0 && (
                    <Text style={styles.mealCalories}>{mealCalories} kcal</Text>
                  )}
                </View>
                <TouchableOpacity style={styles.addFoodBtn} onPress={() => openAddFood(mealType)}>
                  <Ionicons name="add" size={18} color={colors.primary} />
                </TouchableOpacity>
              </View>

              {mealEntries.length === 0 ? (
                <TouchableOpacity style={styles.emptyMeal} onPress={() => openAddFood(mealType)}>
                  <Text style={styles.emptyMealText}>Tap + to add food</Text>
                </TouchableOpacity>
              ) : (
                mealEntries.map((entry, i) => (
                  <View key={entry.refId ?? i} style={styles.foodEntry}>
                    <View style={styles.foodEntryBody}>
                      <Text style={styles.foodName}>{entry.foodName || 'Food'}</Text>
                      <Text style={styles.foodMeta}>
                        {entry.servingQuantity} {entry.servingUnit}  ·  {entry.calories ?? 0} kcal
                      </Text>
                    </View>
                    <View style={styles.foodActions}>
                      <TouchableOpacity onPress={() => openEditFood(entry)} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
                        <Ionicons name="pencil-outline" size={14} color={colors.primary} />
                      </TouchableOpacity>
                      <TouchableOpacity onPress={() => handleDeleteEntry(entry)} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
                        <Ionicons name="trash-outline" size={14} color={colors.danger} />
                      </TouchableOpacity>
                    </View>
                  </View>
                ))
              )}
            </View>
          );
        })}
      </ScrollView>

      <AddFoodSheet
        visible={showAddFood}
        onClose={() => setShowAddFood(false)}
        mealType={addFoodMealType}
        editingEntry={editingEntry}
        selectedDate={selectedDate}
        onSaved={loadData}
      />
      <BatchLogModal
        visible={showBatchLog}
        onClose={() => setShowBatchLog(false)}
        selectedDate={selectedDate}
        onSaved={loadData}
      />
      <NutritionGoalSheet
        visible={showGoal}
        onClose={() => setShowGoal(false)}
        onSaved={loadData}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },

  datePicker: {
    flexDirection: 'row', alignItems: 'center',
    backgroundColor: colors.white, paddingVertical: 12,
    borderBottomWidth: 1, borderBottomColor: colors.gray100,
  },
  dateArrow: { paddingHorizontal: 16, paddingVertical: 4 },
  dateCenter: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  dateText: { fontSize: 16, fontWeight: '700', color: colors.text },

  summaryCard: {
    backgroundColor: colors.white, margin: 16, borderRadius: 16, padding: 16,
    shadowColor: '#000', shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06, shadowRadius: 6, elevation: 2,
    borderWidth: 1, borderColor: colors.gray100,
  },
  summaryHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 },
  summaryTitle: { fontSize: 15, fontWeight: '700', color: colors.text },
  summaryActions: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  batchBtn: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  batchBtnText: { fontSize: 12, color: colors.secondary, fontWeight: '600' },
  goalBtn: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  goalBtnText: { fontSize: 12, color: colors.primary, fontWeight: '600' },

  calRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 10, flexWrap: 'wrap', gap: 6 },
  calConsumed: { fontSize: 28, fontWeight: '900', color: colors.primary },
  calSep: { fontSize: 18, color: colors.textSecondary },
  calTarget: { fontSize: 16, color: colors.textSecondary },
  statusBadge: { borderRadius: 8, paddingHorizontal: 8, paddingVertical: 3, marginLeft: 6 },
  statusBadgeText: { fontSize: 11, fontWeight: '700' },

  calBarWrap: { marginBottom: 16 },
  calBarTrack: {
    height: 8, backgroundColor: colors.gray100, borderRadius: 4, overflow: 'hidden',
  },
  calBarFill: { height: '100%', backgroundColor: colors.primary, borderRadius: 4 },
  calBarLabels: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 4 },
  calBarLabel: { fontSize: 11, color: colors.textSecondary },

  macrosRow: { flexDirection: 'row', alignItems: 'flex-start' },
  macroItem: { flex: 1, alignItems: 'center', paddingVertical: 4 },
  macroLabel: { fontSize: 11, fontWeight: '700', marginBottom: 2 },
  macroValue: { fontSize: 16, fontWeight: '800', color: colors.text },
  macroTarget: { fontSize: 11, color: colors.textSecondary },
  macroBarTrack: {
    width: '80%', height: 4, backgroundColor: colors.gray100,
    borderRadius: 2, overflow: 'hidden', marginTop: 4,
  },
  macroBarFill: { height: '100%', borderRadius: 2 },
  macroPct: { fontSize: 10, fontWeight: '700', marginTop: 2 },
  macroDivider: { width: 1, alignSelf: 'stretch', backgroundColor: colors.gray200, marginVertical: 4 },

  mealSection: {
    backgroundColor: colors.white, marginHorizontal: 16, marginBottom: 12,
    borderRadius: 14, overflow: 'hidden',
    borderWidth: 1, borderColor: colors.gray100,
  },
  mealHeader: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingHorizontal: 14, paddingVertical: 12,
    borderBottomWidth: 1, borderBottomColor: colors.gray100,
  },
  mealTitleRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  mealIcon: {
    width: 30, height: 30, borderRadius: 8,
    backgroundColor: colors.primaryLight,
    alignItems: 'center', justifyContent: 'center',
  },
  mealTitle: { fontSize: 14, fontWeight: '700', color: colors.text },
  mealCalories: { fontSize: 12, color: colors.textSecondary, marginLeft: 6 },
  addFoodBtn: {
    width: 30, height: 30, borderRadius: 8,
    backgroundColor: colors.primaryLight,
    alignItems: 'center', justifyContent: 'center',
  },

  emptyMeal: {
    paddingHorizontal: 14, paddingVertical: 12,
  },
  emptyMealText: { fontSize: 13, color: colors.gray400 },

  foodEntry: {
    flexDirection: 'row', alignItems: 'center',
    paddingHorizontal: 14, paddingVertical: 10,
    borderBottomWidth: 1, borderBottomColor: colors.gray100,
  },
  foodEntryBody: { flex: 1 },
  foodName: { fontSize: 13, fontWeight: '600', color: colors.text },
  foodMeta: { fontSize: 12, color: colors.textSecondary, marginTop: 1 },
  foodActions: { flexDirection: 'row', gap: 14 },
});
