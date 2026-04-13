import React, { useState, useEffect, useCallback, memo } from 'react';
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity,
  ActivityIndicator, Alert, Modal, FlatList, TextInput,
  Image, Pressable,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAuth } from '../../../context/AuthContext';
import { useToast } from '../../../context/ToastContext';
import { postData, putData, fetchData } from '../../../services/dataService';
import {
  API_FM_ROUTINES, API_FM_ROUTINES_GENERATE,
  API_FM_TRAININGS, API_FM_EXERCISES, API_FM_BODY_PARTS,
} from '../../../constants/api';
import { Input } from '../../../components/common/Input';
import { Button } from '../../../components/common/Button';
import { SelectSheet } from '../../../components/common/SelectSheet';
import { DatePickerInput } from '../../../components/common/DatePickerInput';
import { colors } from '../../../theme/fitmateColors';
import { today } from '../../../utils/formatters';
import { fetchExerciseImage } from '../../../utils/exerciseImageUtils';

// ─── Constants ───────────────────────────────────────────────────────────────

const UNIT_OPTIONS = [
  { label: 'KG', value: 'KG' },
  { label: 'LB', value: 'LB' },
  { label: 'MIN', value: 'MIN' },
  { label: 'SEC', value: 'SEC' },
  { label: 'REPS', value: 'REPS' },
];

// ─── Shared sub-components ────────────────────────────────────────────────────

const ExerciseThumbnail = memo(({ refId, size = 44 }) => {
  const [uri, setUri] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!refId) { setLoading(false); return; }
    let cancelled = false;
    fetchExerciseImage(refId, 'THUMBNAIL').then((result) => {
      if (!cancelled) { setUri(result); setLoading(false); }
    });
    return () => { cancelled = true; };
  }, [refId]);

  const boxStyle = { width: size, height: size, borderRadius: size * 0.28, overflow: 'hidden' };

  if (loading) return (
    <View style={[boxStyle, styles.thumbPlaceholder]}>
      <ActivityIndicator size="small" color={colors.primary} />
    </View>
  );
  if (uri) return <Image source={{ uri }} style={[boxStyle, { resizeMode: 'cover' }]} />;
  return (
    <View style={[boxStyle, styles.thumbPlaceholder]}>
      <Ionicons name="barbell-outline" size={size * 0.45} color={colors.primary} />
    </View>
  );
});

// ─── Exercise Picker Modal ────────────────────────────────────────────────────

const ExercisePickerModal = ({ visible, onClose, onSelect, bodyPartOptions }) => {
  const [search, setSearch] = useState('');
  const [searchTimeout, setSearchTimeout] = useState(null);
  const [selectedBodyPart, setSelectedBodyPart] = useState('');
  const [exercises, setExercises] = useState([]);
  const [loading, setLoading] = useState(false);

  const loadExercises = useCallback(async (query, bodyPartRefId) => {
    setLoading(true);
    try {
      const payload = {
        ...(query && { name: query }),
        ...(bodyPartRefId && { targetBodyPartRefId: bodyPartRefId }),
        page: 0, size: 50,
      };
      const res = await postData(`${API_FM_EXERCISES}/search`, payload);
      const list = res?.data?.content ?? res?.data ?? res?.content ?? [];
      setExercises(Array.isArray(list) ? list : []);
    } catch {
      setExercises([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (visible) loadExercises('', '');
  }, [visible]);

  const handleSearch = (text) => {
    setSearch(text);
    if (searchTimeout) clearTimeout(searchTimeout);
    const t = setTimeout(() => loadExercises(text, selectedBodyPart), 350);
    setSearchTimeout(t);
  };

  const handleBodyPart = (refId) => {
    setSelectedBodyPart(refId);
    loadExercises(search, refId);
  };

  const renderExerciseItem = ({ item }) => (
    <TouchableOpacity style={styles.pickerItem} onPress={() => onSelect(item)} activeOpacity={0.75}>
      <ExerciseThumbnail refId={item.refId} size={48} />
      <View style={styles.pickerItemBody}>
        <Text style={styles.pickerItemName} numberOfLines={1}>{item.name}</Text>
        <View style={styles.pickerItemChips}>
          {item.bodyPart?.name && (
            <View style={styles.pickerChip}>
              <Text style={styles.pickerChipText}>{item.bodyPart.name}</Text>
            </View>
          )}
          {item.training?.name && (
            <View style={[styles.pickerChip, { backgroundColor: colors.infoLight }]}>
              <Text style={[styles.pickerChipText, { color: colors.info }]}>{item.training.name}</Text>
            </View>
          )}
        </View>
      </View>
      <View style={styles.pickerAddBtn}>
        <Ionicons name="add" size={18} color={colors.primary} />
      </View>
    </TouchableOpacity>
  );

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <View style={styles.pickerModal}>
        {/* Header */}
        <View style={styles.pickerHeader}>
          <Text style={styles.pickerHeaderTitle}>Select Exercise</Text>
          <TouchableOpacity onPress={onClose} hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}>
            <Ionicons name="close" size={24} color={colors.text} />
          </TouchableOpacity>
        </View>

        {/* Search */}
        <View style={styles.pickerSearchBar}>
          <Ionicons name="search-outline" size={18} color={colors.gray400} />
          <TextInput
            style={styles.pickerSearchInput}
            placeholder="Search exercises..."
            placeholderTextColor={colors.textMuted}
            value={search}
            onChangeText={handleSearch}
            autoFocus
            returnKeyType="search"
          />
          {search.length > 0 && (
            <TouchableOpacity onPress={() => handleSearch('')}>
              <Ionicons name="close-circle" size={18} color={colors.gray400} />
            </TouchableOpacity>
          )}
        </View>

        {/* Body Part Filter Chips */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          style={styles.bpChipsScroll}
          contentContainerStyle={styles.bpChipsContent}
        >
          {bodyPartOptions.map((opt) => (
            <TouchableOpacity
              key={opt.value}
              style={[styles.bpChip, selectedBodyPart === opt.value && styles.bpChipActive]}
              onPress={() => handleBodyPart(opt.value)}
              activeOpacity={0.75}
            >
              <Text style={[styles.bpChipText, selectedBodyPart === opt.value && styles.bpChipTextActive]}>
                {opt.label}
              </Text>
            </TouchableOpacity>
          ))}
        </ScrollView>

        {/* Exercise List */}
        {loading ? (
          <View style={styles.pickerCenter}>
            <ActivityIndicator color={colors.primary} size="large" />
          </View>
        ) : (
          <FlatList
            data={exercises}
            keyExtractor={item => String(item.refId)}
            renderItem={renderExerciseItem}
            contentContainerStyle={{ paddingBottom: 20 }}
            showsVerticalScrollIndicator={false}
            ListEmptyComponent={
              <View style={styles.pickerCenter}>
                <Ionicons name="barbell-outline" size={40} color={colors.gray300} />
                <Text style={styles.pickerEmptyText}>No exercises found</Text>
              </View>
            }
          />
        )}
      </View>
    </Modal>
  );
};

// ─── Generate Workout Modal ───────────────────────────────────────────────────

const GenerateWorkoutModal = ({ visible, onClose, onGenerate, trainingOptions, bodyPartOptions, generating }) => {
  const [trainingType, setTrainingType] = useState('');
  const [selectedBodyParts, setSelectedBodyParts] = useState([]);
  const [showTrainingSheet, setShowTrainingSheet] = useState(false);

  // Body part options excluding "All" entry
  const bpChoices = bodyPartOptions.filter(o => o.value !== '');

  const toggleBodyPart = (name) => {
    setSelectedBodyParts(prev =>
      prev.includes(name) ? prev.filter(b => b !== name) : [...prev, name]
    );
  };

  const handleGenerate = () => {
    if (!trainingType) { return; }
    if (selectedBodyParts.length === 0) { return; }
    onGenerate({ trainingType, targetBodyParts: selectedBodyParts });
  };

  const reset = () => {
    setTrainingType('');
    setSelectedBodyParts([]);
  };

  useEffect(() => { if (!visible) reset(); }, [visible]);

  const selectedTrainingLabel = trainingOptions.find(o => o.value === trainingType)?.label || 'Select training type';

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable style={styles.genOverlay} onPress={onClose}>
        <Pressable style={styles.genSheet} onPress={() => {}}>
          {/* Handle */}
          <View style={styles.genHandle} />

          <View style={styles.genHeaderRow}>
            <View style={styles.genHeaderLeft}>
              <Ionicons name="sparkles" size={20} color={colors.primary} />
              <Text style={styles.genTitle}>Generate Workout</Text>
            </View>
            <TouchableOpacity onPress={onClose}>
              <Ionicons name="close" size={22} color={colors.textSecondary} />
            </TouchableOpacity>
          </View>

          <ScrollView showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
            {/* Training Type */}
            <Text style={styles.genLabel}>Training Type *</Text>
            <TouchableOpacity style={styles.genSelect} onPress={() => setShowTrainingSheet(true)}>
              <Text style={[styles.genSelectText, !trainingType && { color: colors.textMuted }]}>
                {selectedTrainingLabel}
              </Text>
              <Ionicons name="chevron-down" size={18} color={colors.textSecondary} />
            </TouchableOpacity>

            {/* Body Parts */}
            <Text style={[styles.genLabel, { marginTop: 16 }]}>Target Body Parts *</Text>
            <Text style={styles.genSubLabel}>Select one or more</Text>
            <View style={styles.bpGrid}>
              {bpChoices.map((opt) => {
                const selected = selectedBodyParts.includes(opt.label);
                return (
                  <TouchableOpacity
                    key={opt.value}
                    style={[styles.bpGridChip, selected && styles.bpGridChipActive]}
                    onPress={() => toggleBodyPart(opt.label)}
                    activeOpacity={0.75}
                  >
                    <Text style={[styles.bpGridChipText, selected && styles.bpGridChipTextActive]}>
                      {opt.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            <TouchableOpacity
              style={[
                styles.genBtn,
                (!trainingType || selectedBodyParts.length === 0 || generating) && styles.genBtnDisabled,
              ]}
              onPress={handleGenerate}
              disabled={!trainingType || selectedBodyParts.length === 0 || generating}
              activeOpacity={0.8}
            >
              {generating ? (
                <ActivityIndicator color={colors.white} size="small" />
              ) : (
                <>
                  <Ionicons name="sparkles" size={18} color={colors.white} />
                  <Text style={styles.genBtnText}>Generate</Text>
                </>
              )}
            </TouchableOpacity>
          </ScrollView>

          <SelectSheet
            visible={showTrainingSheet}
            onClose={() => setShowTrainingSheet(false)}
            title="Select Training Type"
            options={trainingOptions}
            value={trainingType}
            onSelect={v => setTrainingType(v)}
          />
        </Pressable>
      </Pressable>
    </Modal>
  );
};

// ─── Main Screen ─────────────────────────────────────────────────────────────

export const CreateRoutineScreen = ({ route, navigation }) => {
  const existingRoutine = route.params?.routine;
  const { user } = useAuth();
  const toast = useToast();
  const insets = useSafeAreaInsets();

  const [trainingOptions, setTrainingOptions] = useState([]);
  const [bodyPartOptions, setBodyPartOptions] = useState([{ label: 'All', value: '' }]);

  const [form, setForm] = useState({
    description: existingRoutine?.description || '',
    workoutDate: existingRoutine?.workoutDate
      ? (Array.isArray(existingRoutine.workoutDate)
        ? `${existingRoutine.workoutDate[0]}-${String(existingRoutine.workoutDate[1]).padStart(2, '0')}-${String(existingRoutine.workoutDate[2]).padStart(2, '0')}`
        : existingRoutine.workoutDate)
      : today(),
    trainingName: existingRoutine?.training?.name || '',
  });

  const [drills, setDrills] = useState(
    existingRoutine?.drills?.map(d => ({
      exerciseName: d.exercise?.name || '',
      exerciseRefId: d.exercise?.refId ? String(d.exercise.refId) : null,
      measurement: String(d.measurement ?? ''),
      unit: d.unit || 'KG',
      repetition: String(d.repetition ?? ''),
      notes: d.notes || '',
    })) || []
  );

  const [submitting, setSubmitting] = useState(false);
  const [generating, setGenerating] = useState(false);

  // Sheet/modal visibility
  const [showTrainingSheet, setShowTrainingSheet] = useState(false);
  const [showUnitSheet, setShowUnitSheet] = useState({ visible: false, index: -1 });
  const [showExercisePicker, setShowExercisePicker] = useState(false);
  const [showGenerateModal, setShowGenerateModal] = useState(false);

  // Load reference data
  useEffect(() => {
    const loadRefs = async () => {
      try {
        const [trRes, bpRes] = await Promise.all([
          fetchData(`${API_FM_TRAININGS}?page=0&size=50`).catch(() => null),
          fetchData(`${API_FM_BODY_PARTS}?page=0&size=50`).catch(() => null),
        ]);
        const trList = trRes?.data?.content ?? trRes?.data ?? trRes?.content ?? [];
        const bpList = bpRes?.data?.content ?? bpRes?.data ?? bpRes?.content ?? [];
        if (Array.isArray(trList)) {
          setTrainingOptions(trList.map(t => ({ label: t.name, value: t.name })));
        }
        if (Array.isArray(bpList)) {
          setBodyPartOptions([
            { label: 'All', value: '' },
            ...bpList.map(b => ({ label: b.name, value: String(b.refId) })),
          ]);
        }
      } catch { /* ignore */ }
    };
    loadRefs();
  }, []);

  // ── Drill helpers ──────────────────────────────────────────────────────────

  const addExerciseFromPicker = (exercise) => {
    setDrills(prev => [...prev, {
      exerciseName: exercise.name,
      exerciseRefId: exercise.refId ? String(exercise.refId) : null,
      measurement: '',
      unit: 'KG',
      repetition: '',
      notes: '',
    }]);
    setShowExercisePicker(false);
  };

  const removeDrill = (index) => {
    Alert.alert('Remove Exercise', 'Remove this exercise from the routine?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Remove', style: 'destructive',
        onPress: () => setDrills(prev => prev.filter((_, i) => i !== index)),
      },
    ]);
  };

  const updateDrill = (index, field, value) => {
    setDrills(prev => prev.map((d, i) => i === index ? { ...d, [field]: value } : d));
  };

  // ── Generate workout ───────────────────────────────────────────────────────

  const handleGenerate = async ({ trainingType, targetBodyParts }) => {
    setGenerating(true);
    try {
      const payload = { username: user?.username, trainingType, targetBodyParts };
      const res = await postData(API_FM_ROUTINES_GENERATE, payload);
      const generated = res?.data ?? res;

      if (generated?.drills && Array.isArray(generated.drills)) {
        const newDrills = generated.drills.map(d => ({
          exerciseName: d.exercise?.name || '',
          exerciseRefId: d.exercise?.refId ? String(d.exercise.refId) : null,
          measurement: String(d.measurement ?? ''),
          unit: d.unit || 'KG',
          repetition: String(d.repetition ?? ''),
          notes: d.notes || '',
        }));
        setDrills(newDrills);
        if (generated.description && !form.description) {
          setForm(f => ({ ...f, description: generated.description }));
        }
        if (generated.training?.name && !form.trainingName) {
          setForm(f => ({ ...f, trainingName: generated.training.name }));
        }
        toast(`Generated ${newDrills.length} exercises!`, 'success');
        setShowGenerateModal(false);
      } else {
        toast('No exercises were generated. Try different options.', 'warning');
      }
    } catch (err) {
      toast(err.message || 'Failed to generate workout', 'error');
    } finally {
      setGenerating(false);
    }
  };

  // ── Save ──────────────────────────────────────────────────────────────────

  const handleSave = async () => {
    if (!form.description.trim()) { toast('Description is required', 'warning'); return; }
    if (!form.workoutDate) { toast('Workout date is required', 'warning'); return; }

    setSubmitting(true);
    try {
      const payload = {
        username: user?.username,
        description: form.description.trim(),
        workoutDate: form.workoutDate,
        status: existingRoutine?.status || 'not_started',
        ...(form.trainingName && { training: { name: form.trainingName } }),
        drills: drills
          .filter(d => d.exerciseName.trim())
          .map(d => ({
            exercise: { name: d.exerciseName },
            measurement: parseFloat(d.measurement) || 0,
            unit: d.unit,
            repetition: parseInt(d.repetition) || 0,
            notes: d.notes,
          })),
      };

      if (existingRoutine) {
        await putData(API_FM_ROUTINES, { ...payload, refId: String(existingRoutine.refId) });
        toast('Routine updated!');
      } else {
        await postData(API_FM_ROUTINES, payload);
        toast('Routine created!');
      }
      navigation.goBack();
    } catch (err) {
      toast(err.message, 'error');
    } finally {
      setSubmitting(false);
    }
  };

  // ── Render ─────────────────────────────────────────────────────────────────

  return (
    <>
      <ScrollView
        style={styles.container}
        contentContainerStyle={{ padding: 16, paddingBottom: insets.bottom + 40 }}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        {/* Routine Details */}
        <Text style={styles.sectionTitle}>Routine Details</Text>

        <Input
          label="Description *"
          placeholder="e.g. Chest & Triceps"
          value={form.description}
          onChangeText={v => setForm(f => ({ ...f, description: v }))}
        />

        <DatePickerInput
          label="Workout Date *"
          value={form.workoutDate}
          onChange={v => setForm(f => ({ ...f, workoutDate: v }))}
        />

        <Input
          label="Training Type"
          value={form.trainingName}
          onPress={() => setShowTrainingSheet(true)}
          placeholder="Select training type"
          rightIcon={<Ionicons name="chevron-down" size={18} color={colors.textSecondary} />}
        />

        {/* Exercises header */}
        <View style={styles.exercisesHeader}>
          <Text style={styles.sectionTitle}>Exercises ({drills.length})</Text>
          <View style={styles.exercisesHeaderActions}>
            <TouchableOpacity
              style={styles.generateBtn}
              onPress={() => setShowGenerateModal(true)}
              activeOpacity={0.8}
            >
              <Ionicons name="sparkles" size={15} color={colors.secondary} />
              <Text style={styles.generateBtnText}>Generate</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.addExerciseBtn}
              onPress={() => setShowExercisePicker(true)}
              activeOpacity={0.8}
            >
              <Ionicons name="add" size={18} color={colors.primary} />
              <Text style={styles.addExerciseBtnText}>Add</Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* Drill list */}
        {drills.length === 0 ? (
          <TouchableOpacity style={styles.emptyDrills} onPress={() => setShowExercisePicker(true)}>
            <Ionicons name="barbell-outline" size={32} color={colors.gray300} />
            <Text style={styles.emptyDrillsTitle}>No exercises yet</Text>
            <Text style={styles.emptyDrillsSub}>Tap "Add" to browse exercises or "Generate" for AI suggestions</Text>
          </TouchableOpacity>
        ) : (
          drills.map((drill, index) => (
            <View key={index} style={styles.drillBlock}>
              {/* Drill Header */}
              <View style={styles.drillBlockHeader}>
                <View style={styles.drillBlockLeft}>
                  <ExerciseThumbnail refId={drill.exerciseRefId} size={40} />
                  <View style={{ flex: 1 }}>
                    <Text style={styles.drillBlockNum}>Exercise {index + 1}</Text>
                    <Text style={styles.drillBlockName} numberOfLines={1}>{drill.exerciseName || '—'}</Text>
                  </View>
                </View>
                <View style={styles.drillBlockActions}>
                  <TouchableOpacity
                    style={styles.drillActionBtn}
                    onPress={() => setShowExercisePicker(true)}
                    hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
                  >
                    <Ionicons name="swap-horizontal-outline" size={16} color={colors.info} />
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={[styles.drillActionBtn, { backgroundColor: colors.dangerLight }]}
                    onPress={() => removeDrill(index)}
                    hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
                  >
                    <Ionicons name="trash-outline" size={16} color={colors.danger} />
                  </TouchableOpacity>
                </View>
              </View>

              {/* Measurements */}
              <View style={styles.row}>
                <View style={{ flex: 2 }}>
                  <Text style={styles.fieldLabel}>Measurement</Text>
                  <TextInput
                    style={styles.fieldInput}
                    placeholder="e.g. 80"
                    placeholderTextColor={colors.textMuted}
                    value={drill.measurement}
                    onChangeText={v => updateDrill(index, 'measurement', v)}
                    keyboardType="numeric"
                  />
                </View>
                <View style={{ width: 10 }} />
                <View style={{ flex: 1 }}>
                  <Text style={styles.fieldLabel}>Unit</Text>
                  <TouchableOpacity
                    style={styles.fieldSelect}
                    onPress={() => setShowUnitSheet({ visible: true, index })}
                  >
                    <Text style={styles.fieldSelectText}>{drill.unit}</Text>
                    <Ionicons name="chevron-down" size={14} color={colors.textSecondary} />
                  </TouchableOpacity>
                </View>
                <View style={{ width: 10 }} />
                <View style={{ flex: 1 }}>
                  <Text style={styles.fieldLabel}>Reps</Text>
                  <TextInput
                    style={styles.fieldInput}
                    placeholder="10"
                    placeholderTextColor={colors.textMuted}
                    value={drill.repetition}
                    onChangeText={v => updateDrill(index, 'repetition', v)}
                    keyboardType="numeric"
                  />
                </View>
              </View>

              {/* Notes */}
              <View style={{ marginTop: 10 }}>
                <Text style={styles.fieldLabel}>Notes</Text>
                <TextInput
                  style={[styles.fieldInput, styles.notesInput]}
                  placeholder="Optional notes..."
                  placeholderTextColor={colors.textMuted}
                  value={drill.notes}
                  onChangeText={v => updateDrill(index, 'notes', v)}
                  multiline
                  numberOfLines={2}
                />
              </View>
            </View>
          ))
        )}

        <Button
          title={existingRoutine ? 'Update Routine' : 'Create Routine'}
          onPress={handleSave}
          loading={submitting}
          size="lg"
          style={{ marginTop: 20 }}
          icon={<Ionicons name={existingRoutine ? 'save-outline' : 'add-circle-outline'} size={18} color={colors.white} />}
        />
      </ScrollView>

      {/* Exercise Picker Modal */}
      <ExercisePickerModal
        visible={showExercisePicker}
        onClose={() => setShowExercisePicker(false)}
        onSelect={addExerciseFromPicker}
        bodyPartOptions={bodyPartOptions}
      />

      {/* Generate Workout Modal */}
      <GenerateWorkoutModal
        visible={showGenerateModal}
        onClose={() => setShowGenerateModal(false)}
        onGenerate={handleGenerate}
        trainingOptions={trainingOptions}
        bodyPartOptions={bodyPartOptions}
        generating={generating}
      />

      {/* Select Sheets */}
      <SelectSheet
        visible={showTrainingSheet}
        onClose={() => setShowTrainingSheet(false)}
        title="Select Training Type"
        options={trainingOptions}
        value={form.trainingName}
        onSelect={v => setForm(f => ({ ...f, trainingName: v }))}
      />
      <SelectSheet
        visible={showUnitSheet.visible}
        onClose={() => setShowUnitSheet({ visible: false, index: -1 })}
        title="Select Unit"
        options={UNIT_OPTIONS}
        value={drills[showUnitSheet.index]?.unit || 'KG'}
        onSelect={v => {
          updateDrill(showUnitSheet.index, 'unit', v);
          setShowUnitSheet({ visible: false, index: -1 });
        }}
      />
    </>
  );
};

// ─── Styles ───────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  row: { flexDirection: 'row' },
  sectionTitle: { fontSize: 16, fontWeight: '700', color: colors.text, marginBottom: 14, marginTop: 8 },

  // Exercises section header
  exercisesHeader: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12,
  },
  exercisesHeaderActions: { flexDirection: 'row', gap: 8 },
  generateBtn: {
    flexDirection: 'row', alignItems: 'center', gap: 5,
    borderWidth: 1.5, borderColor: colors.secondary, borderRadius: 10,
    paddingHorizontal: 12, paddingVertical: 7,
    backgroundColor: colors.white,
  },
  generateBtnText: { fontSize: 13, color: colors.secondary, fontWeight: '700' },
  addExerciseBtn: {
    flexDirection: 'row', alignItems: 'center', gap: 4,
    borderWidth: 1.5, borderColor: colors.primary, borderRadius: 10,
    paddingHorizontal: 12, paddingVertical: 7,
    backgroundColor: colors.white,
  },
  addExerciseBtnText: { fontSize: 13, color: colors.primary, fontWeight: '700' },

  // Empty drills
  emptyDrills: {
    alignItems: 'center', justifyContent: 'center', gap: 8,
    borderWidth: 2, borderColor: colors.gray200, borderStyle: 'dashed',
    borderRadius: 16, paddingVertical: 36, paddingHorizontal: 20,
  },
  emptyDrillsTitle: { fontSize: 15, fontWeight: '700', color: colors.textSecondary },
  emptyDrillsSub: { fontSize: 12, color: colors.gray400, textAlign: 'center', lineHeight: 18 },

  // Drill block
  drillBlock: {
    backgroundColor: colors.white, borderRadius: 16, padding: 14, marginBottom: 12,
    borderWidth: 1, borderColor: colors.gray100,
    shadowColor: '#000', shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04, shadowRadius: 4, elevation: 1,
  },
  drillBlockHeader: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 14,
  },
  drillBlockLeft: { flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1 },
  drillBlockNum: { fontSize: 11, color: colors.textSecondary, fontWeight: '600' },
  drillBlockName: { fontSize: 14, fontWeight: '700', color: colors.text },
  drillBlockActions: { flexDirection: 'row', gap: 6 },
  drillActionBtn: {
    width: 32, height: 32, borderRadius: 8,
    alignItems: 'center', justifyContent: 'center',
    backgroundColor: colors.infoLight,
  },

  // Inline field styles (used inside drill blocks without Input component)
  fieldLabel: { fontSize: 11, fontWeight: '600', color: colors.textSecondary, marginBottom: 5 },
  fieldInput: {
    height: 48,
    borderWidth: 1.5, borderColor: colors.gray200, borderRadius: 10,
    paddingHorizontal: 12,
    fontSize: 14, color: colors.text, backgroundColor: colors.white,
  },
  fieldSelect: {
    height: 48,
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    borderWidth: 1.5, borderColor: colors.gray200, borderRadius: 10,
    paddingHorizontal: 12,
    backgroundColor: colors.white,
  },
  fieldSelectText: { fontSize: 14, color: colors.text, fontWeight: '600' },
  notesInput: { height: undefined, minHeight: 56, textAlignVertical: 'top', paddingTop: 10, paddingVertical: undefined },

  // Thumbnail placeholder
  thumbPlaceholder: {
    backgroundColor: colors.primaryLight,
    alignItems: 'center', justifyContent: 'center',
  },

  // ── Exercise Picker ──────────────────────────────────────────────────────
  pickerModal: { flex: 1, backgroundColor: colors.background },
  pickerHeader: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingHorizontal: 20, paddingTop: 56, paddingBottom: 14,
    backgroundColor: colors.white,
    borderBottomWidth: 1, borderBottomColor: colors.gray100,
  },
  pickerHeaderTitle: { fontSize: 18, fontWeight: '800', color: colors.text },
  pickerSearchBar: {
    flexDirection: 'row', alignItems: 'center', gap: 8,
    backgroundColor: colors.white, marginHorizontal: 16, marginVertical: 12,
    borderRadius: 14, paddingHorizontal: 14, paddingVertical: 10,
    borderWidth: 1.5, borderColor: colors.gray200,
  },
  pickerSearchInput: { flex: 1, fontSize: 15, color: colors.text },
  bpChipsScroll: { maxHeight: 44 },
  bpChipsContent: { paddingHorizontal: 16, gap: 8, paddingBottom: 8 },
  bpChip: {
    paddingHorizontal: 14, paddingVertical: 7, borderRadius: 20,
    borderWidth: 1.5, borderColor: colors.gray200, backgroundColor: colors.white,
  },
  bpChipActive: { backgroundColor: colors.primary, borderColor: colors.primary },
  bpChipText: { fontSize: 13, fontWeight: '600', color: colors.textSecondary },
  bpChipTextActive: { color: colors.white },
  pickerCenter: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingTop: 60, gap: 12 },
  pickerEmptyText: { fontSize: 14, color: colors.textSecondary },
  pickerItem: {
    flexDirection: 'row', alignItems: 'center', gap: 12,
    backgroundColor: colors.white, paddingHorizontal: 16, paddingVertical: 12,
    borderBottomWidth: 1, borderBottomColor: colors.gray100,
  },
  pickerItemBody: { flex: 1 },
  pickerItemName: { fontSize: 14, fontWeight: '700', color: colors.text, marginBottom: 5 },
  pickerItemChips: { flexDirection: 'row', gap: 6 },
  pickerChip: {
    backgroundColor: colors.primaryLight, borderRadius: 8,
    paddingHorizontal: 8, paddingVertical: 2,
  },
  pickerChipText: { fontSize: 11, fontWeight: '600', color: colors.primary },
  pickerAddBtn: {
    width: 32, height: 32, borderRadius: 10,
    backgroundColor: colors.primaryLight,
    alignItems: 'center', justifyContent: 'center',
  },

  // ── Generate Modal ────────────────────────────────────────────────────────
  genOverlay: {
    flex: 1, backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'flex-end',
  },
  genSheet: {
    backgroundColor: colors.white, borderTopLeftRadius: 24, borderTopRightRadius: 24,
    padding: 20, paddingBottom: 40, maxHeight: '85%',
  },
  genHandle: {
    width: 40, height: 4, borderRadius: 2,
    backgroundColor: colors.gray200, alignSelf: 'center', marginBottom: 16,
  },
  genHeaderRow: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 20,
  },
  genHeaderLeft: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  genTitle: { fontSize: 18, fontWeight: '800', color: colors.text },
  genLabel: { fontSize: 13, fontWeight: '700', color: colors.text, marginBottom: 8 },
  genSubLabel: { fontSize: 12, color: colors.textSecondary, marginTop: -4, marginBottom: 10 },
  genSelect: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    borderWidth: 1.5, borderColor: colors.gray200, borderRadius: 12,
    paddingHorizontal: 14, paddingVertical: 13, backgroundColor: colors.white,
  },
  genSelectText: { fontSize: 15, color: colors.text },
  bpGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 20 },
  bpGridChip: {
    paddingHorizontal: 14, paddingVertical: 9, borderRadius: 20,
    borderWidth: 1.5, borderColor: colors.gray200, backgroundColor: colors.white,
  },
  bpGridChipActive: { backgroundColor: colors.primary, borderColor: colors.primary },
  bpGridChipText: { fontSize: 13, fontWeight: '600', color: colors.textSecondary },
  bpGridChipTextActive: { color: colors.white },
  genBtn: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8,
    backgroundColor: colors.primary, borderRadius: 14,
    paddingVertical: 16, marginTop: 4,
  },
  genBtnDisabled: { backgroundColor: colors.gray300 },
  genBtnText: { fontSize: 15, fontWeight: '800', color: colors.white },
});
