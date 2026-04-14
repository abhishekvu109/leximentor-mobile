import React, { useState, useEffect, useCallback } from 'react';
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity,
  RefreshControl, Alert, ActivityIndicator, FlatList,
} from 'react-native';
import { useToast } from '../../context/ToastContext';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '../../context/AuthContext';
import { fetchData, postData, putData, deleteData } from '../../services/dataService';
import {
  API_HOUSEHOLDS, API_HOUSEHOLD_MEMBERS, API_EXPENSES,
  API_BUDGETS, API_CATEGORIES, API_HOUSEHOLD_OVERVIEW,
} from '../../constants/api';
import { Button } from '../../components/common/Button';
import { Input } from '../../components/common/Input';
import { DatePickerInput } from '../../components/common/DatePickerInput';
import { Badge } from '../../components/common/Badge';
import { EmptyState } from '../../components/common/EmptyState';
import { BottomSheet } from '../../components/common/BottomSheet';
import { SelectSheet } from '../../components/common/SelectSheet';
import { colors } from '../../theme/colors';
import { formatCurrency, formatDate, today, getCurrentMonthDates } from '../../utils/formatters';

// ─── Constants ───────────────────────────────────────────────────────────────
const ROLE_OPTIONS = [
  { label: 'Admin', value: 'ADMIN' },
  { label: 'Member', value: 'MEMBER' },
  { label: 'Viewer', value: 'VIEWER' },
];
const PERIOD_OPTIONS = [
  { label: 'Monthly', value: 'MONTHLY' },
  { label: 'Yearly', value: 'YEARLY' },
];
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

const MONTH_OPTIONS = Array.from({ length: 12 }, (_, i) => ({
  label: new Date(0, i).toLocaleString('en', { month: 'long' }),
  value: i + 1,
}));

const YEAR_OPTIONS = [-2, -1, 0, 1].map(offset => {
  const y = new Date().getFullYear() + offset;
  return { label: String(y), value: y };
});

const EMPTY_EXPENSE_FORM = {
  description: '', amount: '', expenseDate: today(),
  categoryRefId: '', type: 'ONE_TIME', paymentMode: 'UPI',
};

// Compute lazily so it always reflects the real current date when the screen mounts
const currentMonth = () => new Date().getMonth() + 1;
const currentYear = () => new Date().getFullYear();

const EMPTY_BUDGET_FORM = () => ({
  amount: '', period: 'MONTHLY', categoryRefId: '',
  year: currentYear(), month: currentMonth(),
});

// ─── Financial Footprint card list ───────────────────────────────────────────
const MemberFootprintCards = ({ members, currency, formatCurrency: fmt }) => {
  const maxSpend = members.reduce((mx, m) => Math.max(mx, m.totalSpent || 0), 0);
  return members.map((m, idx) => {
    const barPct = maxSpend > 0 ? (m.totalSpent || 0) / maxSpend : 0;
    const topCats = (m.categoryBreakdown || []).slice(0, 3);
    const catMax = topCats.reduce((mx, c) => Math.max(mx, c.amount || 0), 0);
    return (
      <View key={idx} style={fpStyles.card}>
        <View style={fpStyles.header}>
          <View style={fpStyles.avatar}>
            <Text style={fpStyles.avatarText}>{(m.user || '?')[0].toUpperCase()}</Text>
          </View>
          <View style={{ flex: 1 }}>
            <Text style={fpStyles.username} numberOfLines={1}>{m.user}</Text>
            <Text style={fpStyles.txCount}>{m.transactionCount || 0} TRANSACTIONS</Text>
          </View>
          <Text style={fpStyles.share}>{(m.share || 0).toFixed(0)}% SHARE</Text>
        </View>

        <Text style={fpStyles.spentLabel}>TOTAL SPENT</Text>
        <Text style={fpStyles.spentAmount}>{fmt(m.totalSpent || 0, currency)}</Text>
        <View style={fpStyles.barTrack}>
          <View style={[fpStyles.barFill, { width: `${Math.round(barPct * 100)}%` }]} />
        </View>

        {topCats.length > 0 && (
          <>
            <Text style={fpStyles.catLabel}>CATEGORY BREAKDOWN</Text>
            {topCats.map((cat, ci) => {
              const catPct = catMax > 0 ? (cat.amount || 0) / catMax : 0;
              return (
                <View key={ci} style={fpStyles.catRow}>
                  <Text style={fpStyles.catName}>{cat.category}</Text>
                  <Text style={fpStyles.catAmount}>{fmt(cat.amount || 0, currency)}</Text>
                  <View style={fpStyles.catBarWrap}>
                    <View style={[fpStyles.catBarFill, { width: `${Math.round(catPct * 100)}%` }]} />
                  </View>
                </View>
              );
            })}
          </>
        )}
      </View>
    );
  });
};

const fpStyles = StyleSheet.create({
  card: {
    backgroundColor: colors.white, borderRadius: 16, padding: 14,
    borderWidth: 1, borderColor: colors.gray100,
    shadowColor: '#000', shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06, shadowRadius: 6, elevation: 2,
  },
  header: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 10 },
  avatar: {
    width: 36, height: 36, borderRadius: 10,
    backgroundColor: colors.primaryLight, alignItems: 'center', justifyContent: 'center',
  },
  avatarText: { fontSize: 14, fontWeight: '800', color: colors.primary },
  username: { fontSize: 13, fontWeight: '700', color: colors.text },
  txCount: { fontSize: 9, color: colors.textSecondary, fontWeight: '600', letterSpacing: 0.5, marginTop: 1 },
  share: { fontSize: 11, fontWeight: '800', color: colors.primary },
  spentLabel: { fontSize: 9, color: colors.textSecondary, fontWeight: '600', letterSpacing: 0.6, marginBottom: 3 },
  spentAmount: { fontSize: 18, fontWeight: '900', color: colors.text, marginBottom: 6 },
  barTrack: { height: 5, backgroundColor: colors.gray100, borderRadius: 3, overflow: 'hidden', marginBottom: 12 },
  barFill: { height: '100%', backgroundColor: colors.primary, borderRadius: 3 },
  catLabel: { fontSize: 9, color: colors.textSecondary, fontWeight: '600', letterSpacing: 0.6, marginBottom: 6 },
  catRow: { marginBottom: 7 },
  catName: { fontSize: 11, color: colors.textSecondary, marginBottom: 2 },
  catAmount: { fontSize: 12, fontWeight: '700', color: colors.text, marginBottom: 3 },
  catBarWrap: { height: 3, backgroundColor: colors.gray100, borderRadius: 2, overflow: 'hidden' },
  catBarFill: { height: '100%', backgroundColor: colors.primary, opacity: 0.6, borderRadius: 2 },
});

// ─── Component ───────────────────────────────────────────────────────────────
export const HouseholdDetailScreen = ({ route }) => {
  const { user } = useAuth();
  const toast = useToast();
  const { household: initialHH } = route.params;

  const [hh, setHH] = useState(initialHH);
  const [availableBalance, setAvailableBalance] = useState(0);
  const [expenses, setExpenses] = useState([]);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [activeTab, setActiveTab] = useState('expenses');

  // ── Expense state ──
  const [expenseForm, setExpenseForm] = useState(EMPTY_EXPENSE_FORM);
  const [editingExpense, setEditingExpense] = useState(null); // expense object being edited
  const [showExpenseSheet, setShowExpenseSheet] = useState(false);
  const [showExpenseFilter, setShowExpenseFilter] = useState(false);
  const { from, to } = getCurrentMonthDates();
  const [expFilter, setExpFilter] = useState({ from, to, categoryRefId: '', type: '', paymentMode: '', owner: '' });
  const [activeExpFilter, setActiveExpFilter] = useState({ from, to, categoryRefId: '', type: '', paymentMode: '', owner: '' });

  // ── Budget state ──
  const [budgetForm, setBudgetForm] = useState(EMPTY_BUDGET_FORM()); // call fn to get current date
  const [editingBudget, setEditingBudget] = useState(null); // budget object being edited
  const [showBudgetSheet, setShowBudgetSheet] = useState(false);
  const [showBudgetFilter, setShowBudgetFilter] = useState(false);
  const [budgetFilter, setBudgetFilter] = useState({
    month: currentMonth(),
    year: currentYear(),
    period: 'MONTHLY',
  });
  const [activeBudgetFilter, setActiveBudgetFilter] = useState({
    month: currentMonth(),
    year: currentYear(),
    period: 'MONTHLY',
  });

  // ── Member state ──
  const [memberForm, setMemberForm] = useState({ user: '', role: 'MEMBER' });
  const [showMemberSheet, setShowMemberSheet] = useState(false);

  // ── Member spending — derived from expenses, no extra API call needed ──

  // ── Select-sheet visibility ──
  const [selectSheet, setSelectSheet] = useState(null); // which select sheet is open
  const [submitting, setSubmitting] = useState(false);

  // ─── Data loading ─────────────────────────────────────────────────────────
  const loadExpenses = useCallback(async (filter = activeExpFilter) => {
    try {
      const res = await postData(`${API_EXPENSES}/search`, {
        householdRefId: String(initialHH.refId),
        sortBy: 'expenseDate', sortDir: 'desc',
        ...(filter.from && { expenseDateFrom: filter.from }),
        ...(filter.to && { expenseDateTo: filter.to }),
        ...(filter.categoryRefId && { categoryRefId: filter.categoryRefId }),
        ...(filter.type && { expenseType: filter.type }),
        ...(filter.owner && { owner: filter.owner }),
      });
      setExpenses(res?.data || []);
    } catch (err) { console.warn('Load expenses:', err.message); }
  }, [initialHH.refId, activeExpFilter]);

  const loadData = useCallback(async () => {
    try {
      const [hhRes, catRes, overviewRes] = await Promise.all([
        postData(`${API_HOUSEHOLDS}/search`, { refId: String(initialHH.refId) }),
        postData(`${API_CATEGORIES}/search`, {}),
        fetchData(`${API_HOUSEHOLD_OVERVIEW}?username=${user?.username}&householdRefId=${initialHH.refId}`),
      ]);
      if (hhRes?.data?.[0]) setHH(hhRes.data[0]);
      setCategories((catRes?.data || []).map(c => ({ label: c.name, value: String(c.refId) })));
      const overview = overviewRes?.data ?? overviewRes;
      if (overview?.availableBalance !== undefined) setAvailableBalance(overview.availableBalance);
    } catch (err) { console.warn('HH detail load:', err.message); }
  }, [initialHH.refId, user?.username]);

  const fetchAll = async () => {
    setLoading(true);
    await Promise.all([loadData(), loadExpenses()]);
    setLoading(false);
  };

  const onRefresh = async () => {
    setRefreshing(true);
    await Promise.all([loadData(), loadExpenses()]);
    setRefreshing(false);
  };

  useEffect(() => { fetchAll(); }, []);

  // ─── Budget filtering (client-side from hh.budgets) ───────────────────────
  const filteredBudgets = (hh.budgets || []).filter(b => {
    if (activeBudgetFilter.period === 'MONTHLY') {
      return (
        (b.period === 'MONTHLY' || b.period === 'monthly') &&
        Number(b.month) === activeBudgetFilter.month &&
        Number(b.year) === activeBudgetFilter.year
      );
    }
    return (
      (b.period === 'YEARLY' || b.period === 'yearly') &&
      Number(b.year) === activeBudgetFilter.year
    );
  });

  // ─── Expense CRUD ─────────────────────────────────────────────────────────
  const openAddExpense = () => {
    setEditingExpense(null);
    setExpenseForm(EMPTY_EXPENSE_FORM);
    setShowExpenseSheet(true);
  };

  const openEditExpense = (exp) => {
    setEditingExpense(exp);
    setExpenseForm({
      description: exp.description || '',
      amount: String(exp.amount),
      expenseDate: exp.expenseDate || today(),
      categoryRefId: String(exp.categoryRefId || ''),
      type: exp.type || 'ONE_TIME',
      paymentMode: exp.paymentMode || 'UPI',
    });
    setShowExpenseSheet(true);
  };

  const handleSaveExpense = async () => {
    if (!expenseForm.amount || isNaN(parseFloat(expenseForm.amount))) {
      toast('Enter a valid amount', 'warning'); return;
    }
    setSubmitting(true);
    const payload = [{
      ...(editingExpense ? { refId: String(editingExpense.refId), uuid: editingExpense.uuid } : {}),
      householdRefId: String(hh.refId),
      owner: editingExpense?.owner || user?.username,
      amount: parseFloat(expenseForm.amount),
      expenseDate: expenseForm.expenseDate,
      description: expenseForm.description,
      categoryRefId: expenseForm.categoryRefId || undefined,
      type: expenseForm.type,
      paymentMode: expenseForm.paymentMode,
    }];
    try {
      if (editingExpense) {
        await putData(API_EXPENSES, payload);
        toast('Expense updated!');
      } else {
        await postData(API_EXPENSES, payload);
        toast('Expense added!');
      }
      setShowExpenseSheet(false);
      await loadExpenses();
    } catch (err) {
      toast(err.message, 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteExpense = (exp) => {
    Alert.alert('Delete Expense', `Delete "${exp.description || 'this expense'}"?`, [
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

  const applyExpenseFilter = async () => {
    setActiveExpFilter({ ...expFilter });
    setShowExpenseFilter(false);
    setLoading(true);
    await loadExpenses(expFilter);
    setLoading(false);
  };

  const resetExpenseFilter = () => {
    const reset = { from, to, categoryRefId: '', type: '', paymentMode: '', owner: '' };
    setExpFilter(reset);
    setActiveExpFilter(reset);
    setShowExpenseFilter(false);
    loadExpenses(reset);
  };

  // ─── Budget CRUD ──────────────────────────────────────────────────────────
  const openAddBudget = () => {
    setEditingBudget(null);
    setBudgetForm(EMPTY_BUDGET_FORM());
    setShowBudgetSheet(true);
  };

  const openEditBudget = (b) => {
    setEditingBudget(b);
    setBudgetForm({
      amount: String(b.amount),
      period: b.period || 'MONTHLY',
      categoryRefId: String(b.categoryRefId || ''),
      year: Number(b.year) || currentYear(),
      month: Number(b.month) || currentMonth(),
    });
    setShowBudgetSheet(true);
  };

  const handleSaveBudget = async () => {
    if (!budgetForm.amount || isNaN(parseFloat(budgetForm.amount))) {
      toast('Enter a valid amount', 'warning'); return;
    }
    setSubmitting(true);
    const payload = [{
      ...(editingBudget ? { refId: String(editingBudget.refId), uuid: editingBudget.uuid } : {}),
      householdRefId: String(hh.refId),
      amount: parseFloat(budgetForm.amount),
      period: budgetForm.period,
      categoryRefId: budgetForm.categoryRefId || undefined,
      year: budgetForm.year,
      month: budgetForm.period === 'MONTHLY' ? budgetForm.month : undefined,
      budgetDate: today(),
    }];
    try {
      if (editingBudget) {
        await putData(API_BUDGETS, payload);
        toast('Budget updated!');
      } else {
        await postData(API_BUDGETS, payload);
        toast('Budget created!');
      }
      setShowBudgetSheet(false);
      await loadData();
    } catch (err) {
      toast(err.message, 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteBudget = (b) => {
    Alert.alert('Delete Budget', `Delete this ${formatCurrency(b.amount)} budget?`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete', style: 'destructive',
        onPress: async () => {
          try {
            await deleteData(API_BUDGETS, [{ refId: String(b.refId) }]);
            await loadData();
          } catch (err) { toast(err.message, 'error'); }
        },
      },
    ]);
  };

  const applyBudgetFilter = () => {
    setActiveBudgetFilter({ ...budgetFilter });
    setShowBudgetFilter(false);
  };

  // ─── Member spending — aggregated client-side from expenses ──────────────
  const memberSpending = React.useMemo(() => {
    if (!expenses.length) return [];
    const byMember = {};
    expenses.forEach(exp => {
      const owner = exp.owner || 'Unknown';
      if (!byMember[owner]) byMember[owner] = { user: owner, totalSpent: 0, transactionCount: 0, categories: {} };
      byMember[owner].totalSpent += exp.amount || 0;
      byMember[owner].transactionCount += 1;
      const catName = categories.find(c => c.value === String(exp.categoryRefId))?.label || 'Others';
      byMember[owner].categories[catName] = (byMember[owner].categories[catName] || 0) + (exp.amount || 0);
    });
    const total = Object.values(byMember).reduce((s, m) => s + m.totalSpent, 0);
    return Object.values(byMember)
      .map(m => ({
        ...m,
        share: total > 0 ? (m.totalSpent / total) * 100 : 0,
        categoryBreakdown: Object.entries(m.categories)
          .map(([category, amount]) => ({ category, amount }))
          .sort((a, b) => b.amount - a.amount),
      }))
      .sort((a, b) => b.totalSpent - a.totalSpent);
  }, [expenses, categories]);

  // ─── Member ───────────────────────────────────────────────────────────────
  const handleAddMember = async () => {
    if (!memberForm.user.trim()) { toast('Enter a username', 'warning'); return; }
    setSubmitting(true);
    try {
      await postData(API_HOUSEHOLD_MEMBERS, [{
        householdRefId: String(hh.refId),
        user: memberForm.user.trim(),
        role: memberForm.role,
      }]);
      setShowMemberSheet(false);
      setMemberForm({ user: '', role: 'MEMBER' });
      await loadData();
      toast('Member added!');
    } catch (err) { toast(err.message, 'error'); }
    finally { setSubmitting(false); }
  };

  // ─── Helpers ──────────────────────────────────────────────────────────────
  const categoryName = (refId) =>
    categories.find(c => c.value === String(refId))?.label || 'Uncategorized';

  const hasExpenseFilter = activeExpFilter.categoryRefId || activeExpFilter.type || activeExpFilter.paymentMode || activeExpFilter.owner;

  const tabs = [
    { key: 'expenses', label: 'Expenses', icon: 'receipt-outline' },
    { key: 'members', label: 'Members', icon: 'people-outline' },
    { key: 'budgets', label: 'Budgets', icon: 'pie-chart-outline' },
  ];

  // ─── Select sheet helper ──────────────────────────────────────────────────
  // Single generic SelectSheet driven by `selectSheet` state
  const selectSheetConfig = {
    expOwner: {
      title: 'Select Owner',
      options: [
        { label: 'All Members', value: '' },
        ...(hh.members || []).map(m => ({ label: m.user, value: m.user })),
      ],
      value: expFilter.owner,
      onSelect: v => setExpFilter(f => ({ ...f, owner: v })),
    },
    expCategory: {
      title: 'Select Category', options: [{ label: 'All Categories', value: '' }, ...categories],
      value: expFilter.categoryRefId,
      onSelect: v => setExpFilter(f => ({ ...f, categoryRefId: v })),
    },
    expType: {
      title: 'Expense Type', options: [{ label: 'All Types', value: '' }, ...EXPENSE_TYPE_OPTIONS],
      value: expFilter.type,
      onSelect: v => setExpFilter(f => ({ ...f, type: v })),
    },
    expPayment: {
      title: 'Payment Mode', options: [{ label: 'All Modes', value: '' }, ...PAYMENT_MODE_OPTIONS],
      value: expFilter.paymentMode,
      onSelect: v => setExpFilter(f => ({ ...f, paymentMode: v })),
    },
    formCategory: {
      title: 'Select Category', options: categories,
      value: activeTab === 'budgets' ? budgetForm.categoryRefId : expenseForm.categoryRefId,
      onSelect: v => {
        if (activeTab === 'budgets') setBudgetForm(f => ({ ...f, categoryRefId: v }));
        else setExpenseForm(f => ({ ...f, categoryRefId: v }));
      },
    },
    formType: {
      title: 'Expense Type', options: EXPENSE_TYPE_OPTIONS,
      value: expenseForm.type,
      onSelect: v => setExpenseForm(f => ({ ...f, type: v })),
    },
    formPayment: {
      title: 'Payment Mode', options: PAYMENT_MODE_OPTIONS,
      value: expenseForm.paymentMode,
      onSelect: v => setExpenseForm(f => ({ ...f, paymentMode: v })),
    },
    formPeriod: {
      title: 'Budget Period', options: PERIOD_OPTIONS,
      value: budgetForm.period,
      onSelect: v => setBudgetForm(f => ({ ...f, period: v })),
    },
    formMonth: {
      title: 'Month', options: MONTH_OPTIONS,
      value: budgetForm.month,
      onSelect: v => setBudgetForm(f => ({ ...f, month: v })),
    },
    formYear: {
      title: 'Year', options: YEAR_OPTIONS,
      value: budgetForm.year,
      onSelect: v => setBudgetForm(f => ({ ...f, year: v })),
    },
    memberRole: {
      title: 'Member Role', options: ROLE_OPTIONS,
      value: memberForm.role,
      onSelect: v => setMemberForm(f => ({ ...f, role: v })),
    },
    filterMonth: {
      title: 'Month', options: MONTH_OPTIONS,
      value: budgetFilter.month,
      onSelect: v => setBudgetFilter(f => ({ ...f, month: v })),
    },
    filterYear: {
      title: 'Year', options: YEAR_OPTIONS,
      value: budgetFilter.year,
      onSelect: v => setBudgetFilter(f => ({ ...f, year: v })),
    },
    filterPeriod: {
      title: 'Period', options: PERIOD_OPTIONS,
      value: budgetFilter.period,
      onSelect: v => setBudgetFilter(f => ({ ...f, period: v })),
    },
  };

  const activeSelectCfg = selectSheet ? selectSheetConfig[selectSheet] : null;

  // ─── Render ───────────────────────────────────────────────────────────────
  if (loading) {
    return <View style={styles.center}><ActivityIndicator color={colors.primary} size="large" /></View>;
  }

  return (
    <View style={styles.container}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={[colors.primary]} />}
      >
        {/* Hero */}
        <View style={styles.hero}>
          <View style={styles.heroIcon}>
            <Ionicons name="home" size={28} color={colors.white} />
          </View>
          <Text style={styles.heroName}>{hh.name}</Text>
          <Text style={styles.heroSub}>{hh.currency} · {hh.members?.length || 0} Members</Text>
          <View style={styles.heroBalance}>
            <Text style={styles.heroBalLabel}>Available Balance</Text>
            <Text style={styles.heroBalValue}>{formatCurrency(availableBalance, hh.currency)}</Text>
          </View>
        </View>

        {/* Tabs */}
        <View style={styles.tabBar}>
          {tabs.map(t => (
            <TouchableOpacity
              key={t.key}
              style={[styles.tab, activeTab === t.key && styles.activeTab]}
              onPress={() => setActiveTab(t.key)}
            >
              <Ionicons name={t.icon} size={16} color={activeTab === t.key ? colors.primary : colors.textSecondary} />
              <Text style={[styles.tabLabel, activeTab === t.key && styles.activeTabLabel]}>{t.label}</Text>
            </TouchableOpacity>
          ))}
        </View>

        <View style={styles.tabContent}>

          {/* ── EXPENSES TAB ── */}
          {activeTab === 'expenses' && (
            <>
              {/* Toolbar */}
              <View style={styles.toolbar}>
                <Button
                  title="Add Expense"
                  onPress={openAddExpense}
                  size="sm"
                  icon={<Ionicons name="add" size={16} color={colors.white} />}
                  style={{ flex: 1 }}
                />
                <TouchableOpacity
                  style={[styles.filterChip, hasExpenseFilter && styles.filterChipActive]}
                  onPress={() => setShowExpenseFilter(true)}
                >
                  <Ionicons name="filter-outline" size={16} color={hasExpenseFilter ? colors.white : colors.primary} />
                  <Text style={[styles.filterChipText, hasExpenseFilter && styles.filterChipTextActive]}>
                    Filter{hasExpenseFilter ? ' ●' : ''}
                  </Text>
                </TouchableOpacity>
              </View>

              {/* Active filter pills */}
              {hasExpenseFilter && (
                <View style={styles.filterPills}>
                  {activeExpFilter.categoryRefId ? (
                    <View style={styles.pill}>
                      <Text style={styles.pillText}>{categoryName(activeExpFilter.categoryRefId)}</Text>
                    </View>
                  ) : null}
                  {activeExpFilter.type ? (
                    <View style={styles.pill}>
                      <Text style={styles.pillText}>{activeExpFilter.type.replace('_', ' ')}</Text>
                    </View>
                  ) : null}
                  <TouchableOpacity onPress={resetExpenseFilter}>
                    <Text style={styles.clearFilter}>Clear</Text>
                  </TouchableOpacity>
                </View>
              )}

              {/* Summary */}
              <View style={styles.expSummary}>
                <Text style={styles.expSummaryLabel}>{expenses.length} transactions</Text>
                <Text style={styles.expSummaryAmount}>
                  {formatCurrency(expenses.reduce((s, e) => s + (e.amount || 0), 0))}
                </Text>
              </View>

              {expenses.length === 0 ? (
                <EmptyState icon="receipt-outline" title="No expenses" message="Add your first expense or adjust filters" />
              ) : (
                expenses.map((exp) => (
                  <View key={exp.refId} style={styles.expItem}>
                    <View style={styles.expIcon}>
                      <Ionicons name="card-outline" size={16} color={colors.primary} />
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
                        {categoryName(exp.categoryRefId) !== 'Uncategorized' ? (
                          <View style={styles.catChip}>
                            <Text style={styles.catChipText}>{categoryName(exp.categoryRefId)}</Text>
                          </View>
                        ) : <View />}
                        <View style={styles.actionRow}>
                          <TouchableOpacity onPress={() => openEditExpense(exp)} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
                            <Ionicons name="pencil-outline" size={15} color={colors.primary} />
                          </TouchableOpacity>
                          <TouchableOpacity onPress={() => handleDeleteExpense(exp)} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
                            <Ionicons name="trash-outline" size={15} color={colors.danger} />
                          </TouchableOpacity>
                        </View>
                      </View>
                    </View>
                  </View>
                ))
              )}
            </>
          )}

          {/* ── MEMBERS TAB ── */}
          {activeTab === 'members' && (
            <>
              {/* Financial Footprint */}
              <View style={styles.footprintHeader}>
                <Ionicons name="trending-up" size={16} color={colors.primary} />
                <View>
                  <Text style={styles.footprintTitle}>FINANCIAL FOOTPRINT</Text>
                  <Text style={styles.footprintSub}>MEMBER-WISE SPENDING ANALYSIS</Text>
                </View>
              </View>

              {memberSpending.length === 0 ? (
                <View style={styles.footprintEmpty}>
                  <Text style={styles.footprintEmptyText}>No spending data for this period</Text>
                </View>
              ) : (
                <View style={styles.footprintCards}>
                  <MemberFootprintCards
                    members={memberSpending}
                    currency={hh.currency}
                    categories={categories}
                    formatCurrency={formatCurrency}
                  />
                </View>
              )}

              {/* Divider */}
              <View style={styles.membersDivider}>
                <Ionicons name="people-outline" size={15} color={colors.textSecondary} />
                <Text style={styles.membersDividerText}>Household Members</Text>
              </View>

              <Button
                title="Invite Member"
                onPress={() => setShowMemberSheet(true)}
                icon={<Ionicons name="person-add-outline" size={18} color={colors.white} />}
                style={{ marginBottom: 14 }}
              />
              {(hh.members || []).length === 0 ? (
                <EmptyState icon="people-outline" title="No members" />
              ) : (
                (hh.members || []).map((m) => (
                  <View key={m.refId} style={styles.memberItem}>
                    <View style={styles.memberAvatar}>
                      <Text style={styles.memberInitial}>{(m.user || '?')[0].toUpperCase()}</Text>
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.memberName}>{m.user}</Text>
                      <Text style={styles.memberSub}>Joined {formatDate(m.joiningDate)}</Text>
                    </View>
                    <Badge label={m.role} variant={m.role === 'ADMIN' ? 'primary' : 'gray'} />
                  </View>
                ))
              )}
            </>
          )}

          {/* ── BUDGETS TAB ── */}
          {activeTab === 'budgets' && (
            <>
              {/* Toolbar */}
              <View style={styles.toolbar}>
                <Button
                  title="Create Budget"
                  onPress={openAddBudget}
                  size="sm"
                  icon={<Ionicons name="add" size={16} color={colors.white} />}
                  style={{ flex: 1 }}
                />
                <TouchableOpacity style={styles.filterChip} onPress={() => setShowBudgetFilter(true)}>
                  <Ionicons name="calendar-outline" size={16} color={colors.primary} />
                  <Text style={styles.filterChipText}>
                    {activeBudgetFilter.period === 'MONTHLY'
                      ? `${MONTH_OPTIONS[activeBudgetFilter.month - 1]?.label?.slice(0, 3)} ${activeBudgetFilter.year}`
                      : `Year ${activeBudgetFilter.year}`}
                  </Text>
                </TouchableOpacity>
              </View>

              {/* Budget summary */}
              <View style={styles.budgetSummary}>
                <Text style={styles.budgetSummaryLabel}>
                  {activeBudgetFilter.period === 'MONTHLY'
                    ? `${MONTH_OPTIONS[activeBudgetFilter.month - 1]?.label} ${activeBudgetFilter.year} Budgets`
                    : `${activeBudgetFilter.year} Annual Budgets`}
                </Text>
                <Text style={styles.budgetSummaryCount}>{filteredBudgets.length} budget{filteredBudgets.length !== 1 ? 's' : ''}</Text>
              </View>

              {filteredBudgets.length === 0 ? (
                <EmptyState
                  icon="pie-chart-outline"
                  title="No budgets for this period"
                  message="Create a budget or change the period filter"
                />
              ) : (
                filteredBudgets.map((b) => (
                  <View key={b.refId} style={styles.budgetItem}>
                    <View style={styles.budgetHeader}>
                      <View style={styles.budgetCatWrap}>
                        <View style={styles.budgetCatIcon}>
                          <Ionicons name="pricetag-outline" size={14} color={colors.primary} />
                        </View>
                        <Text style={styles.budgetCat}>{categoryName(b.categoryRefId)}</Text>
                      </View>
                      <View style={styles.actionRow}>
                        <TouchableOpacity onPress={() => openEditBudget(b)} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
                          <Ionicons name="pencil-outline" size={16} color={colors.primary} />
                        </TouchableOpacity>
                        <TouchableOpacity onPress={() => handleDeleteBudget(b)} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
                          <Ionicons name="trash-outline" size={16} color={colors.danger} />
                        </TouchableOpacity>
                      </View>
                    </View>
                    <Text style={styles.budgetAmount}>{formatCurrency(b.amount)}</Text>
                    <View style={styles.budgetFooter}>
                      <Badge label={b.period} variant="primary" />
                      <Text style={styles.budgetMeta}>
                        {b.period === 'MONTHLY' ? `Month ${b.month}/${b.year}` : `Year ${b.year}`}
                      </Text>
                    </View>
                  </View>
                ))
              )}
            </>
          )}
        </View>
      </ScrollView>

      {/* ── EXPENSE FORM SHEET (Add / Edit) ── */}
      <BottomSheet
        visible={showExpenseSheet}
        onClose={() => setShowExpenseSheet(false)}
        title={editingExpense ? 'Edit Expense' : 'Add Expense'}
      >
        <Input label="Description" placeholder="What did you spend on?" value={expenseForm.description}
          onChangeText={v => setExpenseForm(f => ({ ...f, description: v }))} />
        <Input label="Amount *" placeholder="0.00" value={expenseForm.amount}
          onChangeText={v => setExpenseForm(f => ({ ...f, amount: v }))} keyboardType="numeric" />
        <DatePickerInput
          label="Date"
          value={expenseForm.expenseDate}
          onChange={v => setExpenseForm(f => ({ ...f, expenseDate: v }))}
        />
        <Input label="Category"
          value={categories.find(c => c.value === expenseForm.categoryRefId)?.label}
          onPress={() => setSelectSheet('formCategory')}
          rightIcon={<Ionicons name="chevron-down" size={18} color={colors.textSecondary} />}
          placeholder="Select category" />
        <Input label="Type"
          value={EXPENSE_TYPE_OPTIONS.find(o => o.value === expenseForm.type)?.label}
          onPress={() => setSelectSheet('formType')}
          rightIcon={<Ionicons name="chevron-down" size={18} color={colors.textSecondary} />} />
        <Input label="Payment Mode"
          value={PAYMENT_MODE_OPTIONS.find(o => o.value === expenseForm.paymentMode)?.label}
          onPress={() => setSelectSheet('formPayment')}
          rightIcon={<Ionicons name="chevron-down" size={18} color={colors.textSecondary} />} />
        <Button
          title={editingExpense ? 'Update Expense' : 'Add Expense'}
          onPress={handleSaveExpense}
          loading={submitting}
          style={{ marginTop: 8 }}
        />
      </BottomSheet>

      {/* ── EXPENSE FILTER SHEET ── */}
      <BottomSheet visible={showExpenseFilter} onClose={() => setShowExpenseFilter(false)} title="Filter Expenses">
        <DatePickerInput
          label="From Date"
          value={expFilter.from}
          onChange={v => setExpFilter(f => ({ ...f, from: v }))}
        />
        <DatePickerInput
          label="To Date"
          value={expFilter.to}
          onChange={v => setExpFilter(f => ({ ...f, to: v }))}
        />
        <Input label="Category"
          value={expFilter.categoryRefId ? categoryName(expFilter.categoryRefId) : undefined}
          onPress={() => setSelectSheet('expCategory')}
          rightIcon={<Ionicons name="chevron-down" size={18} color={colors.textSecondary} />}
          placeholder="All categories" />
        <Input label="Type"
          value={expFilter.type ? EXPENSE_TYPE_OPTIONS.find(o => o.value === expFilter.type)?.label : undefined}
          onPress={() => setSelectSheet('expType')}
          rightIcon={<Ionicons name="chevron-down" size={18} color={colors.textSecondary} />}
          placeholder="All types" />
        <Input label="Payment Mode"
          value={expFilter.paymentMode ? PAYMENT_MODE_OPTIONS.find(o => o.value === expFilter.paymentMode)?.label : undefined}
          onPress={() => setSelectSheet('expPayment')}
          rightIcon={<Ionicons name="chevron-down" size={18} color={colors.textSecondary} />}
          placeholder="All modes" />
        <Input label="Owner"
          value={expFilter.owner || undefined}
          onPress={() => setSelectSheet('expOwner')}
          rightIcon={<Ionicons name="chevron-down" size={18} color={colors.textSecondary} />}
          placeholder="All members" />
        <Button title="Apply Filter" onPress={applyExpenseFilter} style={{ marginTop: 8 }} />
        <Button title="Reset" onPress={resetExpenseFilter} variant="secondary" style={{ marginTop: 10 }} />
      </BottomSheet>

      {/* ── BUDGET FORM SHEET (Add / Edit) ── */}
      <BottomSheet
        visible={showBudgetSheet}
        onClose={() => setShowBudgetSheet(false)}
        title={editingBudget ? 'Edit Budget' : 'Create Budget'}
      >
        <Input label="Amount *" placeholder="0.00" value={budgetForm.amount}
          onChangeText={v => setBudgetForm(f => ({ ...f, amount: v }))} keyboardType="numeric" />
        <Input label="Period"
          value={PERIOD_OPTIONS.find(o => o.value === budgetForm.period)?.label}
          onPress={() => setSelectSheet('formPeriod')}
          rightIcon={<Ionicons name="chevron-down" size={18} color={colors.textSecondary} />} />
        {budgetForm.period === 'MONTHLY' && (
          <Input label="Month"
            value={MONTH_OPTIONS.find(o => o.value === budgetForm.month)?.label}
            onPress={() => setSelectSheet('formMonth')}
            rightIcon={<Ionicons name="chevron-down" size={18} color={colors.textSecondary} />} />
        )}
        <Input label="Year"
          value={String(budgetForm.year)}
          onPress={() => setSelectSheet('formYear')}
          rightIcon={<Ionicons name="chevron-down" size={18} color={colors.textSecondary} />} />
        <Input label="Category (Optional)"
          value={categories.find(c => c.value === budgetForm.categoryRefId)?.label}
          onPress={() => setSelectSheet('formCategory')}
          rightIcon={<Ionicons name="chevron-down" size={18} color={colors.textSecondary} />}
          placeholder="All categories" />
        <Button
          title={editingBudget ? 'Update Budget' : 'Create Budget'}
          onPress={handleSaveBudget}
          loading={submitting}
          style={{ marginTop: 8 }}
        />
      </BottomSheet>

      {/* ── BUDGET FILTER SHEET ── */}
      <BottomSheet visible={showBudgetFilter} onClose={() => setShowBudgetFilter(false)} title="Budget Period Filter" scrollable={false}>
        <Input label="Period"
          value={PERIOD_OPTIONS.find(o => o.value === budgetFilter.period)?.label}
          onPress={() => setSelectSheet('filterPeriod')}
          rightIcon={<Ionicons name="chevron-down" size={18} color={colors.textSecondary} />} />
        {budgetFilter.period === 'MONTHLY' && (
          <Input label="Month"
            value={MONTH_OPTIONS.find(o => o.value === budgetFilter.month)?.label}
            onPress={() => setSelectSheet('filterMonth')}
            rightIcon={<Ionicons name="chevron-down" size={18} color={colors.textSecondary} />} />
        )}
        <Input label="Year"
          value={String(budgetFilter.year)}
          onPress={() => setSelectSheet('filterYear')}
          rightIcon={<Ionicons name="chevron-down" size={18} color={colors.textSecondary} />} />
        <Button title="Apply" onPress={applyBudgetFilter} style={{ marginTop: 8 }} />
      </BottomSheet>

      {/* ── MEMBER SHEET ── */}
      <BottomSheet visible={showMemberSheet} onClose={() => setShowMemberSheet(false)} title="Invite Member" scrollable={false}>
        <Input label="Username" placeholder="Enter username" value={memberForm.user}
          onChangeText={v => setMemberForm(f => ({ ...f, user: v }))} />
        <Input label="Role"
          value={ROLE_OPTIONS.find(o => o.value === memberForm.role)?.label}
          onPress={() => setSelectSheet('memberRole')}
          rightIcon={<Ionicons name="chevron-down" size={18} color={colors.textSecondary} />} />
        <Button title="Invite Member" onPress={handleAddMember} loading={submitting} style={{ marginTop: 8 }} />
      </BottomSheet>

      {/* ── GENERIC SELECT SHEET ── */}
      {activeSelectCfg && (
        <SelectSheet
          visible={!!selectSheet}
          onClose={() => setSelectSheet(null)}
          title={activeSelectCfg.title}
          options={activeSelectCfg.options}
          value={activeSelectCfg.value}
          onSelect={(v) => { activeSelectCfg.onSelect(v); setSelectSheet(null); }}
        />
      )}
    </View>
  );
};

// ─── Styles ───────────────────────────────────────────────────────────────────
const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },

  hero: {
    backgroundColor: colors.primary, alignItems: 'center',
    paddingTop: 30, paddingBottom: 30, paddingHorizontal: 20,
  },
  heroIcon: {
    width: 64, height: 64, borderRadius: 20,
    backgroundColor: 'rgba(255,255,255,0.2)',
    alignItems: 'center', justifyContent: 'center', marginBottom: 12,
  },
  heroName: { fontSize: 24, fontWeight: '800', color: colors.white, marginBottom: 4 },
  heroSub: { fontSize: 14, color: 'rgba(255,255,255,0.7)', marginBottom: 16 },
  heroBalance: {
    backgroundColor: 'rgba(255,255,255,0.15)',
    borderRadius: 16, paddingHorizontal: 24, paddingVertical: 12, alignItems: 'center',
  },
  heroBalLabel: { fontSize: 12, color: 'rgba(255,255,255,0.7)', marginBottom: 4 },
  heroBalValue: { fontSize: 28, fontWeight: '800', color: colors.white },

  tabBar: {
    flexDirection: 'row', backgroundColor: colors.white,
    borderBottomWidth: 1, borderBottomColor: colors.gray100,
  },
  tab: {
    flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
    paddingVertical: 14, gap: 6, borderBottomWidth: 2, borderBottomColor: 'transparent',
  },
  activeTab: { borderBottomColor: colors.primary },
  tabLabel: { fontSize: 13, color: colors.textSecondary, fontWeight: '600' },
  activeTabLabel: { color: colors.primary },

  tabContent: { padding: 14 },

  // Toolbar (add button + filter chip)
  toolbar: { flexDirection: 'row', gap: 10, marginBottom: 12 },
  filterChip: {
    flexDirection: 'row', alignItems: 'center', gap: 6,
    borderWidth: 1.5, borderColor: colors.primary, borderRadius: 10,
    paddingHorizontal: 12, paddingVertical: 8,
  },
  filterChipActive: { backgroundColor: colors.primary, borderColor: colors.primary },
  filterChipText: { fontSize: 13, color: colors.primary, fontWeight: '600' },
  filterChipTextActive: { color: colors.white },

  // Filter pills
  filterPills: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginBottom: 10, alignItems: 'center' },
  pill: {
    backgroundColor: colors.primaryLight, borderRadius: 20,
    paddingHorizontal: 10, paddingVertical: 4,
  },
  pillText: { fontSize: 12, color: colors.primary, fontWeight: '600' },
  clearFilter: { fontSize: 12, color: colors.danger, fontWeight: '600' },

  // Expense summary bar
  expSummary: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
    backgroundColor: colors.gray50, borderRadius: 10, paddingHorizontal: 12,
    paddingVertical: 8, marginBottom: 12, borderWidth: 1, borderColor: colors.gray100,
  },
  expSummaryLabel: { fontSize: 12, color: colors.textSecondary },
  expSummaryAmount: { fontSize: 15, fontWeight: '800', color: colors.danger },

  // Expense item
  expItem: {
    flexDirection: 'row', alignItems: 'flex-start', gap: 12,
    backgroundColor: colors.white, borderRadius: 16, padding: 14, marginBottom: 10,
    shadowColor: '#000', shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06, shadowRadius: 6, elevation: 2,
    borderWidth: 1, borderColor: colors.gray100,
  },
  expIcon: {
    width: 42, height: 42, borderRadius: 12,
    backgroundColor: colors.primaryLight, alignItems: 'center', justifyContent: 'center',
    flexShrink: 0,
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
  actionRow: { flexDirection: 'row', gap: 12, alignItems: 'center' },

  // ── Financial Footprint ──────────────────────────────────────────────────
  footprintHeader: {
    flexDirection: 'row', alignItems: 'flex-start', gap: 10,
    marginBottom: 14,
  },
  footprintTitle: { fontSize: 15, fontWeight: '900', color: colors.text, letterSpacing: 0.3 },
  footprintSub: { fontSize: 10, color: colors.textSecondary, fontWeight: '600', letterSpacing: 0.8, marginTop: 1 },
  footprintEmpty: {
    backgroundColor: colors.gray50, borderRadius: 12, padding: 16,
    alignItems: 'center', marginBottom: 14,
  },
  footprintEmptyText: { fontSize: 13, color: colors.textSecondary },

  footprintCards: { flexDirection: 'column', gap: 10, marginBottom: 14 },

  membersDivider: {
    flexDirection: 'row', alignItems: 'center', gap: 8,
    marginBottom: 12, marginTop: 4,
  },
  membersDividerText: { fontSize: 14, fontWeight: '700', color: colors.text },

  // Member
  memberItem: {
    flexDirection: 'row', alignItems: 'center', gap: 12,
    backgroundColor: colors.white, borderRadius: 16, padding: 14, marginBottom: 10,
  },
  memberAvatar: {
    width: 42, height: 42, borderRadius: 14,
    backgroundColor: colors.primaryLight, alignItems: 'center', justifyContent: 'center',
  },
  memberInitial: { fontSize: 16, fontWeight: '700', color: colors.primary },
  memberName: { fontSize: 14, fontWeight: '600', color: colors.text },
  memberSub: { fontSize: 12, color: colors.textSecondary, marginTop: 1 },

  // Budget
  budgetSummary: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
    backgroundColor: colors.primaryLight, borderRadius: 10, paddingHorizontal: 12,
    paddingVertical: 8, marginBottom: 12,
  },
  budgetSummaryLabel: { fontSize: 13, color: colors.primary, fontWeight: '600' },
  budgetSummaryCount: { fontSize: 12, color: colors.primary },

  budgetItem: {
    backgroundColor: colors.white, borderRadius: 16, padding: 16, marginBottom: 10,
    shadowColor: '#000', shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05, shadowRadius: 4, elevation: 2,
    borderWidth: 1, borderColor: colors.gray100,
  },
  budgetHeader: {
    flexDirection: 'row', alignItems: 'center',
    justifyContent: 'space-between', marginBottom: 10,
  },
  budgetCatWrap: { flexDirection: 'row', alignItems: 'center', gap: 8, flex: 1 },
  budgetCatIcon: {
    width: 28, height: 28, borderRadius: 8,
    backgroundColor: colors.primaryLight, alignItems: 'center', justifyContent: 'center',
  },
  budgetCat: { fontSize: 14, fontWeight: '600', color: colors.text, flex: 1 },
  budgetAmount: { fontSize: 26, fontWeight: '900', color: colors.primary, marginBottom: 10 },
  budgetFooter: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  budgetMeta: { fontSize: 12, color: colors.textSecondary },
});
