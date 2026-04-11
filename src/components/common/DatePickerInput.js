import React, { useState } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, Platform } from 'react-native';
import DateTimePicker from '@react-native-community/datetimepicker';
import { Ionicons } from '@expo/vector-icons';
import { colors } from '../../theme/colors';

/**
 * DatePickerInput
 *
 * Props:
 *   label      – field label string
 *   value      – ISO date string "YYYY-MM-DD"
 *   onChange   – (isoString: string) => void
 *   minDate    – optional Date object
 *   maxDate    – optional Date object
 */
export const DatePickerInput = ({ label, value, onChange, minDate, maxDate }) => {
  const [show, setShow] = useState(false);

  // Parse the current ISO value into a Date (safe on Android/Hermes)
  const parseValue = () => {
    if (!value) return new Date();
    const parts = String(value).split('-').map(Number);
    if (parts.length === 3) return new Date(parts[0], parts[1] - 1, parts[2]);
    return new Date();
  };

  const displayValue = () => {
    if (!value) return 'Select date';
    const d = parseValue();
    return d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
  };

  const handleChange = (_event, selectedDate) => {
    setShow(false);
    if (!selectedDate) return;
    // Format as YYYY-MM-DD
    const y = selectedDate.getFullYear();
    const m = String(selectedDate.getMonth() + 1).padStart(2, '0');
    const d = String(selectedDate.getDate()).padStart(2, '0');
    onChange(`${y}-${m}-${d}`);
  };

  return (
    <View style={styles.wrapper}>
      {label ? <Text style={styles.label}>{label}</Text> : null}
      <TouchableOpacity style={styles.field} onPress={() => setShow(true)} activeOpacity={0.7}>
        <Ionicons name="calendar-outline" size={18} color={colors.primary} style={styles.icon} />
        <Text style={[styles.valueText, !value && styles.placeholder]}>
          {displayValue()}
        </Text>
        <Ionicons name="chevron-down" size={16} color={colors.textSecondary} />
      </TouchableOpacity>

      {show && (
        <DateTimePicker
          value={parseValue()}
          mode="date"
          display={Platform.OS === 'ios' ? 'spinner' : 'default'}
          onChange={handleChange}
          minimumDate={minDate}
          maximumDate={maxDate}
        />
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  wrapper: { marginBottom: 12 },
  label: {
    fontSize: 13, fontWeight: '600', color: colors.text, marginBottom: 6,
  },
  field: {
    flexDirection: 'row', alignItems: 'center',
    borderWidth: 1.5, borderColor: colors.gray200, borderRadius: 12,
    backgroundColor: colors.white, paddingHorizontal: 14, paddingVertical: 13,
    gap: 10,
  },
  icon: { flexShrink: 0 },
  valueText: { flex: 1, fontSize: 14, color: colors.text, fontWeight: '500' },
  placeholder: { color: colors.textSecondary },
});
