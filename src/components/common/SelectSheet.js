import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet, FlatList } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { BottomSheet } from './BottomSheet';
import { colors } from '../../theme/colors';

export const SelectSheet = ({ visible, onClose, title, options, value, onSelect }) => (
  <BottomSheet visible={visible} onClose={onClose} title={title} scrollable={false}>
    <FlatList
      data={options}
      keyExtractor={(item) => String(item.value)}
      renderItem={({ item }) => {
        const selected = item.value === value;
        return (
          <TouchableOpacity
            style={[styles.item, selected && styles.selectedItem]}
            onPress={() => { onSelect(item.value); onClose(); }}
            activeOpacity={0.7}
          >
            <Text style={[styles.label, selected && styles.selectedLabel]}>{item.label}</Text>
            {selected && <Ionicons name="checkmark-circle" size={20} color={colors.primary} />}
          </TouchableOpacity>
        );
      }}
      style={{ maxHeight: 350 }}
      showsVerticalScrollIndicator={false}
    />
  </BottomSheet>
);

const styles = StyleSheet.create({
  item: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 14,
    paddingHorizontal: 4,
    borderBottomWidth: 1,
    borderBottomColor: colors.gray100,
  },
  selectedItem: {
    backgroundColor: colors.primaryLight,
    marginHorizontal: -4,
    paddingHorizontal: 8,
    borderRadius: 10,
  },
  label: {
    fontSize: 15,
    color: colors.text,
  },
  selectedLabel: {
    color: colors.primary,
    fontWeight: '600',
  },
});
