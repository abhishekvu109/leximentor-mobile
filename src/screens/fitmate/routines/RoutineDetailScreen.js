import React, { useState, useEffect, useCallback } from 'react';
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity,
  Alert, ActivityIndicator, RefreshControl, Platform,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAuth } from '../../../context/AuthContext';
import { useToast } from '../../../context/ToastContext';
import { putData, deleteData, postData, fetchData } from '../../../services/dataService';
import { API_FM_ROUTINES, API_FM_DRILLS, API_FM_EXERCISES, API_FM_ANALYTICS } from '../../../constants/api';
import { Button } from '../../../components/common/Button';
import { Input } from '../../../components/common/Input';
import { BottomSheet } from '../../../components/common/BottomSheet';
import { SelectSheet } from '../../../components/common/SelectSheet';
import { EmptyState } from '../../../components/common/EmptyState';
import { colors } from '../../../theme/fitmateColors';
import { formatDate } from '../../../utils/formatters';

const STATUS_COLORS = {
  completed: { bg: colors.successLight, text: colors.success },
  scheduled: { bg: colors.infoLight, text: colors.info },
  in_progress: { bg: colors.warningLight, text: colors.warning },
  not_started: { bg: colors.gray100, text: colors.textSecondary },
};

const UNIT_OPTIONS = [
  { label: 'KG', value: 'KG' },
  { label: 'LB', value: 'LB' },
  { label: 'MIN', value: 'MIN' },
  { label: 'SEC', value: 'SEC' },
];

export const RoutineDetailScreen = ({ route, navigation }) => {
  const { routineRefId } = route.params;
  const { user } = useAuth();
  const toast = useToast();
  const insets = useSafeAreaInsets();

  const [routine, setRoutine] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [showEndWorkout, setShowEndWorkout] = useState(false);

  // Exercise history & analytics
  const [historySheet, setHistorySheet] = useState({ visible: false, exerciseName: '' });
  const [historyEntries, setHistoryEntries] = useState([]);
  const [exerciseAnalytics, setExerciseAnalytics] = useState(null);
  const [loadingHistory, setLoadingHistory] = useState(false);
  const [endForm, setEndForm] = useState({ durationInMinutes: '', burntCalories: '' });
  const [submittingEnd, setSubmittingEnd] = useState(false);

  // Add/Edit Drill
  const [showDrillSheet, setShowDrillSheet] = useState(false);
  const [editingDrill, setEditingDrill] = useState(null);
  const [drillForm, setDrillForm] = useState({ exerciseName: '', measurement: '', unit: 'KG', repetition: '', notes: '' });
  const [submittingDrill, setSubmittingDrill] = useState(false);
  const [showUnitSheet, setShowUnitSheet] = useState(false);

  // Exercise search
  const [exerciseSearch, setExerciseSearch] = useState('');
  const [exerciseResults, setExerciseResults] = useState([]);
  const [searchingExercises, setSearchingExercises] = useState(false);

  const loadRoutine = useCallback(async () => {
    try {
      const res = await postData(`${API_FM_ROUTINES}/search`, {
        username: user?.username,
        refId: String(routineRefId),
        sortBy: 'routineDate',
        sortDir: 'desc',
      });
      const content = res?.data?.content ?? res?.content ?? [];
      setRoutine(Array.isArray(content) && content.length > 0 ? content[0] : null);
    } catch (err) {
      toast(err.message, 'error');
    }
  }, [routineRefId, user]);

  const fetchAll = async () => {
    setLoading(true);
    await loadRoutine();
    setLoading(false);
  };

  const onRefresh = async () => {
    setRefreshing(true);
    await loadRoutine();
    setRefreshing(false);
  };

  useEffect(() => { fetchAll(); }, []);

  const handleEndWorkout = async () => {
    setSubmittingEnd(true);
    try {
      await putData(API_FM_ROUTINES, {
        refId: String(routineRefId),
        username: user?.username,
        status: 'completed',
        ...(endForm.durationInMinutes && { durationInMinutes: parseInt(endForm.durationInMinutes) }),
        ...(endForm.burntCalories && { burntCalories: parseInt(endForm.burntCalories) }),
      });
      toast('Workout completed!');
      setShowEndWorkout(false);
      await loadRoutine();
    } catch (err) {
      toast(err.message, 'error');
    } finally {
      setSubmittingEnd(false);
    }
  };

  const searchExercises = async (query) => {
    setExerciseSearch(query);
    if (!query || query.length < 2) { setExerciseResults([]); return; }
    setSearchingExercises(true);
    try {
      const res = await postData(`${API_FM_EXERCISES}/search`, { name: query, page: 0, size: 10 });
      const list = res?.data?.content ?? res?.data ?? res?.content ?? [];
      setExerciseResults(Array.isArray(list) ? list : []);
    } catch { setExerciseResults([]); }
    finally { setSearchingExercises(false); }
  };

  const openAddDrill = () => {
    setEditingDrill(null);
    setDrillForm({ exerciseName: '', measurement: '', unit: 'KG', repetition: '', notes: '' });
    setExerciseSearch('');
    setExerciseResults([]);
    setShowDrillSheet(true);
  };

  const openEditDrill = (drill) => {
    setEditingDrill(drill);
    setDrillForm({
      exerciseName: drill.exercise?.name || '',
      measurement: String(drill.measurement ?? ''),
      unit: drill.unit || 'KG',
      repetition: String(drill.repetition ?? ''),
      notes: drill.notes || '',
    });
    setShowDrillSheet(true);
  };

  const handleSaveDrill = async () => {
    if (!drillForm.exerciseName.trim()) { toast('Exercise name is required', 'warning'); return; }
    setSubmittingDrill(true);
    try {
      const payload = {
        routineRefId: String(routineRefId),
        username: user?.username,
        exercise: { name: drillForm.exerciseName },
        measurement: parseFloat(drillForm.measurement) || 0,
        unit: drillForm.unit,
        repetition: parseInt(drillForm.repetition) || 0,
        notes: drillForm.notes,
        ...(editingDrill ? { refId: String(editingDrill.refId) } : {}),
      };
      if (editingDrill) {
        await putData(API_FM_DRILLS, payload);
        toast('Drill updated!');
      } else {
        await postData(API_FM_DRILLS, payload);
        toast('Drill added!');
      }
      setShowDrillSheet(false);
      await loadRoutine();
    } catch (err) {
      toast(err.message, 'error');
    } finally {
      setSubmittingDrill(false);
    }
  };

  const handleDeleteDrill = (drill) => {
    Alert.alert('Delete Drill', `Delete "${drill.exercise?.name || 'drill'}"?`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete', style: 'destructive',
        onPress: async () => {
          try {
            await deleteData(API_FM_DRILLS, { refId: String(drill.refId) });
            toast('Drill deleted');
            await loadRoutine();
          } catch (err) { toast(err.message, 'error'); }
        },
      },
    ]);
  };

  const openHistorySheet = async (exerciseName) => {
    setHistorySheet({ visible: true, exerciseName });
    setHistoryEntries([]);
    setExerciseAnalytics(null);
    setLoadingHistory(true);
    try {
      const [histRes, analyticsRes] = await Promise.all([
        fetchData(`${API_FM_DRILLS}/${encodeURIComponent(exerciseName)}`).catch(() => null),
        fetchData(`${API_FM_ANALYTICS}/exercise?username=${user?.username}`).catch(() => null),
      ]);
      const entries = histRes?.data?.content ?? histRes?.data ?? histRes?.content ?? histRes ?? [];
      setHistoryEntries(Array.isArray(entries) ? entries.slice(0, 10) : []);
      const analyticsMap = analyticsRes?.data ?? analyticsRes ?? {};
      setExerciseAnalytics(analyticsMap[exerciseName] ?? null);
    } catch { /* ignore */ }
    finally { setLoadingHistory(false); }
  };

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator color={colors.primary} size="large" />
      </View>
    );
  }

  if (!routine) {
    return (
      <View style={styles.center}>
        <EmptyState icon="alert-circle-outline" title="Routine not found" />
      </View>
    );
  }

  const sc = STATUS_COLORS[routine.status?.toLowerCase()] || STATUS_COLORS.not_started;
  const drills = routine.drills || [];

  return (
    <View style={styles.container}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={[colors.primary]} />}
        contentContainerStyle={{ paddingBottom: insets.bottom + 30 }}
      >
        {/* Header Card */}
        <View style={styles.headerCard}>
          <View style={styles.headerTitleRow}>
            <Text style={styles.routineTitle}>{routine.description || 'Workout'}</Text>
            <View style={[styles.statusBadge, { backgroundColor: sc.bg }]}>
              <Text style={[styles.statusText, { color: sc.text }]}>{routine.status}</Text>
            </View>
          </View>
          <Text style={styles.routineMeta}>
            {routine.training?.name || '-'}  ·  {formatDate(routine.workoutDate)}
          </Text>
          <View style={styles.statsRow}>
            <View style={styles.statItem}>
              <Ionicons name="time-outline" size={16} color={colors.primary} />
              <Text style={styles.statValue}>{routine.durationInMinutes ?? '-'}</Text>
              <Text style={styles.statUnit}>min</Text>
            </View>
            <View style={styles.statDivider} />
            <View style={styles.statItem}>
              <Ionicons name="flame-outline" size={16} color={colors.warning} />
              <Text style={styles.statValue}>{routine.burntCalories ?? '-'}</Text>
              <Text style={styles.statUnit}>kcal</Text>
            </View>
            <View style={styles.statDivider} />
            <View style={styles.statItem}>
              <Ionicons name="barbell-outline" size={16} color={colors.info} />
              <Text style={styles.statValue}>{drills.length}</Text>
              <Text style={styles.statUnit}>drills</Text>
            </View>
          </View>

          {routine.status?.toLowerCase() !== 'completed' && (
            <Button
              title="End Workout"
              onPress={() => {
                setEndForm({ durationInMinutes: '', burntCalories: '' });
                setShowEndWorkout(true);
              }}
              icon={<Ionicons name="checkmark-circle-outline" size={18} color={colors.white} />}
              style={{ marginTop: 16 }}
            />
          )}
        </View>

        {/* Drills Section */}
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>Exercises ({drills.length})</Text>
            {routine.status?.toLowerCase() !== 'completed' && (
              <TouchableOpacity style={styles.addDrillBtn} onPress={openAddDrill}>
                <Ionicons name="add" size={18} color={colors.primary} />
                <Text style={styles.addDrillText}>Add Exercise</Text>
              </TouchableOpacity>
            )}
          </View>

          {drills.length === 0 ? (
            <EmptyState icon="barbell-outline" title="No exercises" message="Tap 'Add Exercise' to get started" />
          ) : (
            drills.map((drill, i) => (
              <View key={drill.refId ?? i} style={styles.drillCard}>
                <View style={styles.drillIcon}>
                  <Ionicons name="barbell-outline" size={16} color={colors.primary} />
                </View>
                <View style={styles.drillBody}>
                  <Text style={styles.drillName}>{drill.exercise?.name || 'Exercise'}</Text>
                  <Text style={styles.drillMeasure}>
                    {drill.measurement} {drill.unit} × {drill.repetition} reps
                  </Text>
                  {drill.notes ? <Text style={styles.drillNotes}>{drill.notes}</Text> : null}
                </View>
                <View style={styles.drillActions}>
                  <TouchableOpacity
                    onPress={() => openHistorySheet(drill.exercise?.name)}
                    hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                  >
                    <Ionicons name="time-outline" size={15} color={colors.info} />
                  </TouchableOpacity>
                  {routine.status?.toLowerCase() !== 'completed' && (
                    <>
                      <TouchableOpacity onPress={() => openEditDrill(drill)} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
                        <Ionicons name="pencil-outline" size={15} color={colors.primary} />
                      </TouchableOpacity>
                      <TouchableOpacity onPress={() => handleDeleteDrill(drill)} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
                        <Ionicons name="trash-outline" size={15} color={colors.danger} />
                      </TouchableOpacity>
                    </>
                  )}
                </View>
              </View>
            ))
          )}
        </View>
      </ScrollView>

      {/* End Workout Sheet */}
      <BottomSheet
        visible={showEndWorkout}
        onClose={() => setShowEndWorkout(false)}
        title="End Workout"
      >
        <Text style={styles.endWorkoutSubtitle}>
          Great work! Log your session stats before finishing.
        </Text>
        <Input
          label="Duration (minutes)"
          placeholder="e.g. 45"
          value={endForm.durationInMinutes}
          onChangeText={v => setEndForm(f => ({ ...f, durationInMinutes: v }))}
          keyboardType="numeric"
        />
        <Input
          label="Calories Burnt"
          placeholder="e.g. 300"
          value={endForm.burntCalories}
          onChangeText={v => setEndForm(f => ({ ...f, burntCalories: v }))}
          keyboardType="numeric"
        />
        <Button
          title="Complete Workout"
          onPress={handleEndWorkout}
          loading={submittingEnd}
          style={{ marginTop: 8 }}
          icon={<Ionicons name="checkmark-circle-outline" size={18} color={colors.white} />}
        />
        <Button
          title="Skip"
          onPress={handleEndWorkout}
          variant="secondary"
          style={{ marginTop: 10 }}
        />
      </BottomSheet>

      {/* Drill Sheet */}
      <BottomSheet
        visible={showDrillSheet}
        onClose={() => setShowDrillSheet(false)}
        title={editingDrill ? 'Edit Exercise' : 'Add Exercise'}
      >
        <Input
          label="Exercise Name *"
          placeholder="Search or type exercise name"
          value={exerciseSearch || drillForm.exerciseName}
          onChangeText={(v) => {
            setDrillForm(f => ({ ...f, exerciseName: v }));
            searchExercises(v);
          }}
        />
        {searchingExercises && <ActivityIndicator color={colors.primary} style={{ marginBottom: 10 }} />}
        {exerciseResults.length > 0 && (
          <ScrollView style={styles.exerciseResults} nestedScrollEnabled>
            {exerciseResults.map(ex => (
              <TouchableOpacity
                key={ex.refId}
                style={styles.exerciseResultItem}
                onPress={() => {
                  setDrillForm(f => ({ ...f, exerciseName: ex.name }));
                  setExerciseSearch(ex.name);
                  setExerciseResults([]);
                }}
              >
                <Text style={styles.exerciseResultText}>{ex.name}</Text>
                {ex.bodyPart?.name ? (
                  <Text style={styles.exerciseResultSub}>{ex.bodyPart.name}</Text>
                ) : null}
              </TouchableOpacity>
            ))}
          </ScrollView>
        )}
        <Input
          label="Measurement"
          placeholder="e.g. 80"
          value={drillForm.measurement}
          onChangeText={v => setDrillForm(f => ({ ...f, measurement: v }))}
          keyboardType="numeric"
        />
        <Input
          label="Unit"
          value={UNIT_OPTIONS.find(o => o.value === drillForm.unit)?.label || drillForm.unit}
          onPress={() => setShowUnitSheet(true)}
          rightIcon={<Ionicons name="chevron-down" size={18} color={colors.textSecondary} />}
        />
        <Input
          label="Repetitions"
          placeholder="e.g. 10"
          value={drillForm.repetition}
          onChangeText={v => setDrillForm(f => ({ ...f, repetition: v }))}
          keyboardType="numeric"
        />
        <Input
          label="Notes"
          placeholder="Optional notes"
          value={drillForm.notes}
          onChangeText={v => setDrillForm(f => ({ ...f, notes: v }))}
          multiline
          numberOfLines={2}
        />
        <Button
          title={editingDrill ? 'Update Exercise' : 'Add Exercise'}
          onPress={handleSaveDrill}
          loading={submittingDrill}
          style={{ marginTop: 8 }}
        />
      </BottomSheet>

      <SelectSheet
        visible={showUnitSheet}
        onClose={() => setShowUnitSheet(false)}
        title="Select Unit"
        options={UNIT_OPTIONS}
        value={drillForm.unit}
        onSelect={v => setDrillForm(f => ({ ...f, unit: v }))}
      />

      {/* History & Analytics Sheet */}
      <BottomSheet
        visible={historySheet.visible}
        onClose={() => setHistorySheet({ visible: false, exerciseName: '' })}
        title={historySheet.exerciseName || 'History'}
      >
        {loadingHistory ? (
          <View style={styles.historyCenter}>
            <ActivityIndicator color={colors.primary} size="large" />
          </View>
        ) : (
          <ScrollView showsVerticalScrollIndicator={false} nestedScrollEnabled>
            {/* Analytics stats */}
            {exerciseAnalytics && (
              <View style={styles.analyticsRow}>
                <View style={styles.analyticsStat}>
                  <Ionicons name="trophy-outline" size={16} color={colors.warning} />
                  <Text style={styles.analyticsValue}>
                    {exerciseAnalytics.maxMeasurement ?? '-'}
                  </Text>
                  <Text style={styles.analyticsLabel}>Personal Best</Text>
                </View>
                <View style={styles.analyticsDivider} />
                <View style={styles.analyticsStat}>
                  <Ionicons name="repeat-outline" size={16} color={colors.info} />
                  <Text style={styles.analyticsValue}>
                    {exerciseAnalytics.maxRepetitions ?? '-'}
                  </Text>
                  <Text style={styles.analyticsLabel}>Max Reps</Text>
                </View>
                <View style={styles.analyticsDivider} />
                <View style={styles.analyticsStat}>
                  <Ionicons name="bar-chart-outline" size={16} color={colors.success} />
                  <Text style={styles.analyticsValue}>
                    {exerciseAnalytics.monthlyAverage != null
                      ? Number(exerciseAnalytics.monthlyAverage).toFixed(1)
                      : '-'}
                  </Text>
                  <Text style={styles.analyticsLabel}>Monthly Avg</Text>
                </View>
                <View style={styles.analyticsDivider} />
                <View style={styles.analyticsStat}>
                  <Ionicons name="checkmark-done-outline" size={16} color={colors.primary} />
                  <Text style={styles.analyticsValue}>
                    {exerciseAnalytics.totalNumberOfTimesCompleted ?? '-'}
                  </Text>
                  <Text style={styles.analyticsLabel}>Sessions</Text>
                </View>
              </View>
            )}

            {/* History entries */}
            <Text style={styles.historyTitle}>
              {historyEntries.length > 0
                ? `Last ${historyEntries.length} Sessions`
                : 'No history yet'}
            </Text>
            {historyEntries.length === 0 && !loadingHistory && (
              <View style={styles.historyEmpty}>
                <Ionicons name="time-outline" size={32} color={colors.gray300} />
                <Text style={styles.historyEmptyText}>Start your first set to see history here</Text>
              </View>
            )}
            {historyEntries.map((entry, i) => {
              const raw = entry.creationDate;
              let dateStr = '-';
              if (raw) {
                const d = Array.isArray(raw)
                  ? new Date(raw[0], raw[1] - 1, raw[2])
                  : new Date(raw);
                dateStr = d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
              }
              return (
                <View key={entry.refId ?? i} style={styles.historyEntry}>
                  <View style={styles.historyEntryLeft}>
                    <Text style={styles.historyEntryDate}>{dateStr}</Text>
                    {entry.notes ? (
                      <Text style={styles.historyEntryNotes} numberOfLines={1}>{entry.notes}</Text>
                    ) : null}
                  </View>
                  <View style={styles.historyEntryRight}>
                    <Text style={styles.historyEntryWeight}>
                      {entry.measurement} <Text style={styles.historyEntryUnit}>{entry.unit}</Text>
                    </Text>
                    <Text style={styles.historyEntryReps}>× {entry.repetition} reps</Text>
                  </View>
                </View>
              );
            })}
          </ScrollView>
        )}
      </BottomSheet>
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },

  headerCard: {
    backgroundColor: colors.white, margin: 16, borderRadius: 16, padding: 20,
    shadowColor: '#000', shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08, shadowRadius: 8, elevation: 3,
    borderWidth: 1, borderColor: colors.gray100,
  },
  headerTitleRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 },
  routineTitle: { fontSize: 18, fontWeight: '800', color: colors.text, flex: 1 },
  statusBadge: { borderRadius: 8, paddingHorizontal: 10, paddingVertical: 4, marginLeft: 8 },
  statusText: { fontSize: 11, fontWeight: '700' },
  routineMeta: { fontSize: 13, color: colors.textSecondary, marginBottom: 16 },
  statsRow: {
    flexDirection: 'row', alignItems: 'center',
    backgroundColor: colors.background, borderRadius: 12, padding: 14,
  },
  statItem: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 6, justifyContent: 'center' },
  statValue: { fontSize: 16, fontWeight: '800', color: colors.text },
  statUnit: { fontSize: 12, color: colors.textSecondary },
  statDivider: { width: 1, height: 24, backgroundColor: colors.gray200 },

  section: { paddingHorizontal: 16 },
  sectionHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 },
  sectionTitle: { fontSize: 16, fontWeight: '700', color: colors.text },
  addDrillBtn: {
    flexDirection: 'row', alignItems: 'center', gap: 4,
    borderWidth: 1, borderColor: colors.primary, borderRadius: 10,
    paddingHorizontal: 12, paddingVertical: 7,
  },
  addDrillText: { fontSize: 13, color: colors.primary, fontWeight: '600' },

  drillCard: {
    flexDirection: 'row', alignItems: 'flex-start', gap: 10,
    backgroundColor: colors.white, borderRadius: 12, padding: 12, marginBottom: 8,
    borderWidth: 1, borderColor: colors.gray100,
  },
  drillIcon: {
    width: 34, height: 34, borderRadius: 10,
    backgroundColor: colors.primaryLight,
    alignItems: 'center', justifyContent: 'center', flexShrink: 0,
  },
  drillBody: { flex: 1 },
  drillName: { fontSize: 14, fontWeight: '700', color: colors.text, marginBottom: 2 },
  drillMeasure: { fontSize: 13, color: colors.textSecondary },
  drillNotes: { fontSize: 12, color: colors.textMuted, marginTop: 2 },
  drillActions: { flexDirection: 'row', gap: 12, paddingTop: 4 },

  endWorkoutSubtitle: {
    fontSize: 13, color: colors.textSecondary, marginBottom: 16, lineHeight: 20,
  },

  // History & analytics
  historyCenter: { paddingVertical: 40, alignItems: 'center' },
  analyticsRow: {
    flexDirection: 'row', alignItems: 'center',
    backgroundColor: colors.background, borderRadius: 14,
    padding: 14, marginBottom: 20,
  },
  analyticsStat: { flex: 1, alignItems: 'center', gap: 4 },
  analyticsDivider: { width: 1, height: 36, backgroundColor: colors.gray200 },
  analyticsValue: { fontSize: 16, fontWeight: '800', color: colors.text },
  analyticsLabel: { fontSize: 10, color: colors.textSecondary, fontWeight: '600', textAlign: 'center' },
  historyTitle: { fontSize: 13, fontWeight: '700', color: colors.textSecondary, marginBottom: 10 },
  historyEmpty: { alignItems: 'center', paddingVertical: 24, gap: 8 },
  historyEmptyText: { fontSize: 13, color: colors.textSecondary, textAlign: 'center' },
  historyEntry: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
    paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: colors.gray100,
  },
  historyEntryLeft: { flex: 1 },
  historyEntryDate: { fontSize: 13, fontWeight: '600', color: colors.text },
  historyEntryNotes: { fontSize: 11, color: colors.textMuted, marginTop: 2 },
  historyEntryRight: { alignItems: 'flex-end' },
  historyEntryWeight: { fontSize: 15, fontWeight: '800', color: colors.primary },
  historyEntryUnit: { fontSize: 12, fontWeight: '600', color: colors.textSecondary },
  historyEntryReps: { fontSize: 12, color: colors.textSecondary, marginTop: 2 },

  exerciseResults: {
    maxHeight: 160, borderWidth: 1, borderColor: colors.gray200,
    borderRadius: 10, marginBottom: 12, backgroundColor: colors.white,
  },
  exerciseResultItem: {
    paddingHorizontal: 14, paddingVertical: 10,
    borderBottomWidth: 1, borderBottomColor: colors.gray100,
  },
  exerciseResultText: { fontSize: 14, color: colors.text, fontWeight: '600' },
  exerciseResultSub: { fontSize: 12, color: colors.textSecondary },
});
