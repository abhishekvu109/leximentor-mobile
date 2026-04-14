import React, { useState, useCallback } from 'react';
import {
  View, Text, StyleSheet, Modal, TouchableOpacity, ScrollView,
  TextInput, ActivityIndicator, KeyboardAvoidingView, Platform,
  SafeAreaView, Alert,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '../../../context/AuthContext';
import { useToast } from '../../../context/ToastContext';
import { postData } from '../../../services/dataService';
import { API_FM_NUTRITION } from '../../../constants/api';
import { SelectSheet } from '../../../components/common/SelectSheet';
import { Button } from '../../../components/common/Button';
import { colors } from '../../../theme/fitmateColors';
import { today } from '../../../utils/formatters';
import { estimateNutritionWithAI } from '../../../utils/nutritionAI';

const MEAL_OPTIONS = [
  { label: 'Breakfast', value: 'BREAKFAST' },
  { label: 'Lunch',     value: 'LUNCH' },
  { label: 'Dinner',    value: 'DINNER' },
  { label: 'Snack',     value: 'SNACK' },
];

const makeRow = () => ({
  id: Date.now().toString() + Math.random().toString(36).slice(2),
  mealType:       'BREAKFAST',
  foodName:       '',
  servingQty:     '',
  servingUnit:    'g',
  notes:          '',
  estimating:     false,
  estimated:      false,
  calories:       '',
  protein:        '',
  carbs:          '',
  fat:            '',
  confidence:     null,
  error:          '',
});

// ─── Sub-components ───────────────────────────────────────────────────────────

const RowLabel = ({ label }) => <Text style={s.rowLabel}>{label}</Text>;

const RowInput = ({ label, style, ...props }) => (
  <View style={[s.inputWrap, style]}>
    {label ? <RowLabel label={label} /> : null}
    <TextInput style={s.input} placeholderTextColor={colors.textMuted} {...props} />
  </View>
);

const MealSelect = ({ value, onPress }) => {
  const label = MEAL_OPTIONS.find(o => o.value === value)?.label || value;
  return (
    <TouchableOpacity style={s.mealSelectBtn} onPress={onPress} activeOpacity={0.8}>
      <Text style={s.mealSelectText}>{label}</Text>
      <Ionicons name="chevron-down" size={14} color={colors.textSecondary} />
    </TouchableOpacity>
  );
};

// ─── Main component ───────────────────────────────────────────────────────────

export const BatchLogModal = ({ visible, onClose, selectedDate, onSaved }) => {
  const { user } = useAuth();
  const toast = useToast();

  const [rows, setRows] = useState([makeRow()]);
  const [estimating, setEstimating] = useState(false);
  const [estimateProgress, setEstimateProgress] = useState({ done: 0, total: 0 });
  const [saving, setSaving] = useState(false);

  // Which row's meal sheet is open
  const [mealSheetFor, setMealSheetFor] = useState(null);

  const updateRow = useCallback((id, patch) => {
    setRows(prev => prev.map(r => r.id === id ? { ...r, ...patch } : r));
  }, []);

  const addRow = () => setRows(prev => [...prev, makeRow()]);

  const removeRow = (id) => {
    if (rows.length === 1) { toast('At least one food row is required', 'warning'); return; }
    setRows(prev => prev.filter(r => r.id !== id));
  };

  const handleEstimateAll = async () => {
    const toEstimate = rows.filter(r => r.foodName.trim());
    if (toEstimate.length === 0) { toast('Enter at least one food name', 'warning'); return; }

    setEstimating(true);
    setEstimateProgress({ done: 0, total: toEstimate.length });

    for (let i = 0; i < toEstimate.length; i++) {
      const row = toEstimate[i];
      updateRow(row.id, { estimating: true, error: '' });
      try {
        const result = await estimateNutritionWithAI({
          foodName:    row.foodName,
          servingQty:  row.servingQty,
          servingUnit: row.servingUnit,
          notes:       row.notes,
        });
        const n = result?.estimatedNutrition;
        if (!n) throw new Error('No nutrition data returned');
        updateRow(row.id, {
          estimating: false,
          estimated:  true,
          calories:   String(Math.round(n.calories ?? 0)),
          protein:    String(Number(n.protein ?? 0).toFixed(1)),
          carbs:      String(Number(n.carbs   ?? 0).toFixed(1)),
          fat:        String(Number(n.fat     ?? 0).toFixed(1)),
          confidence: result.confidence ?? null,
          error:      '',
        });
      } catch (err) {
        updateRow(row.id, { estimating: false, estimated: false, error: err.message || 'AI estimation failed' });
      }
      setEstimateProgress({ done: i + 1, total: toEstimate.length });
    }

    setEstimating(false);
  };

  const handleSaveAll = async () => {
    const toSave = rows.filter(r => r.foodName.trim() && r.estimated);
    if (toSave.length === 0) {
      toast('Estimate nutrition for at least one food item first', 'warning');
      return;
    }
    setSaving(true);
    let saved = 0;
    let failed = 0;
    for (const row of toSave) {
      try {
        await postData(`${API_FM_NUTRITION}/entries`, {
          username:        user?.username,
          foodName:        row.foodName.trim(),
          servingQuantity: parseFloat(row.servingQty) || 1,
          servingUnit:     row.servingUnit,
          mealType:        row.mealType,
          calories:        parseFloat(row.calories) || 0,
          protein:         parseFloat(row.protein)  || 0,
          carbs:           parseFloat(row.carbs)    || 0,
          fat:             parseFloat(row.fat)       || 0,
          notes:           row.notes,
          entryDate:       selectedDate || today(),
        });
        saved++;
      } catch {
        failed++;
      }
    }
    setSaving(false);
    if (failed > 0) {
      toast(`${saved} saved, ${failed} failed`, 'warning');
    } else {
      toast(`${saved} food item${saved !== 1 ? 's' : ''} logged!`);
      setRows([makeRow()]);
      onClose();
      if (onSaved) await onSaved();
    }
  };

  const handleClose = () => {
    const hasData = rows.some(r => r.foodName.trim());
    if (hasData) {
      Alert.alert('Discard entries?', 'You have unsaved food items. Close anyway?', [
        { text: 'Keep editing', style: 'cancel' },
        { text: 'Discard', style: 'destructive', onPress: () => { setRows([makeRow()]); onClose(); } },
      ]);
    } else {
      setRows([makeRow()]);
      onClose();
    }
  };

  const estimatedCount = rows.filter(r => r.estimated).length;
  const hasAnyFood = rows.some(r => r.foodName.trim());

  return (
    <>
      <Modal visible={visible} animationType="slide" onRequestClose={handleClose}>
        <SafeAreaView style={s.safeArea}>
          {/* Header */}
          <View style={s.header}>
            <TouchableOpacity onPress={handleClose} style={s.closeBtn} activeOpacity={0.7} hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}>
              <Ionicons name="close" size={20} color={colors.text} />
            </TouchableOpacity>
            <Text style={s.headerTitle}>Batch Log Foods</Text>
            <View style={{ width: 36 }} />
          </View>

          {/* Progress bar when estimating */}
          {estimating && (
            <View style={s.progressBar}>
              <View style={s.progressTrack}>
                <View style={[
                  s.progressFill,
                  { width: `${estimateProgress.total > 0 ? (estimateProgress.done / estimateProgress.total) * 100 : 0}%` },
                ]} />
              </View>
              <Text style={s.progressText}>
                Estimating {estimateProgress.done}/{estimateProgress.total}…
              </Text>
            </View>
          )}

          <KeyboardAvoidingView
            behavior={Platform.OS === 'ios' ? 'padding' : undefined}
            style={{ flex: 1 }}
          >
            <ScrollView
              contentContainerStyle={s.scrollContent}
              keyboardShouldPersistTaps="handled"
              showsVerticalScrollIndicator={false}
            >
              {/* Info tip */}
              <View style={s.tipCard}>
                <Ionicons name="information-circle-outline" size={16} color={colors.info} />
                <Text style={s.tipText}>
                  Add multiple foods, then tap "Estimate All with AI" to get nutrition estimates in one go.
                </Text>
              </View>

              {/* Food rows */}
              {rows.map((row, idx) => (
                <FoodRow
                  key={row.id}
                  row={row}
                  index={idx}
                  onUpdate={updateRow}
                  onRemove={removeRow}
                  onOpenMealSheet={() => setMealSheetFor(row.id)}
                  estimating={estimating}
                />
              ))}

              {/* Add row button */}
              <TouchableOpacity style={s.addRowBtn} onPress={addRow} disabled={estimating}>
                <Ionicons name="add-circle-outline" size={20} color={colors.primary} />
                <Text style={s.addRowText}>Add Another Food</Text>
              </TouchableOpacity>

              {/* Estimate button */}
              <TouchableOpacity
                style={[s.estimateBtn, (!hasAnyFood || estimating) && s.btnDisabled]}
                onPress={handleEstimateAll}
                disabled={!hasAnyFood || estimating}
                activeOpacity={0.8}
              >
                {estimating ? (
                  <>
                    <ActivityIndicator size="small" color={colors.secondary} />
                    <Text style={s.estimateBtnText}>
                      Estimating {estimateProgress.done}/{estimateProgress.total}...
                    </Text>
                  </>
                ) : (
                  <>
                    <Ionicons name="sparkles" size={16} color={colors.secondary} />
                    <Text style={s.estimateBtnText}>Estimate All with AI</Text>
                  </>
                )}
              </TouchableOpacity>

              {/* Save button */}
              {estimatedCount > 0 && (
                <Button
                  title={`Save ${estimatedCount} Food Item${estimatedCount !== 1 ? 's' : ''}`}
                  onPress={handleSaveAll}
                  loading={saving}
                  size="lg"
                  style={{ marginTop: 8 }}
                />
              )}

              <View style={{ height: 20 }} />
            </ScrollView>
          </KeyboardAvoidingView>
        </SafeAreaView>
      </Modal>

      {/* Meal type sheet — rendered outside Modal to avoid nesting issues */}
      <SelectSheet
        visible={!!mealSheetFor}
        onClose={() => setMealSheetFor(null)}
        title="Select Meal Type"
        options={MEAL_OPTIONS}
        value={rows.find(r => r.id === mealSheetFor)?.mealType || 'BREAKFAST'}
        onSelect={v => {
          if (mealSheetFor) updateRow(mealSheetFor, { mealType: v });
          setMealSheetFor(null);
        }}
      />
    </>
  );
};

// ─── Individual food row ──────────────────────────────────────────────────────

const FoodRow = React.memo(({ row, index, onUpdate, onRemove, onOpenMealSheet, estimating }) => {
  const set = (key) => (v) => onUpdate(row.id, { [key]: v });
  const confidenceColor = row.confidence >= 70 ? colors.success : colors.warning;

  return (
    <View style={s.foodRow}>
      {/* Row header */}
      <View style={s.foodRowHeader}>
        <Text style={s.foodRowNum}>#{index + 1}</Text>
        {row.estimated && (
          <View style={[s.confidenceBadge, { backgroundColor: confidenceColor + '22', borderColor: confidenceColor }]}>
            <Text style={[s.confidenceText, { color: confidenceColor }]}>
              {row.confidence}% confidence
            </Text>
          </View>
        )}
        <TouchableOpacity
          onPress={() => onRemove(row.id)}
          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
          style={{ marginLeft: 'auto' }}
          disabled={estimating}
        >
          <Ionicons name="close-circle-outline" size={20} color={colors.danger} />
        </TouchableOpacity>
      </View>

      {/* Meal type */}
      <View style={s.inputWrap}>
        <RowLabel label="Meal Type" />
        <MealSelect value={row.mealType} onPress={onOpenMealSheet} />
      </View>

      {/* Food name */}
      <RowInput
        label="Food Name *"
        placeholder="e.g. Oats, Grilled Chicken..."
        value={row.foodName}
        onChangeText={set('foodName')}
        editable={!estimating}
      />

      {/* Qty + Unit */}
      <View style={s.inlineRow}>
        <RowInput
          label="Quantity"
          placeholder="100"
          value={row.servingQty}
          onChangeText={set('servingQty')}
          keyboardType="numeric"
          style={{ flex: 2 }}
          editable={!estimating}
        />
        <View style={{ width: 10 }} />
        <RowInput
          label="Unit"
          placeholder="g, ml..."
          value={row.servingUnit}
          onChangeText={set('servingUnit')}
          style={{ flex: 1 }}
          editable={!estimating}
        />
      </View>

      {/* Notes */}
      <RowInput
        label="Notes (optional)"
        placeholder="e.g. boiled, with butter..."
        value={row.notes}
        onChangeText={set('notes')}
        editable={!estimating}
      />

      {/* Estimating spinner */}
      {row.estimating && (
        <View style={s.rowEstimating}>
          <ActivityIndicator size="small" color={colors.secondary} />
          <Text style={s.rowEstimatingText}>Estimating nutrition...</Text>
        </View>
      )}

      {/* Error */}
      {!!row.error && !row.estimating && (
        <View style={s.rowError}>
          <Ionicons name="alert-circle-outline" size={14} color={colors.danger} />
          <Text style={s.rowErrorText}>{row.error}</Text>
        </View>
      )}

      {/* Nutrition grid — shown after estimation */}
      {row.estimated && !row.estimating && (
        <View style={s.nutritionGrid}>
          <Text style={s.nutritionGridTitle}>Estimated Nutrition (editable)</Text>
          <View style={s.nutritionRow}>
            <NutritionCell label="Calories" unit="kcal" value={row.calories} onChangeText={set('calories')} color={colors.primary} />
            <NutritionCell label="Protein" unit="g" value={row.protein} onChangeText={set('protein')} color={colors.info} />
          </View>
          <View style={s.nutritionRow}>
            <NutritionCell label="Carbs" unit="g" value={row.carbs} onChangeText={set('carbs')} color={colors.warning} />
            <NutritionCell label="Fat" unit="g" value={row.fat} onChangeText={set('fat')} color={colors.danger} />
          </View>
        </View>
      )}
    </View>
  );
});

const NutritionCell = ({ label, unit, value, onChangeText, color }) => (
  <View style={s.nutritionCell}>
    <Text style={[s.nutritionCellLabel, { color }]}>{label}</Text>
    <View style={s.nutritionCellInput}>
      <TextInput
        style={s.nutritionCellText}
        value={value}
        onChangeText={onChangeText}
        keyboardType="numeric"
        placeholderTextColor={colors.textMuted}
        placeholder="0"
      />
      <Text style={s.nutritionCellUnit}>{unit}</Text>
    </View>
  </View>
);

// ─── Styles ───────────────────────────────────────────────────────────────────

const s = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: colors.background },

  header: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingHorizontal: 16, paddingVertical: 12,
    backgroundColor: colors.white,
    borderBottomWidth: 1, borderBottomColor: colors.gray100,
  },
  headerTitle: { fontSize: 17, fontWeight: '800', color: colors.text },
  closeBtn: {
    width: 36, height: 36, borderRadius: 18,
    backgroundColor: colors.gray100,
    alignItems: 'center', justifyContent: 'center',
  },

  progressBar: {
    backgroundColor: colors.white, paddingHorizontal: 20, paddingVertical: 8,
    borderBottomWidth: 1, borderBottomColor: colors.gray100,
  },
  progressTrack: { height: 4, backgroundColor: colors.gray100, borderRadius: 2, overflow: 'hidden', marginBottom: 4 },
  progressFill: { height: '100%', backgroundColor: colors.secondary, borderRadius: 2 },
  progressText: { fontSize: 12, color: colors.secondary, fontWeight: '600' },

  scrollContent: { padding: 16, paddingBottom: 40 },

  tipCard: {
    flexDirection: 'row', alignItems: 'flex-start', gap: 8,
    backgroundColor: colors.infoLight, borderRadius: 10, padding: 12, marginBottom: 16,
  },
  tipText: { flex: 1, fontSize: 13, color: colors.info, lineHeight: 18 },

  // ── Food row ────────────────────────────────────────────────────────────────
  foodRow: {
    backgroundColor: colors.white, borderRadius: 14, padding: 14, marginBottom: 12,
    borderWidth: 1, borderColor: colors.gray100,
    shadowColor: '#000', shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04, shadowRadius: 4, elevation: 1,
  },
  foodRowHeader: { flexDirection: 'row', alignItems: 'center', marginBottom: 10, gap: 8 },
  foodRowNum: { fontSize: 13, fontWeight: '800', color: colors.primary },

  confidenceBadge: {
    borderWidth: 1, borderRadius: 6, paddingHorizontal: 6, paddingVertical: 2,
  },
  confidenceText: { fontSize: 11, fontWeight: '700' },

  // ── Inputs ──────────────────────────────────────────────────────────────────
  inlineRow: { flexDirection: 'row' },
  inputWrap: { marginBottom: 10 },
  rowLabel: { fontSize: 11, fontWeight: '600', color: colors.textSecondary, marginBottom: 4 },
  input: {
    height: 44, borderWidth: 1, borderColor: colors.gray200, borderRadius: 10,
    paddingHorizontal: 12, fontSize: 14, color: colors.text, backgroundColor: colors.white,
  },

  mealSelectBtn: {
    height: 44, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    borderWidth: 1, borderColor: colors.gray200, borderRadius: 10,
    paddingHorizontal: 12, backgroundColor: colors.white,
  },
  mealSelectText: { fontSize: 14, color: colors.text },

  // ── Row states ───────────────────────────────────────────────────────────────
  rowEstimating: {
    flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 8,
  },
  rowEstimatingText: { fontSize: 13, color: colors.secondary, fontWeight: '600' },
  rowError: {
    flexDirection: 'row', alignItems: 'flex-start', gap: 6,
    backgroundColor: colors.dangerLight, borderRadius: 8, padding: 10, marginTop: 4,
  },
  rowErrorText: { flex: 1, fontSize: 12, color: colors.danger, lineHeight: 17 },

  // ── Nutrition grid ──────────────────────────────────────────────────────────
  nutritionGrid: {
    marginTop: 10, backgroundColor: colors.background,
    borderRadius: 10, padding: 10,
  },
  nutritionGridTitle: {
    fontSize: 11, fontWeight: '700', color: colors.textSecondary,
    textTransform: 'uppercase', letterSpacing: 0.4, marginBottom: 8,
  },
  nutritionRow: { flexDirection: 'row', gap: 8, marginBottom: 8 },
  nutritionCell: {
    flex: 1, backgroundColor: colors.white, borderRadius: 8,
    padding: 8, borderWidth: 1, borderColor: colors.gray100,
  },
  nutritionCellLabel: { fontSize: 10, fontWeight: '700', marginBottom: 4 },
  nutritionCellInput: { flexDirection: 'row', alignItems: 'baseline', gap: 2 },
  nutritionCellText: {
    flex: 1, fontSize: 16, fontWeight: '800', color: colors.text,
    padding: 0, margin: 0,
  },
  nutritionCellUnit: { fontSize: 11, color: colors.textSecondary },

  // ── Actions ─────────────────────────────────────────────────────────────────
  addRowBtn: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8,
    borderWidth: 1, borderColor: colors.primary, borderRadius: 12, borderStyle: 'dashed',
    paddingVertical: 12, marginBottom: 14,
  },
  addRowText: { fontSize: 14, fontWeight: '700', color: colors.primary },

  estimateBtn: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8,
    borderWidth: 1, borderColor: colors.secondary, borderRadius: 12,
    paddingVertical: 14, marginBottom: 12, backgroundColor: colors.white,
  },
  estimateBtnText: { fontSize: 14, fontWeight: '700', color: colors.secondary },
  btnDisabled: { opacity: 0.5 },
});
