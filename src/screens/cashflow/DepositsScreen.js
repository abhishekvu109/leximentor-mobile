import React, { useState, useEffect, useCallback } from 'react';
import {
  View, Text, StyleSheet, FlatList, TouchableOpacity,
  RefreshControl, Alert, ActivityIndicator,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { postData, putData, deleteData } from '../../services/dataService';
import { API_DEPOSITS, API_HOUSEHOLDS } from '../../constants/api';
import { Button } from '../../components/common/Button';
import { Input } from '../../components/common/Input';
import { DatePickerInput } from '../../components/common/DatePickerInput';
import { EmptyState } from '../../components/common/EmptyState';
import { BottomSheet } from '../../components/common/BottomSheet';
import { SelectSheet } from '../../components/common/SelectSheet';
import { colors } from '../../theme/colors';
import { formatCurrency, formatDate, today, getCurrentMonthDates } from '../../utils/formatters';

const EMPTY_FORM = { amount: '', source: '', depositDate: today(), notes: '', householdRefId: '' };

export const DepositsScreen = () => {
  const { user } = useAuth();
  const toast = useToast();
  const [deposits, setDeposits] = useState([]);
  const [households, setHouseholds] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [totalDeposited, setTotalDeposited] = useState(0);

  // Form (Add / Edit)
  const [showForm, setShowForm] = useState(false);
  const [editingDeposit, setEditingDeposit] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [errors, setErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);
  const [showHHSheet, setShowHHSheet] = useState(false);

  // Filter
  const { from, to } = getCurrentMonthDates();
  const [showFilter, setShowFilter] = useState(false);
  const [filter, setFilter] = useState({ from, to, amountFrom: '', amountTo: '', householdRefId: '', source: '' });
  const [activeFilter, setActiveFilter] = useState({ from, to, amountFrom: '', amountTo: '', householdRefId: '', source: '' });
  const [showFilterHHSheet, setShowFilterHHSheet] = useState(false);

  const loadHouseholds = useCallback(async () => {
    try {
      const res = await postData(`${API_HOUSEHOLDS}/search`, { user: user?.username });
      setHouseholds((res?.data || []).map(h => ({ label: h.name, value: String(h.refId) })));
    } catch (err) { console.warn(err.message); }
  }, [user]);

  const loadDeposits = useCallback(async (f = activeFilter) => {
    try {
      const res = await postData(`${API_DEPOSITS}/search`, {
        username: user?.username,
        sortBy: 'depositDate', sortDir: 'desc',
        ...(f.from && { depositDateFrom: f.from }),
        ...(f.to && { depositDateTo: f.to }),
        ...(f.amountFrom && { amountFrom: parseFloat(f.amountFrom) }),
        ...(f.amountTo && { amountTo: parseFloat(f.amountTo) }),
        ...(f.householdRefId && { householdRefId: f.householdRefId }),
        ...(f.source && { source: f.source }),
      });
      const list = res?.data || [];
      setDeposits(list);
      setTotalDeposited(list.reduce((s, d) => s + (d.amount || 0), 0));
    } catch (err) { console.warn(err.message); }
  }, [user, activeFilter]);

  const fetchAll = async () => {
    setLoading(true);
    await Promise.all([loadHouseholds(), loadDeposits()]);
    setLoading(false);
  };

  const onRefresh = async () => {
    setRefreshing(true);
    await loadDeposits();
    setRefreshing(false);
  };

  useEffect(() => { fetchAll(); }, []);

  // ── Form open helpers ─────────────────────────────────────────────────────
  const openAdd = () => {
    setEditingDeposit(null);
    setForm(EMPTY_FORM);
    setErrors({});
    setShowForm(true);
  };

  const openEdit = (dep) => {
    setEditingDeposit(dep);
    setForm({
      amount: String(dep.amount),
      source: dep.source || '',
      depositDate: dep.depositDate || today(),
      notes: dep.notes || '',
      householdRefId: String(dep.householdRefId || ''),
    });
    setErrors({});
    setShowForm(true);
  };

  // ── CRUD ──────────────────────────────────────────────────────────────────
  const validate = () => {
    const e = {};
    if (!form.amount || isNaN(parseFloat(form.amount))) e.amount = 'Enter a valid amount';
    if (!form.source.trim()) e.source = 'Source is required';
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const handleSave = async () => {
    if (!validate()) return;
    setSubmitting(true);
    const payload = [{
      ...(editingDeposit ? { refId: String(editingDeposit.refId), uuid: editingDeposit.uuid } : {}),
      username: user?.username,
      amount: parseFloat(form.amount),
      depositDate: form.depositDate,
      source: form.source.trim(),
      notes: form.notes,
      householdRefId: form.householdRefId || undefined,
    }];
    try {
      if (editingDeposit) {
        await putData(API_DEPOSITS, payload);
        toast('Deposit updated!');
      } else {
        await postData(API_DEPOSITS, payload);
        toast('Deposit recorded!');
      }
      setShowForm(false);
      await loadDeposits();
    } catch (err) {
      toast(err.message, 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = (dep) => {
    Alert.alert('Delete Deposit', `Delete ₹${dep.amount} from "${dep.source}"?`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete', style: 'destructive',
        onPress: async () => {
          try {
            await deleteData(API_DEPOSITS, [{ refId: String(dep.refId) }]);
            await loadDeposits();
          } catch (err) { toast(err.message, 'error'); }
        },
      },
    ]);
  };

  // ── Filter ────────────────────────────────────────────────────────────────
  const applyFilter = async () => {
    setActiveFilter({ ...filter });
    setShowFilter(false);
    setLoading(true);
    await loadDeposits(filter);
    setLoading(false);
  };

  const resetFilter = async () => {
    const reset = { from, to, amountFrom: '', amountTo: '', householdRefId: '', source: '' };
    setFilter(reset);
    setActiveFilter(reset);
    setShowFilter(false);
    setLoading(true);
    await loadDeposits(reset);
    setLoading(false);
  };

  const hhLabel = (refId) => households.find(h => h.value === String(refId))?.label || '';
  const hasFilter = activeFilter.amountFrom || activeFilter.amountTo || activeFilter.householdRefId || activeFilter.source;

  // ── Render item ───────────────────────────────────────────────────────────
  const renderItem = ({ item: dep }) => (
    <View style={styles.depCard}>
      <View style={styles.depIcon}>
        <Ionicons name="save" size={20} color={colors.info} />
      </View>
      <View style={{ flex: 1 }}>
        <Text style={styles.depSource}>{dep.source}</Text>
        <Text style={styles.depDate}>{formatDate(dep.depositDate)}</Text>
        {hhLabel(dep.householdRefId) ? (
          <Text style={styles.depHH}>🏠 {hhLabel(dep.householdRefId)}</Text>
        ) : null}
        {dep.notes ? <Text style={styles.depNotes} numberOfLines={1}>{dep.notes}</Text> : null}
      </View>
      <View style={{ alignItems: 'flex-end', gap: 10 }}>
        <Text style={styles.depAmount}>{formatCurrency(dep.amount)}</Text>
        <View style={styles.actionRow}>
          <TouchableOpacity onPress={() => openEdit(dep)} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
            <Ionicons name="pencil-outline" size={16} color={colors.primary} />
          </TouchableOpacity>
          <TouchableOpacity onPress={() => handleDelete(dep)} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
            <Ionicons name="trash-outline" size={16} color={colors.danger} />
          </TouchableOpacity>
        </View>
      </View>
    </View>
  );

  return (
    <View style={styles.container}>
      {/* Summary bar */}
      <View style={styles.summaryBar}>
        <View>
          <Text style={styles.summaryLabel}>Total Deposited</Text>
          <Text style={styles.summaryValue}>{formatCurrency(totalDeposited)}</Text>
        </View>
        <View style={styles.summaryActions}>
          <TouchableOpacity
            style={[styles.filterBtn, hasFilter && styles.filterBtnActive]}
            onPress={() => setShowFilter(true)}
          >
            <Ionicons name="filter-outline" size={17} color={hasFilter ? colors.white : colors.primary} />
            <Text style={[styles.filterBtnText, hasFilter && styles.filterBtnTextActive]}>
              Filter{hasFilter ? ' ●' : ''}
            </Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.addBtn} onPress={openAdd}>
            <Ionicons name="add" size={22} color={colors.white} />
          </TouchableOpacity>
        </View>
      </View>

      {/* Filter pills */}
      {hasFilter && (
        <View style={styles.pillRow}>
          {activeFilter.householdRefId ? <View style={styles.pill}><Text style={styles.pillText}>{hhLabel(activeFilter.householdRefId)}</Text></View> : null}
          {activeFilter.source ? <View style={styles.pill}><Text style={styles.pillText}>{activeFilter.source}</Text></View> : null}
          {activeFilter.amountFrom || activeFilter.amountTo ? (
            <View style={styles.pill}>
              <Text style={styles.pillText}>
                {activeFilter.amountFrom ? `≥${activeFilter.amountFrom}` : ''}{activeFilter.amountFrom && activeFilter.amountTo ? ' – ' : ''}{activeFilter.amountTo ? `≤${activeFilter.amountTo}` : ''}
              </Text>
            </View>
          ) : null}
          <TouchableOpacity onPress={resetFilter}>
            <Text style={styles.clearFilter}>Clear</Text>
          </TouchableOpacity>
        </View>
      )}

      {loading ? (
        <View style={styles.center}><ActivityIndicator color={colors.primary} size="large" /></View>
      ) : (
        <FlatList
          data={deposits}
          keyExtractor={item => String(item.refId)}
          renderItem={renderItem}
          contentContainerStyle={styles.listContent}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={[colors.primary]} />}
          showsVerticalScrollIndicator={false}
          ListHeaderComponent={
            deposits.length > 0 ? (
              <Text style={styles.countText}>{deposits.length} deposit{deposits.length !== 1 ? 's' : ''}</Text>
            ) : null
          }
          ListEmptyComponent={
            <EmptyState icon="save-outline" title="No deposits found" message="Add a deposit or adjust your filters" />
          }
        />
      )}

      {/* ── Form Sheet (Add / Edit) ── */}
      <BottomSheet
        visible={showForm}
        onClose={() => setShowForm(false)}
        title={editingDeposit ? 'Edit Deposit' : 'Record Deposit'}
      >
        <Input label="Amount *" placeholder="0.00" value={form.amount}
          onChangeText={v => setForm(f => ({ ...f, amount: v }))}
          keyboardType="numeric" error={errors.amount} />
        <Input label="Source *" placeholder="e.g. Bank Transfer, Cash"
          value={form.source} onChangeText={v => setForm(f => ({ ...f, source: v }))}
          error={errors.source} />
        <DatePickerInput
          label="Date"
          value={form.depositDate}
          onChange={v => setForm(f => ({ ...f, depositDate: v }))}
        />
        <Input label="Household (Optional)"
          value={households.find(h => h.value === form.householdRefId)?.label}
          onPress={() => setShowHHSheet(true)}
          rightIcon={<Ionicons name="chevron-down" size={18} color={colors.textSecondary} />}
          placeholder="Select household" />
        <Input label="Notes" placeholder="Optional notes..." value={form.notes}
          onChangeText={v => setForm(f => ({ ...f, notes: v }))} multiline numberOfLines={3} />
        <Button
          title={editingDeposit ? 'Update Deposit' : 'Record Deposit'}
          onPress={handleSave}
          loading={submitting}
          style={{ marginTop: 8 }}
        />
        <Button title="Cancel" onPress={() => setShowForm(false)} variant="secondary" style={{ marginTop: 10 }} />
      </BottomSheet>

      {/* ── Filter Sheet ── */}
      <BottomSheet visible={showFilter} onClose={() => setShowFilter(false)} title="Filter Deposits">
        <Input label="Household"
          value={households.find(h => h.value === filter.householdRefId)?.label}
          onPress={() => setShowFilterHHSheet(true)}
          rightIcon={<Ionicons name="chevron-down" size={18} color={colors.textSecondary} />}
          placeholder="All households" />
        <Input label="Source" placeholder="e.g. Salary, Bank" value={filter.source}
          onChangeText={v => setFilter(f => ({ ...f, source: v }))} />
        <DatePickerInput
          label="From Date"
          value={filter.from}
          onChange={v => setFilter(f => ({ ...f, from: v }))}
        />
        <DatePickerInput
          label="To Date"
          value={filter.to}
          onChange={v => setFilter(f => ({ ...f, to: v }))}
        />
        <Input label="Min Amount" placeholder="0.00" value={filter.amountFrom}
          onChangeText={v => setFilter(f => ({ ...f, amountFrom: v }))} keyboardType="numeric" />
        <Input label="Max Amount" placeholder="0.00" value={filter.amountTo}
          onChangeText={v => setFilter(f => ({ ...f, amountTo: v }))} keyboardType="numeric" />
        <Button title="Apply Filter" onPress={applyFilter} style={{ marginTop: 8 }} />
        <Button title="Reset" onPress={resetFilter} variant="secondary" style={{ marginTop: 10 }} />
      </BottomSheet>

      {/* Select sheets */}
      <SelectSheet visible={showHHSheet} onClose={() => setShowHHSheet(false)}
        title="Select Household"
        options={[{ label: 'No Household', value: '' }, ...households]}
        value={form.householdRefId} onSelect={v => setForm(f => ({ ...f, householdRefId: v }))} />
      <SelectSheet visible={showFilterHHSheet} onClose={() => setShowFilterHHSheet(false)}
        title="Filter by Household"
        options={[{ label: 'All Households', value: '' }, ...households]}
        value={filter.householdRefId} onSelect={v => setFilter(f => ({ ...f, householdRefId: v }))} />
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },

  summaryBar: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    backgroundColor: colors.white, paddingHorizontal: 20, paddingVertical: 14,
    borderBottomWidth: 1, borderBottomColor: colors.gray100,
  },
  summaryLabel: { fontSize: 12, color: colors.textSecondary },
  summaryValue: { fontSize: 24, fontWeight: '800', color: colors.info, marginTop: 2 },
  summaryActions: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  filterBtn: {
    flexDirection: 'row', alignItems: 'center', gap: 5,
    borderWidth: 1.5, borderColor: colors.primary, borderRadius: 10,
    paddingHorizontal: 12, paddingVertical: 7,
  },
  filterBtnActive: { backgroundColor: colors.primary },
  filterBtnText: { fontSize: 13, color: colors.primary, fontWeight: '600' },
  filterBtnTextActive: { color: colors.white },
  addBtn: {
    width: 42, height: 42, borderRadius: 14,
    backgroundColor: colors.info, alignItems: 'center', justifyContent: 'center',
  },

  pillRow: {
    flexDirection: 'row', flexWrap: 'wrap', gap: 6, alignItems: 'center',
    paddingHorizontal: 16, paddingVertical: 8,
    backgroundColor: colors.white, borderBottomWidth: 1, borderBottomColor: colors.gray100,
  },
  pill: {
    backgroundColor: colors.infoLight, borderRadius: 20, paddingHorizontal: 10, paddingVertical: 4,
  },
  pillText: { fontSize: 12, color: colors.info, fontWeight: '600' },
  clearFilter: { fontSize: 12, color: colors.danger, fontWeight: '600' },

  listContent: { padding: 16, paddingBottom: 30 },
  countText: { fontSize: 12, color: colors.textSecondary, marginBottom: 10, fontWeight: '500' },

  depCard: {
    flexDirection: 'row', alignItems: 'flex-start', gap: 12,
    backgroundColor: colors.white, borderRadius: 16, padding: 14, marginBottom: 10,
    shadowColor: '#000', shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05, shadowRadius: 4, elevation: 2,
    borderWidth: 1, borderColor: colors.gray100,
  },
  depIcon: {
    width: 42, height: 42, borderRadius: 12,
    backgroundColor: colors.infoLight, alignItems: 'center', justifyContent: 'center',
  },
  depSource: { fontSize: 15, fontWeight: '700', color: colors.text },
  depDate: { fontSize: 12, color: colors.textSecondary, marginTop: 2 },
  depHH: { fontSize: 12, color: colors.textMuted, marginTop: 2 },
  depNotes: { fontSize: 12, color: colors.textMuted, marginTop: 2, fontStyle: 'italic' },
  depAmount: { fontSize: 16, fontWeight: '800', color: colors.info },
  actionRow: { flexDirection: 'row', gap: 12, alignItems: 'center' },
});
