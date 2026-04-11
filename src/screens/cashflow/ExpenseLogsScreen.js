import React, { useState, useEffect, useCallback, useRef } from 'react';
import {
  View, Text, StyleSheet, FlatList, TouchableOpacity,
  RefreshControl, Alert, ActivityIndicator,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { postData, putData, deleteData } from '../../services/dataService';
import { API_EXPENSES, API_HOUSEHOLDS, API_CATEGORIES } from '../../constants/api';
import { Button } from '../../components/common/Button';
import { Input } from '../../components/common/Input';
import { DatePickerInput } from '../../components/common/DatePickerInput';
import { EmptyState } from '../../components/common/EmptyState';
import { BottomSheet } from '../../components/common/BottomSheet';
import { SelectSheet } from '../../components/common/SelectSheet';
import { colors } from '../../theme/colors';
import { formatCurrency, formatDate, today, getCurrentMonthDates } from '../../utils/formatters';

const PAGE_SIZE = 10;

const EXPENSE_TYPE_OPTIONS = [
  { label: 'One Time', value: 'ONE_TIME' },
  { label: 'Recurring', value: 'RECURRING' },
];

const PAYMENT_MODE_OPTIONS = [
  { label: 'UPI', value: 'UPI' },
  { label: 'Debit Card', value: 'DEBIT_CARD' },
  { label: 'Credit Card', value: 'CREDIT_CARD' },
  { label: 'Cash', value: 'CASH' },
  { label: 'Internet Banking', value: 'INTERNET_BANKING' },
  { label: 'Others', value: 'OTHERS' },
];

const paymentIcon = (mode) => {
  const map = {
    UPI: 'phone-portrait-outline',
    DEBIT_CARD: 'card-outline',
    CREDIT_CARD: 'card',
    CASH: 'cash-outline',
    INTERNET_BANKING: 'globe-outline',
    OTHERS: 'ellipsis-horizontal-outline',
  };
  return map[mode] || 'card-outline';
};

export const ExpenseLogsScreen = ({ navigation }) => {
  const { user } = useAuth();
  const toast = useToast();

  // All expenses fetched from server (source of truth)
  const [allExpenses, setAllExpenses] = useState([]);
  // Paginated slice shown in the list
  const [displayedExpenses, setDisplayedExpenses] = useState([]);
  const [currentPage, setCurrentPage] = useState(1);
  const [loadingMore, setLoadingMore] = useState(false);

  const [households, setHouseholds] = useState([]);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [showForm, setShowForm] = useState(false);
  const [editingExpense, setEditingExpense] = useState(null);
  const [showFilter, setShowFilter] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  // Select sheets
  const [showHHSheet, setShowHHSheet] = useState(false);
  const [showCatSheet, setShowCatSheet] = useState(false);
  const [showTypeSheet, setShowTypeSheet] = useState(false);
  const [showPaymentSheet, setShowPaymentSheet] = useState(false);
  const [showFilterHHSheet, setShowFilterHHSheet] = useState(false);

  const { from, to } = getCurrentMonthDates();
  const [form, setForm] = useState({
    description: '', amount: '', expenseDate: today(),
    householdRefId: '', categoryRefId: '', type: 'ONE_TIME', paymentMode: 'UPI',
  });
  const [filter, setFilter] = useState({
    householdRefId: '', from, to, amountFrom: '', amountTo: '',
  });
  const [totalSpent, setTotalSpent] = useState(0);

  // Derived pagination info
  const totalCount = allExpenses.length;
  const hasMore = displayedExpenses.length < totalCount;

  // Slice allExpenses to fill pages up to currentPage
  const applyPage = useCallback((all, page) => {
    setDisplayedExpenses(all.slice(0, page * PAGE_SIZE));
  }, []);

  const loadData = useCallback(async () => {
    try {
      const [hhRes, catRes] = await Promise.all([
        postData(`${API_HOUSEHOLDS}/search`, { user: user?.username }),
        postData(`${API_CATEGORIES}/search`, {}),
      ]);
      const hhs = hhRes?.data || [];
      setHouseholds(hhs.map(h => ({ label: h.name, value: String(h.refId) })));
      setCategories((catRes?.data || []).map(c => ({ label: c.name, value: String(c.refId) })));
    } catch (err) { console.warn(err.message); }
  }, [user]);

  const loadExpenses = useCallback(async () => {
    try {
      const payload = {
        sortBy: 'expenseDate', sortDir: 'desc',
        ...(filter.householdRefId && { householdRefId: filter.householdRefId }),
        ...(filter.from && { expenseDateFrom: filter.from }),
        ...(filter.to && { expenseDateTo: filter.to }),
        ...(filter.amountFrom && { amountFrom: parseFloat(filter.amountFrom) }),
        ...(filter.amountTo && { amountTo: parseFloat(filter.amountTo) }),
      };
      const res = await postData(`${API_EXPENSES}/search`, payload);
      const list = res?.data || [];
      setAllExpenses(list);
      setTotalSpent(list.reduce((s, e) => s + (e.amount || 0), 0));
      // Reset to page 1
      setCurrentPage(1);
      setDisplayedExpenses(list.slice(0, PAGE_SIZE));
    } catch (err) { console.warn(err.message); }
  }, [filter]);

  const fetchAll = async () => {
    setLoading(true);
    await Promise.all([loadData(), loadExpenses()]);
    setLoading(false);
  };

  const onRefresh = async () => {
    setRefreshing(true);
    await loadExpenses();
    setRefreshing(false);
  };

  useEffect(() => { fetchAll(); }, []);

  // Load next page
  const loadNextPage = useCallback(() => {
    if (loadingMore || !hasMore) return;
    setLoadingMore(true);
    const nextPage = currentPage + 1;
    setCurrentPage(nextPage);
    applyPage(allExpenses, nextPage);
    setLoadingMore(false);
  }, [loadingMore, hasMore, currentPage, allExpenses, applyPage]);

  const openAdd = () => {
    setEditingExpense(null);
    setForm({ description: '', amount: '', expenseDate: today(), householdRefId: '', categoryRefId: '', type: 'ONE_TIME', paymentMode: 'UPI' });
    setShowForm(true);
  };

  const openEdit = (exp) => {
    setEditingExpense(exp);
    setForm({
      description: exp.description || '',
      amount: String(exp.amount),
      expenseDate: exp.expenseDate || today(),
      householdRefId: String(exp.householdRefId || ''),
      categoryRefId: String(exp.categoryRefId || ''),
      type: exp.type || 'ONE_TIME',
      paymentMode: exp.paymentMode || 'UPI',
    });
    setShowForm(true);
  };

  const handleSave = async () => {
    if (!form.amount || isNaN(parseFloat(form.amount))) {
      toast('Enter a valid amount', 'warning');
      return;
    }
    setSubmitting(true);
    const payload = [{
      ...(editingExpense ? { refId: String(editingExpense.refId), uuid: editingExpense.uuid } : {}),
      owner: editingExpense?.owner || user?.username,
      amount: parseFloat(form.amount),
      expenseDate: form.expenseDate,
      description: form.description,
      householdRefId: form.householdRefId || undefined,
      categoryRefId: form.categoryRefId || undefined,
      type: form.type,
      paymentMode: form.paymentMode,
    }];
    try {
      if (editingExpense) {
        await putData(API_EXPENSES, payload);
        toast('Expense updated!');
      } else {
        await postData(API_EXPENSES, payload);
        toast('Expense logged!');
      }
      setShowForm(false);
      await loadExpenses();
    } catch (err) {
      toast(err.message, 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = (exp) => {
    Alert.alert('Delete', `Delete "${exp.description || 'expense'}"?`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete', style: 'destructive',
        onPress: async () => {
          try {
            await deleteData(API_EXPENSES, [{ refId: String(exp.refId) }]);
            await loadExpenses();
          } catch (err) { toast(err.message, 'error'); }
        },
      },
    ]);
  };

  const applyFilter = async () => {
    setShowFilter(false);
    setLoading(true);
    await loadExpenses();
    setLoading(false);
  };

  const categoryName = (refId) => categories.find(c => c.value === String(refId))?.label || '';

  const renderItem = ({ item: exp }) => (
    <View style={styles.expCard}>
      <View style={styles.expIcon}>
        <Ionicons name={paymentIcon(exp.paymentMode)} size={18} color={colors.primary} />
      </View>

      <View style={styles.expBody}>
        {/* description + amount */}
        <View style={styles.expTitleRow}>
          <Text style={styles.expDesc} numberOfLines={2}>{exp.description || 'Expense'}</Text>
          <Text style={styles.expAmount}>-{formatCurrency(exp.amount)}</Text>
        </View>

        {/* date · owner */}
        <View style={styles.expMetaRow}>
          <Ionicons name="calendar-outline" size={12} color={colors.textSecondary} />
          <Text style={styles.expMetaText}>{formatDate(exp.expenseDate)}</Text>
          {exp.owner ? (
            <>
              <Text style={styles.expMetaDot}>·</Text>
              <Ionicons name="person-outline" size={12} color={colors.textSecondary} />
              <Text style={styles.expMetaText}>{exp.owner}</Text>
            </>
          ) : null}
        </View>

        {/* category chip + actions */}
        <View style={styles.expFooterRow}>
          {categoryName(exp.categoryRefId) ? (
            <View style={styles.catChip}>
              <Text style={styles.catChipText}>{categoryName(exp.categoryRefId)}</Text>
            </View>
          ) : <View />}
          <View style={styles.actionRow}>
            <TouchableOpacity onPress={() => openEdit(exp)} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
              <Ionicons name="pencil-outline" size={15} color={colors.primary} />
            </TouchableOpacity>
            <TouchableOpacity onPress={() => handleDelete(exp)} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
              <Ionicons name="trash-outline" size={15} color={colors.danger} />
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </View>
  );

  const renderFooter = () => {
    if (!hasMore && totalCount > 0) {
      return (
        <View style={styles.footerEnd}>
          <Text style={styles.footerEndText}>
            Showing all {totalCount} expense{totalCount !== 1 ? 's' : ''}
          </Text>
        </View>
      );
    }
    if (!hasMore) return null;
    return (
      <View style={styles.footerLoader}>
        {loadingMore ? (
          <ActivityIndicator color={colors.primary} size="small" />
        ) : (
          <TouchableOpacity style={styles.loadMoreBtn} onPress={loadNextPage}>
            <Ionicons name="chevron-down-circle-outline" size={18} color={colors.primary} />
            <Text style={styles.loadMoreText}>
              Load more · {totalCount - displayedExpenses.length} remaining
            </Text>
          </TouchableOpacity>
        )}
      </View>
    );
  };

  const renderSummaryChip = () => {
    if (totalCount === 0) return null;
    return (
      <Text style={styles.pageChip}>
        {displayedExpenses.length} / {totalCount}
      </Text>
    );
  };

  return (
    <View style={styles.container}>
      {/* Summary bar */}
      <View style={styles.summaryBar}>
        <View>
          <Text style={styles.summaryLabel}>Total Spent</Text>
          <View style={styles.summaryValueRow}>
            <Text style={styles.summaryValue}>{formatCurrency(totalSpent)}</Text>
            {renderSummaryChip()}
          </View>
        </View>
        <View style={styles.summaryRight}>
          <TouchableOpacity style={styles.filterBtn} onPress={() => setShowFilter(true)}>
            <Ionicons name="filter-outline" size={18} color={colors.primary} />
            <Text style={styles.filterText}>Filter</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.addFab} onPress={openAdd}>
            <Ionicons name="add" size={22} color={colors.white} />
          </TouchableOpacity>
        </View>
      </View>

      {loading ? (
        <View style={styles.center}><ActivityIndicator color={colors.primary} size="large" /></View>
      ) : (
        <FlatList
          data={displayedExpenses}
          keyExtractor={item => String(item.refId)}
          renderItem={renderItem}
          contentContainerStyle={styles.listContent}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={[colors.primary]} />}
          showsVerticalScrollIndicator={false}
          onEndReached={loadNextPage}
          onEndReachedThreshold={0.3}
          ListFooterComponent={renderFooter}
          ListEmptyComponent={
            <EmptyState icon="receipt-outline" title="No expenses found" message="Log an expense or adjust filters" />
          }
        />
      )}

      {/* Add / Edit Expense Sheet */}
      <BottomSheet visible={showForm} onClose={() => setShowForm(false)} title={editingExpense ? 'Edit Expense' : 'Log Expense'}>
        <Input label="Description" placeholder="What did you spend on?" value={form.description}
          onChangeText={v => setForm(f => ({ ...f, description: v }))} />
        <Input label="Amount *" placeholder="0.00" value={form.amount}
          onChangeText={v => setForm(f => ({ ...f, amount: v }))} keyboardType="numeric" />
        <DatePickerInput
          label="Date"
          value={form.expenseDate}
          onChange={v => setForm(f => ({ ...f, expenseDate: v }))}
        />
        <Input label="Household"
          value={households.find(h => h.value === form.householdRefId)?.label}
          onPress={() => setShowHHSheet(true)}
          rightIcon={<Ionicons name="chevron-down" size={18} color={colors.textSecondary} />}
          placeholder="Select household" />
        <Input label="Category"
          value={categories.find(c => c.value === form.categoryRefId)?.label}
          onPress={() => setShowCatSheet(true)}
          rightIcon={<Ionicons name="chevron-down" size={18} color={colors.textSecondary} />}
          placeholder="Select category" />
        <Input label="Type"
          value={EXPENSE_TYPE_OPTIONS.find(o => o.value === form.type)?.label}
          onPress={() => setShowTypeSheet(true)}
          rightIcon={<Ionicons name="chevron-down" size={18} color={colors.textSecondary} />} />
        <Input label="Payment Mode"
          value={PAYMENT_MODE_OPTIONS.find(o => o.value === form.paymentMode)?.label}
          onPress={() => setShowPaymentSheet(true)}
          rightIcon={<Ionicons name="chevron-down" size={18} color={colors.textSecondary} />} />
        <Button
          title={editingExpense ? 'Update Expense' : 'Log Expense'}
          onPress={handleSave}
          loading={submitting}
          style={{ marginTop: 8 }}
        />
      </BottomSheet>

      {/* Filter Sheet */}
      <BottomSheet visible={showFilter} onClose={() => setShowFilter(false)} title="Filter Expenses">
        <Input label="Household"
          value={households.find(h => h.value === filter.householdRefId)?.label}
          onPress={() => setShowFilterHHSheet(true)}
          rightIcon={<Ionicons name="chevron-down" size={18} color={colors.textSecondary} />}
          placeholder="All households" />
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
        <Button title="Reset" onPress={() => {
          const { from, to } = getCurrentMonthDates();
          setFilter({ householdRefId: '', from, to, amountFrom: '', amountTo: '' });
        }} variant="secondary" style={{ marginTop: 10 }} />
      </BottomSheet>

      {/* Select Sheets */}
      <SelectSheet visible={showHHSheet} onClose={() => setShowHHSheet(false)}
        title="Select Household" options={households}
        value={form.householdRefId} onSelect={v => setForm(f => ({ ...f, householdRefId: v }))} />
      <SelectSheet visible={showCatSheet} onClose={() => setShowCatSheet(false)}
        title="Select Category" options={categories}
        value={form.categoryRefId} onSelect={v => setForm(f => ({ ...f, categoryRefId: v }))} />
      <SelectSheet visible={showTypeSheet} onClose={() => setShowTypeSheet(false)}
        title="Expense Type" options={EXPENSE_TYPE_OPTIONS}
        value={form.type} onSelect={v => setForm(f => ({ ...f, type: v }))} />
      <SelectSheet visible={showPaymentSheet} onClose={() => setShowPaymentSheet(false)}
        title="Payment Mode" options={PAYMENT_MODE_OPTIONS}
        value={form.paymentMode} onSelect={v => setForm(f => ({ ...f, paymentMode: v }))} />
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
  summaryValueRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  summaryValue: { fontSize: 22, fontWeight: '800', color: colors.danger, marginTop: 2 },
  pageChip: {
    fontSize: 11, color: colors.primary, fontWeight: '600',
    backgroundColor: colors.primaryLight, borderRadius: 8,
    paddingHorizontal: 8, paddingVertical: 3, marginTop: 2,
  },
  summaryRight: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  filterBtn: {
    flexDirection: 'row', alignItems: 'center', gap: 5,
    borderWidth: 1, borderColor: colors.primary, borderRadius: 10,
    paddingHorizontal: 12, paddingVertical: 7,
  },
  filterText: { fontSize: 13, color: colors.primary, fontWeight: '600' },
  addFab: {
    width: 42, height: 42, borderRadius: 14,
    backgroundColor: colors.primary,
    alignItems: 'center', justifyContent: 'center',
  },

  listContent: { padding: 16, paddingBottom: 30 },

  expCard: {
    flexDirection: 'row', alignItems: 'flex-start', gap: 12,
    backgroundColor: colors.white, borderRadius: 16, padding: 14, marginBottom: 10,
    shadowColor: '#000', shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06, shadowRadius: 6, elevation: 2,
    borderWidth: 1, borderColor: colors.gray100,
  },
  expIcon: {
    width: 42, height: 42, borderRadius: 12,
    backgroundColor: colors.primaryLight,
    alignItems: 'center', justifyContent: 'center', flexShrink: 0,
  },
  expBody: { flex: 1, gap: 6 },
  expTitleRow: {
    flexDirection: 'row', alignItems: 'flex-start',
    justifyContent: 'space-between', gap: 8,
  },
  expDesc: { flex: 1, fontSize: 14, fontWeight: '700', color: colors.text, lineHeight: 20 },
  expAmount: { fontSize: 14, fontWeight: '700', color: colors.danger, flexShrink: 0 },
  expMetaRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  expMetaText: { fontSize: 12, color: colors.textSecondary },
  expMetaDot: { fontSize: 12, color: colors.textSecondary },
  expFooterRow: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
  },
  catChip: {
    backgroundColor: colors.primaryLight, borderRadius: 8,
    paddingHorizontal: 10, paddingVertical: 4,
  },
  catChipText: { fontSize: 12, color: colors.primary, fontWeight: '600' },
  actionRow: { flexDirection: 'row', gap: 16, alignItems: 'center' },

  // Pagination footer
  footerLoader: {
    paddingVertical: 16,
    alignItems: 'center',
  },
  loadMoreBtn: {
    flexDirection: 'row', alignItems: 'center', gap: 8,
    backgroundColor: colors.white, borderRadius: 12,
    paddingHorizontal: 20, paddingVertical: 10,
    borderWidth: 1, borderColor: colors.primary,
    shadowColor: '#000', shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05, shadowRadius: 4, elevation: 1,
  },
  loadMoreText: { fontSize: 13, color: colors.primary, fontWeight: '600' },
  footerEnd: {
    paddingVertical: 20,
    alignItems: 'center',
  },
  footerEndText: {
    fontSize: 12, color: colors.textSecondary, fontWeight: '500',
  },
});
