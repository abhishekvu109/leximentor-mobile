import React, { useState } from 'react';
import { useAuth } from '../../../context/AuthContext';
import { useToast } from '../../../context/ToastContext';
import { postData } from '../../../services/dataService';
import { API_FM_NUTRITION } from '../../../constants/api';
import { Input } from '../../../components/common/Input';
import { Button } from '../../../components/common/Button';
import { BottomSheet } from '../../../components/common/BottomSheet';
import { DatePickerInput } from '../../../components/common/DatePickerInput';
import { today } from '../../../utils/formatters';

export const NutritionGoalSheet = ({ visible, onClose, onSaved }) => {
  const { user } = useAuth();
  const toast = useToast();

  const [form, setForm] = useState({
    dailyCaloriesTarget: '',
    proteinTarget: '',
    carbTarget: '',
    fatTarget: '',
    effectiveFrom: today(),
    effectiveTo: '',
  });
  const [submitting, setSubmitting] = useState(false);

  const handleSave = async () => {
    if (!form.dailyCaloriesTarget) { toast('Daily calories target is required', 'warning'); return; }
    setSubmitting(true);
    try {
      await postData(`${API_FM_NUTRITION}/goals`, {
        username: user?.username,
        dailyCaloriesTarget: parseFloat(form.dailyCaloriesTarget),
        proteinTarget: parseFloat(form.proteinTarget) || 0,
        carbTarget: parseFloat(form.carbTarget) || 0,
        fatTarget: parseFloat(form.fatTarget) || 0,
        effectiveFrom: form.effectiveFrom,
        ...(form.effectiveTo && { effectiveTo: form.effectiveTo }),
      });
      toast('Nutrition goal set!');
      onClose();
      if (onSaved) await onSaved();
    } catch (err) {
      toast(err.message, 'error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <BottomSheet visible={visible} onClose={onClose} title="Set Nutrition Goal">
      <Input
        label="Daily Calories Target (kcal) *"
        placeholder="e.g. 2000"
        value={form.dailyCaloriesTarget}
        onChangeText={v => setForm(f => ({ ...f, dailyCaloriesTarget: v }))}
        keyboardType="numeric"
      />
      <Input
        label="Protein Target (g)"
        placeholder="e.g. 150"
        value={form.proteinTarget}
        onChangeText={v => setForm(f => ({ ...f, proteinTarget: v }))}
        keyboardType="numeric"
      />
      <Input
        label="Carbs Target (g)"
        placeholder="e.g. 250"
        value={form.carbTarget}
        onChangeText={v => setForm(f => ({ ...f, carbTarget: v }))}
        keyboardType="numeric"
      />
      <Input
        label="Fat Target (g)"
        placeholder="e.g. 65"
        value={form.fatTarget}
        onChangeText={v => setForm(f => ({ ...f, fatTarget: v }))}
        keyboardType="numeric"
      />
      <DatePickerInput
        label="Effective From"
        value={form.effectiveFrom}
        onChange={v => setForm(f => ({ ...f, effectiveFrom: v }))}
      />
      <DatePickerInput
        label="Effective To (optional)"
        value={form.effectiveTo}
        onChange={v => setForm(f => ({ ...f, effectiveTo: v }))}
      />
      <Button
        title="Save Goal"
        onPress={handleSave}
        loading={submitting}
        style={{ marginTop: 8 }}
      />
    </BottomSheet>
  );
};
