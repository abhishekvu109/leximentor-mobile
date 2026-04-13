import React, { useState, useEffect } from 'react';
import {
  View, Text, StyleSheet, FlatList, ActivityIndicator, RefreshControl,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useToast } from '../../../context/ToastContext';
import { fetchData } from '../../../services/dataService';
import { API_FM_TRAININGS } from '../../../constants/api';
import { EmptyState } from '../../../components/common/EmptyState';
import { colors } from '../../../theme/fitmateColors';

const GRADIENT_COLORS = [
  colors.primary,
  colors.secondary,
  colors.info,
  colors.warning,
  colors.success,
  colors.danger,
];

export const TrainingTypesScreen = () => {
  const toast = useToast();
  const [trainings, setTrainings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const loadTrainings = async () => {
    try {
      const res = await fetchData(`${API_FM_TRAININGS}?page=0&size=50`);
      const list = res?.data?.content ?? res?.data ?? res?.content ?? [];
      setTrainings(Array.isArray(list) ? list : []);
    } catch (err) {
      toast(err.message, 'error');
    }
  };

  const fetchAll = async () => {
    setLoading(true);
    await loadTrainings();
    setLoading(false);
  };

  const onRefresh = async () => {
    setRefreshing(true);
    await loadTrainings();
    setRefreshing(false);
  };

  useEffect(() => { fetchAll(); }, []);

  const renderItem = ({ item, index }) => {
    const color = GRADIENT_COLORS[index % GRADIENT_COLORS.length];
    return (
      <View style={[styles.card, { borderLeftColor: color }]}>
        <View style={[styles.cardIcon, { backgroundColor: color + '18' }]}>
          <Ionicons name="fitness-outline" size={22} color={color} />
        </View>
        <View style={styles.cardBody}>
          <Text style={styles.cardTitle}>{item.name}</Text>
          {item.description ? (
            <Text style={styles.cardDesc} numberOfLines={2}>{item.description}</Text>
          ) : null}
        </View>
      </View>
    );
  };

  if (loading) {
    return <View style={styles.center}><ActivityIndicator color={colors.primary} size="large" /></View>;
  }

  return (
    <FlatList
      style={styles.container}
      data={trainings}
      keyExtractor={item => String(item.refId ?? item.name)}
      renderItem={renderItem}
      contentContainerStyle={styles.listContent}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={[colors.primary]} />}
      showsVerticalScrollIndicator={false}
      ListEmptyComponent={
        <EmptyState icon="fitness-outline" title="No training types" message="No training types found" />
      }
    />
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  listContent: { padding: 16 },
  card: {
    flexDirection: 'row', alignItems: 'center', gap: 14,
    backgroundColor: colors.white, borderRadius: 14, padding: 14, marginBottom: 10,
    borderLeftWidth: 4,
    shadowColor: '#000', shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05, shadowRadius: 4, elevation: 2,
    borderWidth: 1, borderColor: colors.gray100,
  },
  cardIcon: { width: 44, height: 44, borderRadius: 12, alignItems: 'center', justifyContent: 'center', flexShrink: 0 },
  cardBody: { flex: 1 },
  cardTitle: { fontSize: 15, fontWeight: '700', color: colors.text },
  cardDesc: { fontSize: 12, color: colors.textSecondary, marginTop: 3, lineHeight: 16 },
});
