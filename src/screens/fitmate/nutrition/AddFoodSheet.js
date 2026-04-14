import React, { useState, useEffect } from 'react';
import {
  View, Text, StyleSheet, Modal, TouchableOpacity, ScrollView,
  TextInput, ActivityIndicator, KeyboardAvoidingView, Platform,
  SafeAreaView,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '../../../context/AuthContext';
import { useToast } from '../../../context/ToastContext';
import { postData, putData } from '../../../services/dataService';
import { API_FM_NUTRITION } from '../../../constants/api';
import { SelectSheet } from '../../../components/common/SelectSheet';
import { DatePickerInput } from '../../../components/common/DatePickerInput';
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

// ─── Inline field helpers ─────────────────────────────────────────────────────

const FieldLabel = ({ label }) => (
  <Text style={s.fieldLabel}>{label}</Text>
);

const FieldInput = ({ label, ...props }) => (
  <View style={s.fieldWrap}>
    {label ? <FieldLabel label={label} /> : null}
    <TextInput style={s.fieldInput} placeholderTextColor={colors.textMuted} {...props} />
  </View>
);

const FieldSelect = ({ label, value, onPress }) => (
  <View style={s.fieldWrap}>
    {label ? <FieldLabel label={label} /> : null}
    <TouchableOpacity style={s.fieldSelect} onPress={onPress} activeOpacity={0.8}>
      <Text style={s.fieldSelectText}>{value}</Text>
      <Ionicons name="chevron-down" size={18} color={colors.textSecondary} />
    </TouchableOpacity>
  </View>
);

// ─── Main component ───────────────────────────────────────────────────────────

export const AddFoodSheet = ({ visible, onClose, mealType, editingEntry, selectedDate, onSaved }) => {
  const { user } = useAuth();
  const toast = useToast();

  const [form, setForm] = useState({
    foodName: '',
    servingQuantity: '',
    servingUnit: 'g',
    mealType: mealType || 'BREAKFAST',
    calories: '',
    protein: '',
    carbs: '',
    fat: '',
    notes: '',
    entryDate: selectedDate || today(),
  });

  const [submitting, setSubmitting] = useState(false);
  const [showMealSheet, setShowMealSheet] = useState(false);

  // AI state
  const [generating, setGenerating] = useState(false);
  const [aiResult, setAiResult] = useState(null);
  const [aiError, setAiError] = useState('');

  useEffect(() => {
    if (!visible) return;
    if (editingEntry) {
      setForm({
        foodName:        editingEntry.foodName || '',
        servingQuantity: String(editingEntry.servingQuantity ?? ''),
        servingUnit:     editingEntry.servingUnit || 'g',
        mealType:        editingEntry.mealType || mealType || 'BREAKFAST',
        calories:        String(editingEntry.calories ?? ''),
        protein:         String(editingEntry.protein  ?? ''),
        carbs:           String(editingEntry.carbs    ?? ''),
        fat:             String(editingEntry.fat       ?? ''),
        notes:           editingEntry.notes || '',
        entryDate:       editingEntry.entryDate || selectedDate || today(),
      });
    } else {
      setForm({
        foodName: '', servingQuantity: '', servingUnit: 'g',
        mealType: mealType || 'BREAKFAST',
        calories: '', protein: '', carbs: '', fat: '', notes: '',
        entryDate: selectedDate || today(),
      });
    }
    setAiResult(null);
    setAiError('');
    setGenerating(false);
  }, [visible, editingEntry, mealType, selectedDate]);

  const set = (key) => (v) => setForm(f => ({ ...f, [key]: v }));

  const handleEstimateWithAI = async () => {
    if (!form.foodName.trim()) { toast('Enter a food name first', 'warning'); return; }
    setGenerating(true);
    setAiResult(null);
    setAiError('');
    try {
      const result = await estimateNutritionWithAI({
        foodName:   form.foodName,
        servingQty: form.servingQuantity,
        servingUnit: form.servingUnit,
        notes:      form.notes,
      });
      const n = result?.estimatedNutrition;
      if (!n) throw new Error('No nutrition data in AI response.');
      setForm(f => ({
        ...f,
        calories: String(Math.round(n.calories ?? 0)),
        protein:  String(Number(n.protein  ?? 0).toFixed(1)),
        carbs:    String(Number(n.carbs    ?? 0).toFixed(1)),
        fat:      String(Number(n.fat      ?? 0).toFixed(1)),
      }));
      setAiResult({
        confidence:         result.confidence ?? 0,
        assumptions:        result.assumptions ?? [],
        servingDescription: result.servingDescription ?? '',
      });
    } catch (err) {
      setAiError(err.message || 'Failed to estimate nutrition with AI.');
    } finally {
      setGenerating(false);
    }
  };

  const handleSave = async () => {
    if (!form.foodName.trim()) { toast('Food name is required', 'warning'); return; }
    setSubmitting(true);
    try {
      const payload = {
        username:        user?.username,
        foodName:        form.foodName.trim(),
        servingQuantity: parseFloat(form.servingQuantity) || 1,
        servingUnit:     form.servingUnit,
        mealType:        form.mealType,
        calories:        parseFloat(form.calories) || 0,
        protein:         parseFloat(form.protein)  || 0,
        carbs:           parseFloat(form.carbs)    || 0,
        fat:             parseFloat(form.fat)       || 0,
        notes:           form.notes,
        entryDate:       form.entryDate,
        ...(editingEntry ? { refId: String(editingEntry.refId) } : {}),
      };
      if (editingEntry) {
        await putData(`${API_FM_NUTRITION}/entries/${editingEntry.refId}?username=${user?.username}`, payload);
        toast('Entry updated!');
      } else {
        await postData(`${API_FM_NUTRITION}/entries`, payload);
        toast('Food logged!');
      }
      onClose();
      if (onSaved) await onSaved();
    } catch (err) {
      toast(err.message, 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const mealLabel = MEAL_OPTIONS.find(o => o.value === form.mealType)?.label || form.mealType;
  const confidenceColor = aiResult?.confidence >= 70 ? colors.success : colors.warning;
  const confidenceBg    = aiResult?.confidence >= 70 ? '#F0FDF4' : colors.warningLight;

  return (
    <>
      <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
        <SafeAreaView style={s.safeArea}>
          {/* Header */}
          <View style={s.header}>
            <TouchableOpacity onPress={onClose} style={s.closeBtn} activeOpacity={0.7} hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}>
              <Ionicons name="close" size={20} color={colors.text} />
            </TouchableOpacity>
            <Text style={s.headerTitle}>{editingEntry ? 'Edit Food Entry' : 'Log Food'}</Text>
            <View style={{ width: 36 }} />
          </View>

          <KeyboardAvoidingView
            behavior={Platform.OS === 'ios' ? 'padding' : undefined}
            style={{ flex: 1 }}
          >
            <ScrollView
              contentContainerStyle={s.scrollContent}
              keyboardShouldPersistTaps="handled"
              showsVerticalScrollIndicator={false}
            >
              {/* ── Food & serving ───────────────────────────────────── */}
              <Text style={s.sectionLabel}>Food Details</Text>

              <FieldInput
                label="Food Name *"
                placeholder="e.g. Oats, Grilled Chicken..."
                value={form.foodName}
                onChangeText={set('foodName')}
              />

              <FieldSelect label="Meal Type" value={mealLabel} onPress={() => setShowMealSheet(true)} />

              <DatePickerInput
                label="Date"
                value={form.entryDate}
                onChange={set('entryDate')}
              />

              <View style={s.row}>
                <View style={{ flex: 2 }}>
                  <FieldInput
                    label="Quantity"
                    placeholder="100"
                    value={form.servingQuantity}
                    onChangeText={set('servingQuantity')}
                    keyboardType="numeric"
                  />
                </View>
                <View style={s.gap} />
                <View style={{ flex: 1 }}>
                  <FieldInput
                    label="Unit"
                    placeholder="g, ml..."
                    value={form.servingUnit}
                    onChangeText={set('servingUnit')}
                  />
                </View>
              </View>

              {/* ── Nutrition section ─────────────────────────────────── */}
              <View style={s.dividerRow}>
                <View style={s.dividerLine} />
                <Text style={s.dividerLabel}>Nutrition</Text>
                <View style={s.dividerLine} />
              </View>

              {/* AI button */}
              <TouchableOpacity
                style={[s.aiBtn, generating && s.aiBtnDisabled]}
                onPress={handleEstimateWithAI}
                disabled={generating}
                activeOpacity={0.8}
              >
                {generating ? (
                  <>
                    <ActivityIndicator size="small" color={colors.secondary} />
                    <Text style={s.aiBtnText}>Estimating with AI...</Text>
                  </>
                ) : (
                  <>
                    <Ionicons name="sparkles" size={16} color={colors.secondary} />
                    <Text style={s.aiBtnText}>Estimate Nutrition with AI</Text>
                  </>
                )}
              </TouchableOpacity>

              {/* AI error */}
              {!!aiError && (
                <View style={s.aiErrorCard}>
                  <Ionicons name="alert-circle-outline" size={15} color={colors.danger} />
                  <Text style={s.aiErrorText}>{aiError}</Text>
                </View>
              )}

              {/* AI result card */}
              {aiResult && (
                <View style={[s.aiResultCard, { backgroundColor: confidenceBg, borderColor: confidenceColor + '40' }]}>
                  <View style={s.aiResultHeader}>
                    <Ionicons name="checkmark-circle" size={15} color={confidenceColor} />
                    <Text style={[s.aiResultTitle, { color: confidenceColor }]}>AI estimates applied</Text>
                    <Text style={[s.confidenceBadge, { color: confidenceColor }]}>
                      {aiResult.confidence}% confidence
                    </Text>
                  </View>
                  {!!aiResult.servingDescription && (
                    <Text style={s.aiServingDesc}>{aiResult.servingDescription}</Text>
                  )}
                  {aiResult.assumptions.length > 0 && (
                    <>
                      <Text style={s.assumptionsTitle}>Assumptions:</Text>
                      {aiResult.assumptions.map((a, i) => (
                        <View key={i} style={s.assumptionRow}>
                          <Text style={s.assumptionBullet}>•</Text>
                          <Text style={s.assumptionText}>{a}</Text>
                        </View>
                      ))}
                    </>
                  )}
                  <Text style={s.aiHint}>Review and adjust below if needed.</Text>
                </View>
              )}

              {/* Nutrition inputs */}
              <FieldInput
                label="Calories (kcal)"
                placeholder="0"
                value={form.calories}
                onChangeText={set('calories')}
                keyboardType="numeric"
              />

              <View style={s.row}>
                <View style={{ flex: 1 }}>
                  <FieldInput label="Protein (g)" placeholder="0" value={form.protein} onChangeText={set('protein')} keyboardType="numeric" />
                </View>
                <View style={s.gap} />
                <View style={{ flex: 1 }}>
                  <FieldInput label="Carbs (g)" placeholder="0" value={form.carbs} onChangeText={set('carbs')} keyboardType="numeric" />
                </View>
                <View style={s.gap} />
                <View style={{ flex: 1 }}>
                  <FieldInput label="Fat (g)" placeholder="0" value={form.fat} onChangeText={set('fat')} keyboardType="numeric" />
                </View>
              </View>

              {/* Notes */}
              <View style={s.fieldWrap}>
                <FieldLabel label="Notes" />
                <TextInput
                  style={[s.fieldInput, s.notesInput]}
                  placeholder="Optional notes"
                  placeholderTextColor={colors.textMuted}
                  value={form.notes}
                  onChangeText={set('notes')}
                  multiline
                  numberOfLines={2}
                  textAlignVertical="top"
                />
              </View>

              <Button
                title={editingEntry ? 'Update Entry' : 'Log Food'}
                onPress={handleSave}
                loading={submitting}
                size="lg"
                style={{ marginTop: 12 }}
              />
            </ScrollView>
          </KeyboardAvoidingView>
        </SafeAreaView>
      </Modal>

      <SelectSheet
        visible={showMealSheet}
        onClose={() => setShowMealSheet(false)}
        title="Select Meal Type"
        options={MEAL_OPTIONS}
        value={form.mealType}
        onSelect={v => { setForm(f => ({ ...f, mealType: v })); setShowMealSheet(false); }}
      />
    </>
  );
};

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

  scrollContent: { padding: 16, paddingBottom: 40 },

  sectionLabel: {
    fontSize: 12, fontWeight: '700', color: colors.textSecondary,
    textTransform: 'uppercase', letterSpacing: 0.5, marginBottom: 10, marginTop: 4,
  },

  row: { flexDirection: 'row' },
  gap: { width: 10 },

  // ── Field components ────────────────────────────────────────────────────────
  fieldWrap: { marginBottom: 14 },
  fieldLabel: { fontSize: 12, fontWeight: '600', color: colors.textSecondary, marginBottom: 6 },
  fieldInput: {
    height: 48,
    borderWidth: 1.5, borderColor: colors.gray200, borderRadius: 12,
    paddingHorizontal: 14, fontSize: 15, color: colors.text, backgroundColor: colors.white,
  },
  notesInput: { height: 72, paddingTop: 12 },
  fieldSelect: {
    height: 48,
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    borderWidth: 1.5, borderColor: colors.gray200, borderRadius: 12,
    paddingHorizontal: 14, backgroundColor: colors.white,
  },
  fieldSelectText: { fontSize: 15, color: colors.text },

  // ── AI section ──────────────────────────────────────────────────────────────
  dividerRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginVertical: 8 },
  dividerLine: { flex: 1, height: 1, backgroundColor: colors.gray200 },
  dividerLabel: {
    fontSize: 11, fontWeight: '700', color: colors.textSecondary,
    textTransform: 'uppercase', letterSpacing: 0.5,
  },

  aiBtn: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8,
    borderWidth: 1.5, borderColor: colors.secondary, borderRadius: 12,
    paddingVertical: 13, marginBottom: 12, backgroundColor: colors.white,
  },
  aiBtnDisabled: { opacity: 0.6 },
  aiBtnText: { fontSize: 14, fontWeight: '700', color: colors.secondary },

  aiErrorCard: {
    flexDirection: 'row', alignItems: 'flex-start', gap: 8,
    backgroundColor: colors.dangerLight, borderRadius: 10, padding: 12, marginBottom: 12,
  },
  aiErrorText: { flex: 1, fontSize: 13, color: colors.danger, lineHeight: 18 },

  aiResultCard: {
    borderRadius: 12, padding: 12, marginBottom: 12, borderWidth: 1,
  },
  aiResultHeader: { flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 4 },
  aiResultTitle: { flex: 1, fontSize: 13, fontWeight: '700' },
  confidenceBadge: { fontSize: 11, fontWeight: '700' },
  aiServingDesc: { fontSize: 12, color: colors.textSecondary, marginBottom: 6, fontStyle: 'italic' },
  assumptionsTitle: { fontSize: 11, fontWeight: '700', color: colors.textSecondary, marginBottom: 3 },
  assumptionRow: { flexDirection: 'row', gap: 5, marginBottom: 1 },
  assumptionBullet: { fontSize: 11, color: colors.textSecondary },
  assumptionText: { flex: 1, fontSize: 11, color: colors.textSecondary, lineHeight: 16 },
  aiHint: { fontSize: 11, color: colors.textMuted, fontStyle: 'italic', marginTop: 6 },
});
