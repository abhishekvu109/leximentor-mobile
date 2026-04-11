import React, { useState, useEffect, useCallback } from 'react';
import {
  View, Text, StyleSheet, FlatList, TouchableOpacity,
  RefreshControl, Alert, ActivityIndicator,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { postData, deleteData } from '../../services/dataService';
import { API_EARNINGS } from '../../constants/api';
import { Button } from '../../components/common/Button';
import { Input } from '../../components/common/Input';
import { EmptyState } from '../../components/common/EmptyState';
import { BottomSheet } from '../../components/common/BottomSheet';
import { colors } from '../../theme/colors';
import { formatCurrency, formatDate, today } from '../../utils/formatters';

export const EarningsScreen = () => {
  const { user } = useAuth();
  const toast = useToast();
  const [earnings, setEarnings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [showAdd, setShowAdd] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [totalEarned, setTotalEarned] = useState(0);
  const [form, setForm] = useState({ amount: '', source: '', depositDate: today(), notes: '' });
  const [errors, setErrors] = useState({});

  const loadEarnings = useCallback(async () => {
    try {
      const res = await postData(`${API_EARNINGS}/search`, {
        username: user?.username,
        sortBy: 'depositDate', sortDir: 'desc',
      });
      const list = res?.data || [];
      setEarnings(list);
      setTotalEarned(list.reduce((s, e) => s + (e.amount || 0), 0));
    } catch (err) { console.warn(err.message); }
  }, [user]);

  const fetchAll = async () => {
    setLoading(true);
    await loadEarnings();
    setLoading(false);
  };

  const onRefresh = async () => {
    setRefreshing(true);
    await loadEarnings();
    setRefreshing(false);
  };

  useEffect(() => { fetchAll(); }, []);

  const validate = () => {
    const e = {};
    if (!form.amount || isNaN(parseFloat(form.amount))) e.amount = 'Enter a valid amount';
    if (!form.source.trim()) e.source = 'Source is required';
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const handleAdd = async () => {
    if (!validate()) return;
    setSubmitting(true);
    try {
      await postData(API_EARNINGS, [{
        username: user?.username,
        amount: parseFloat(form.amount),
        depositDate: form.depositDate,
        source: form.source.trim(),
        notes: form.notes,
      }]);
      setShowAdd(false);
      setForm({ amount: '', source: '', depositDate: today(), notes: '' });
      await loadEarnings();
      toast('Earning recorded!');
    } catch (err) {
      toast(err.message, 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = (earning) => {
    Alert.alert('Delete Earning', `Delete this ₹${earning.amount} from "${earning.source}"?`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete', style: 'destructive',
        onPress: async () => {
          try {
            await deleteData(API_EARNINGS, [{ refId: String(earning.refId) }]);
            await loadEarnings();
          } catch (err) { toast(err.message, 'error'); }
        },
      },
    ]);
  };

  const renderItem = ({ item: earning }) => (
    <View style={styles.earningCard}>
      <View style={styles.earningIcon}>
        <Ionicons name="trending-up" size={20} color={colors.success} />
      </View>
      <View style={{ flex: 1 }}>
        <Text style={styles.earningSource}>{earning.source}</Text>
        <Text style={styles.earningDate}>{formatDate(earning.depositDate)}</Text>
        {earning.notes ? (
          <Text style={styles.earningNotes} numberOfLines={1}>{earning.notes}</Text>
        ) : null}
      </View>
      <View style={{ alignItems: 'flex-end', gap: 8 }}>
        <Text style={styles.earningAmount}>+{formatCurrency(earning.amount)}</Text>
        <TouchableOpacity onPress={() => handleDelete(earning)} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
          <Ionicons name="trash-outline" size={16} color={colors.danger} />
        </TouchableOpacity>
      </View>
    </View>
  );

  return (
    <View style={styles.container}>
      {/* Summary */}
      <View style={styles.summaryBar}>
        <View style={styles.summaryLeft}>
          <Text style={styles.summaryLabel}>Total Earned</Text>
          <Text style={styles.summaryValue}>{formatCurrency(totalEarned)}</Text>
        </View>
        <TouchableOpacity style={styles.addBtn} onPress={() => setShowAdd(true)}>
          <Ionicons name="add" size={22} color={colors.white} />
          <Text style={styles.addBtnText}>Add Income</Text>
        </TouchableOpacity>
      </View>

      {loading ? (
        <View style={styles.center}><ActivityIndicator color={colors.primary} size="large" /></View>
      ) : (
        <FlatList
          data={earnings}
          keyExtractor={item => String(item.refId)}
          renderItem={renderItem}
          contentContainerStyle={styles.listContent}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={[colors.primary]} />}
          showsVerticalScrollIndicator={false}
          ListEmptyComponent={
            <EmptyState
              icon="trending-up-outline"
              title="No earnings recorded"
              message="Log your income sources here"
            />
          }
          ListHeaderComponent={
            earnings.length > 0 ? (
              <View style={styles.listHeader}>
                <Text style={styles.listHeaderText}>{earnings.length} transactions</Text>
              </View>
            ) : null
          }
        />
      )}

      {/* Add Earning Sheet */}
      <BottomSheet visible={showAdd} onClose={() => setShowAdd(false)} title="Log Income">
        <Input label="Amount *" placeholder="0.00" value={form.amount}
          onChangeText={v => setForm(f => ({ ...f, amount: v }))}
          keyboardType="numeric" error={errors.amount} />
        <Input label="Source *" placeholder="e.g. Salary, Freelance, Dividend"
          value={form.source} onChangeText={v => setForm(f => ({ ...f, source: v }))}
          error={errors.source} />
        <Input label="Date" placeholder="YYYY-MM-DD" value={form.depositDate}
          onChangeText={v => setForm(f => ({ ...f, depositDate: v }))} />
        <Input label="Notes" placeholder="Optional notes..."
          value={form.notes} onChangeText={v => setForm(f => ({ ...f, notes: v }))}
          multiline numberOfLines={3} />
        <Button title="Record Income" onPress={handleAdd} loading={submitting} style={{ marginTop: 8 }} />
        <Button title="Cancel" onPress={() => setShowAdd(false)} variant="secondary" style={{ marginTop: 10 }} />
      </BottomSheet>
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },

  summaryBar: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    backgroundColor: colors.white, paddingHorizontal: 20, paddingVertical: 16,
    borderBottomWidth: 1, borderBottomColor: colors.gray100,
  },
  summaryLeft: {},
  summaryLabel: { fontSize: 12, color: colors.textSecondary },
  summaryValue: { fontSize: 24, fontWeight: '800', color: colors.success, marginTop: 2 },
  addBtn: {
    flexDirection: 'row', alignItems: 'center', gap: 6,
    backgroundColor: colors.success, borderRadius: 12,
    paddingHorizontal: 14, paddingVertical: 10,
  },
  addBtnText: { color: colors.white, fontWeight: '700', fontSize: 14 },

  listContent: { padding: 16, paddingBottom: 30 },
  listHeader: { marginBottom: 10 },
  listHeaderText: { fontSize: 13, color: colors.textSecondary, fontWeight: '500' },

  earningCard: {
    flexDirection: 'row', alignItems: 'flex-start', gap: 12,
    backgroundColor: colors.white, borderRadius: 16, padding: 14, marginBottom: 10,
    shadowColor: '#000', shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05, shadowRadius: 4, elevation: 2,
    borderWidth: 1, borderColor: colors.gray100,
  },
  earningIcon: {
    width: 42, height: 42, borderRadius: 12,
    backgroundColor: colors.successLight,
    alignItems: 'center', justifyContent: 'center',
  },
  earningSource: { fontSize: 15, fontWeight: '700', color: colors.text },
  earningDate: { fontSize: 12, color: colors.textSecondary, marginTop: 2 },
  earningNotes: { fontSize: 12, color: colors.textMuted, marginTop: 3, fontStyle: 'italic' },
  earningAmount: { fontSize: 16, fontWeight: '800', color: colors.success },
});
