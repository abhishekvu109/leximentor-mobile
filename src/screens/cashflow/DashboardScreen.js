import React, { useState, useEffect, useCallback } from 'react';
import {
  View, Text, StyleSheet, ScrollView, RefreshControl,
  TouchableOpacity, ActivityIndicator,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { LineChart } from 'react-native-chart-kit';
import { Dimensions } from 'react-native';
import { useAuth } from '../../context/AuthContext';
import { postData, fetchData } from '../../services/dataService';
import {
  API_EARNINGS, API_DASHBOARD,
} from '../../constants/api';
import { Card } from '../../components/common/Card';
import { EmptyState } from '../../components/common/EmptyState';
import { colors } from '../../theme/colors';
import { formatCurrency, formatDate, truncate } from '../../utils/formatters';

const { width } = Dimensions.get('window');

const KPICard = ({ label, value, icon, color, bg }) => (
  <View style={[styles.kpiCard, { backgroundColor: bg }]}>
    <View style={[styles.kpiIcon, { backgroundColor: color + '22' }]}>
      <Ionicons name={icon} size={22} color={color} />
    </View>
    <Text style={[styles.kpiValue, { color }]}>{value}</Text>
    <Text style={styles.kpiLabel}>{label}</Text>
  </View>
);

export const DashboardScreen = ({ navigation }) => {
  const { user } = useAuth();
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [households, setHouseholds] = useState([]);
  const [recentExpenses, setRecentExpenses] = useState([]);
  const [totalBalance, setTotalBalance] = useState(0);
  const [monthlySpend, setMonthlySpend] = useState(0);
  const [totalEarnings, setTotalEarnings] = useState(0);
  const [spendTrend, setSpendTrend] = useState([]);

  const load = useCallback(async () => {
    try {
      // Use dedicated dashboard endpoint — returns server-calculated totalBalance
      const dashRes = await fetchData(`${API_DASHBOARD}?username=${user?.username}`);
      const dash = dashRes?.data ?? dashRes;

      setTotalBalance(dash?.totalBalance ?? 0);
      setMonthlySpend(dash?.currentMonthlySpending ?? 0);

      const hhs = dash?.households ?? [];
      setHouseholds(hhs);

      const recent = dash?.recentTransactions ?? [];
      setRecentExpenses(recent.slice(0, 5));

      // Build 7-day spend trend from spendingTrends map (date → amount) or recent transactions
      const dayMap = {};
      const today = new Date();
      for (let i = 6; i >= 0; i--) {
        const d = new Date(today);
        d.setDate(d.getDate() - i);
        dayMap[d.toISOString().split('T')[0]] = 0;
      }

      const trends = dash?.spendingTrends;
      if (trends && typeof trends === 'object' && !Array.isArray(trends)) {
        // Map of { "YYYY-MM-DD": amount }
        Object.entries(trends).forEach(([date, amt]) => {
          if (dayMap.hasOwnProperty(date)) dayMap[date] = amt || 0;
        });
      } else if (Array.isArray(trends) && trends.length > 0) {
        trends.forEach((t) => {
          const key = t.date ?? t.expenseDate;
          if (key && dayMap.hasOwnProperty(key)) dayMap[key] += t.amount || 0;
        });
      } else {
        // Fallback: build from recentTransactions
        recent.forEach((e) => {
          const key = e.expenseDate ?? e.date;
          if (key && dayMap.hasOwnProperty(key)) dayMap[key] += e.amount || 0;
        });
      }
      setSpendTrend(Object.values(dayMap));

      // Fetch total earnings (not included in dashboard DTO)
      const earnRes = await postData(`${API_EARNINGS}/search`, {});
      const earnings = earnRes?.data || [];
      setTotalEarnings(earnings.reduce((s, e) => s + (e.amount || 0), 0));
    } catch (err) {
      console.warn('Dashboard load error:', err.message);
    }
  }, [user]);

  const fetchAll = async () => {
    setLoading(true);
    await load();
    setLoading(false);
  };

  const onRefresh = async () => {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  };

  useEffect(() => { fetchAll(); }, []);

  const chartLabels = (() => {
    const labels = [];
    const today = new Date();
    for (let i = 6; i >= 0; i--) {
      const d = new Date(today);
      d.setDate(d.getDate() - i);
      labels.push(d.toLocaleDateString('en', { weekday: 'short' }).slice(0, 1));
    }
    return labels;
  })();

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator color={colors.primary} size="large" />
      </View>
    );
  }

  return (
    <ScrollView
      style={styles.scroll}
      contentContainerStyle={styles.content}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={[colors.primary]} />}
      showsVerticalScrollIndicator={false}
    >
      {/* Header */}
      <View style={styles.topHeader}>
        <View>
          <Text style={styles.greeting}>Hello, {user?.username} 👋</Text>
          <Text style={styles.subGreeting}>Here's your financial overview</Text>
        </View>
        <TouchableOpacity
          style={styles.notifBtn}
          onPress={() => navigation.navigate('Categories')}
        >
          <Ionicons name="grid-outline" size={22} color={colors.white} />
        </TouchableOpacity>
      </View>

      {/* Balance hero */}
      <View style={styles.balanceHero}>
        <Text style={styles.balanceLabel}>Total Available Balance</Text>
        <Text style={styles.balanceValue}>{formatCurrency(totalBalance)}</Text>
        <View style={styles.balanceRow}>
          <View style={styles.balanceStat}>
            <Ionicons name="arrow-up-circle" size={16} color={colors.success} />
            <Text style={styles.balanceStatText}>{formatCurrency(totalEarnings)}</Text>
            <Text style={styles.balanceStatLabel}>Total Earned</Text>
          </View>
          <View style={styles.balanceDivider} />
          <View style={styles.balanceStat}>
            <Ionicons name="arrow-down-circle" size={16} color={colors.danger} />
            <Text style={styles.balanceStatText}>{formatCurrency(monthlySpend)}</Text>
            <Text style={styles.balanceStatLabel}>This Month</Text>
          </View>
        </View>
      </View>

      {/* KPI row */}
      <View style={styles.kpiRow}>
        <KPICard
          label="Households"
          value={households.length}
          icon="home"
          color={colors.primary}
          bg={colors.primaryLight}
        />
        <KPICard
          label="Transactions"
          value={recentExpenses.length}
          icon="receipt"
          color={colors.success}
          bg={colors.successLight}
        />
        <KPICard
          label="Budgets"
          value={households.reduce((s, h) => s + (h.budgets?.length || 0), 0)}
          icon="pie-chart"
          color={colors.warning}
          bg={colors.warningLight}
        />
      </View>

      {/* Spending trend chart */}
      {spendTrend.some(v => v > 0) && (
        <Card title="7-Day Spending Trend" style={styles.chartCard}>
          <LineChart
            data={{
              labels: chartLabels,
              datasets: [{ data: spendTrend.length > 0 ? spendTrend : [0] }],
            }}
            width={width - 72}
            height={160}
            chartConfig={{
              backgroundColor: colors.white,
              backgroundGradientFrom: colors.white,
              backgroundGradientTo: colors.white,
              decimalPlaces: 0,
              color: () => colors.primary,
              labelColor: () => colors.textSecondary,
              style: { borderRadius: 12 },
              propsForDots: { r: '4', strokeWidth: '2', stroke: colors.primary },
            }}
            bezier
            style={{ marginLeft: -16, borderRadius: 12 }}
            withInnerLines={false}
          />
        </Card>
      )}

      {/* Households */}
      <Card title="My Households" rightElement={
        <TouchableOpacity onPress={() => navigation.navigate('Households')}>
          <Text style={styles.seeAll}>See all</Text>
        </TouchableOpacity>
      }>
        {households.length === 0 ? (
          <EmptyState icon="home-outline" title="No households" message="Create a household to get started" />
        ) : (
          households.slice(0, 3).map((hh) => (
            <TouchableOpacity
              key={hh.refId}
              style={styles.hhItem}
              onPress={() => navigation.navigate('HouseholdDetail', { household: hh })}
              activeOpacity={0.7}
            >
              <View style={styles.hhIcon}>
                <Ionicons name="home" size={18} color={colors.primary} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.hhName}>{hh.name}</Text>
                <Text style={styles.hhSub}>
                  {hh.members?.length || 0} members · {hh.currency}
                </Text>
              </View>
              <Text style={styles.hhBalance}>{formatCurrency(hh.availableBalance, hh.currency)}</Text>
            </TouchableOpacity>
          ))
        )}
      </Card>

      {/* Recent transactions */}
      <Card title="Recent Expenses" rightElement={
        <TouchableOpacity onPress={() => navigation.navigate('ExpenseLogs')}>
          <Text style={styles.seeAll}>See all</Text>
        </TouchableOpacity>
      }>
        {recentExpenses.length === 0 ? (
          <EmptyState icon="receipt-outline" title="No expenses" message="Start tracking your spending" />
        ) : (
          recentExpenses.map((exp) => (
            <View key={exp.refId} style={styles.txItem}>
              <View style={styles.txIcon}>
                <Ionicons name="card-outline" size={16} color={colors.primary} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.txDesc}>{truncate(exp.description || 'Expense', 25)}</Text>
                <Text style={styles.txDate}>{formatDate(exp.expenseDate)}</Text>
              </View>
              <Text style={styles.txAmount}>-{formatCurrency(exp.amount)}</Text>
            </View>
          ))
        )}
      </Card>
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  scroll: { flex: 1, backgroundColor: colors.background },
  content: { paddingBottom: 30 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },

  topHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: colors.primary,
    paddingTop: 60,
    paddingBottom: 100,
    paddingHorizontal: 20,
  },
  greeting: { fontSize: 22, fontWeight: '800', color: colors.white },
  subGreeting: { fontSize: 13, color: 'rgba(255,255,255,0.75)', marginTop: 2 },
  notifBtn: {
    width: 40, height: 40, borderRadius: 20,
    backgroundColor: 'rgba(255,255,255,0.2)',
    alignItems: 'center', justifyContent: 'center',
  },

  balanceHero: {
    backgroundColor: colors.white,
    marginHorizontal: 16,
    marginTop: -70,
    borderRadius: 24,
    padding: 24,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.1,
    shadowRadius: 16,
    elevation: 8,
    marginBottom: 16,
    alignItems: 'center',
  },
  balanceLabel: { fontSize: 13, color: colors.textSecondary, marginBottom: 6 },
  balanceValue: { fontSize: 34, fontWeight: '900', color: colors.text },
  balanceRow: { flexDirection: 'row', alignItems: 'center', marginTop: 16, gap: 20 },
  balanceStat: { alignItems: 'center', gap: 2 },
  balanceStatText: { fontSize: 14, fontWeight: '700', color: colors.text },
  balanceStatLabel: { fontSize: 11, color: colors.textSecondary },
  balanceDivider: { width: 1, height: 30, backgroundColor: colors.gray200 },

  kpiRow: {
    flexDirection: 'row',
    gap: 10,
    paddingHorizontal: 16,
    marginBottom: 16,
  },
  kpiCard: {
    flex: 1,
    borderRadius: 18,
    padding: 14,
    alignItems: 'center',
    gap: 6,
  },
  kpiIcon: {
    width: 40, height: 40, borderRadius: 12,
    alignItems: 'center', justifyContent: 'center',
  },
  kpiValue: { fontSize: 20, fontWeight: '800' },
  kpiLabel: { fontSize: 11, color: colors.textSecondary, fontWeight: '600' },

  chartCard: { marginHorizontal: 16 },

  seeAll: { fontSize: 13, color: colors.primary, fontWeight: '600' },

  hhItem: {
    flexDirection: 'row', alignItems: 'center', gap: 12,
    paddingVertical: 10,
    borderBottomWidth: 1, borderBottomColor: colors.gray100,
  },
  hhIcon: {
    width: 40, height: 40, borderRadius: 12,
    backgroundColor: colors.primaryLight,
    alignItems: 'center', justifyContent: 'center',
  },
  hhName: { fontSize: 14, fontWeight: '700', color: colors.text },
  hhSub: { fontSize: 12, color: colors.textSecondary, marginTop: 1 },
  hhBalance: { fontSize: 14, fontWeight: '700', color: colors.primary },

  txItem: {
    flexDirection: 'row', alignItems: 'center', gap: 12,
    paddingVertical: 10,
    borderBottomWidth: 1, borderBottomColor: colors.gray100,
  },
  txIcon: {
    width: 36, height: 36, borderRadius: 10,
    backgroundColor: colors.dangerLight,
    alignItems: 'center', justifyContent: 'center',
  },
  txDesc: { fontSize: 14, fontWeight: '600', color: colors.text },
  txDate: { fontSize: 12, color: colors.textSecondary, marginTop: 1 },
  txAmount: { fontSize: 14, fontWeight: '700', color: colors.danger },
});
