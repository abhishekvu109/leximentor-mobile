import React, { useState, useEffect, useCallback } from 'react';
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity,
  RefreshControl, Alert, ActivityIndicator, Dimensions,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { BarChart, PieChart } from 'react-native-chart-kit';
import { useAuth } from '../../context/AuthContext';
import { postData } from '../../services/dataService';
import { API_ANALYTICS, API_HOUSEHOLDS } from '../../constants/api';
import { Card } from '../../components/common/Card';
import { Button } from '../../components/common/Button';
import { Input } from '../../components/common/Input';
import { Badge } from '../../components/common/Badge';
import { EmptyState } from '../../components/common/EmptyState';
import { BottomSheet } from '../../components/common/BottomSheet';
import { SelectSheet } from '../../components/common/SelectSheet';
import { colors } from '../../theme/colors';
import { formatCurrency, getCurrentMonthDates } from '../../utils/formatters';

const { width } = Dimensions.get('window');
const CHART_WIDTH = width - 64;

const ANALYTICS_TYPE_OPTIONS = [
  { label: 'Core Analytics', value: 'core' },
  { label: 'Behavior Analytics', value: 'behavior' },
  { label: 'Diagnostic Analytics', value: 'diagnostic' },
  { label: 'Planning Analytics', value: 'planning' },
];

const PIE_COLORS = [
  colors.chart1, colors.chart2, colors.chart3,
  colors.chart4, colors.chart5, colors.chart6,
];

export const AnalyticsScreen = () => {
  const { user } = useAuth();
  const [households, setHouseholds] = useState([]);
  const [selectedHH, setSelectedHH] = useState('');
  const [analyticsType, setAnalyticsType] = useState('core');
  const [loading, setLoading] = useState(false);
  const [analyticsData, setAnalyticsData] = useState(null);
  const [showConfig, setShowConfig] = useState(false);
  const [showHHSheet, setShowHHSheet] = useState(false);
  const [showTypeSheet, setShowTypeSheet] = useState(false);
  const { from, to } = getCurrentMonthDates();
  const [dateRange, setDateRange] = useState({ from, to });

  useEffect(() => {
    loadHouseholds();
  }, []);

  const loadHouseholds = async () => {
    try {
      const res = await postData(`${API_HOUSEHOLDS}/search`, { user: user?.username });
      const hhs = res?.data || [];
      setHouseholds(hhs.map(h => ({ label: h.name, value: String(h.refId) })));
      if (hhs.length > 0 && !selectedHH) setSelectedHH(String(hhs[0].refId));
    } catch (err) { console.warn(err.message); }
  };

  const runAnalytics = async () => {
    if (!selectedHH) { Alert.alert('Select a household first'); return; }
    setShowConfig(false);
    setLoading(true);
    try {
      const endpoint = `${API_ANALYTICS}/${analyticsType === 'core' ? 'core' : analyticsType}`;
      const res = await postData(endpoint, {
        householdRefId: selectedHH,
        from: dateRange.from,
        to: dateRange.to,
        analyticsTypes: ['CATEGORY', 'TIME_SERIES', 'BUDGET', 'FORECAST', 'ANOMALY', 'MEMBER'],
      });
      setAnalyticsData(res?.data || null);
    } catch (err) {
      Alert.alert('Analytics Error', err.message);
    } finally {
      setLoading(false);
    }
  };

  const hhName = (refId) => households.find(h => h.value === refId)?.label || refId;

  // ---- Core analytics rendering ----
  const renderCore = (data) => {
    const summary = data?.summary;
    const categories = data?.categories || [];
    const budgets = data?.budgets || [];
    const metrics = data?.metrics || [];
    const insights = data?.insights || [];
    const anomalies = data?.anomalies || [];

    const pieData = categories.slice(0, 6).map((cat, i) => ({
      name: cat.label?.slice(0, 10) || 'Other',
      amount: cat.total || 0,
      color: PIE_COLORS[i % PIE_COLORS.length],
      legendFontColor: colors.textSecondary,
      legendFontSize: 12,
    }));

    return (
      <>
        {/* Summary */}
        {summary && (
          <Card title="Summary">
            <View style={styles.grid2}>
              <View style={styles.metricBox}>
                <Text style={styles.metricValue}>{formatCurrency(summary.total || 0)}</Text>
                <Text style={styles.metricLabel}>Total Spent</Text>
              </View>
              <View style={styles.metricBox}>
                <Text style={styles.metricValue}>{summary.transactions || 0}</Text>
                <Text style={styles.metricLabel}>Transactions</Text>
              </View>
              <View style={styles.metricBox}>
                <Text style={styles.metricValue}>{formatCurrency(summary.averagePerDay || 0)}</Text>
                <Text style={styles.metricLabel}>Avg/Day</Text>
              </View>
              <View style={styles.metricBox}>
                <Text style={styles.metricValue}>{summary.days || 0}</Text>
                <Text style={styles.metricLabel}>Days</Text>
              </View>
            </View>
          </Card>
        )}

        {/* Category Breakdown */}
        {pieData.length > 0 && (
          <Card title="Spending by Category">
            <PieChart
              data={pieData}
              width={CHART_WIDTH}
              height={180}
              chartConfig={{
                color: () => colors.primary,
              }}
              accessor="amount"
              backgroundColor="transparent"
              paddingLeft="10"
              absolute={false}
            />
            {categories.map((cat, i) => (
              <View key={i} style={styles.catRow}>
                <View style={[styles.catDot, { backgroundColor: PIE_COLORS[i % PIE_COLORS.length] }]} />
                <Text style={styles.catName}>{cat.label}</Text>
                <Text style={styles.catAmount}>{formatCurrency(cat.total)}</Text>
                <Text style={styles.catPct}>{cat.percentage?.toFixed(1)}%</Text>
              </View>
            ))}
          </Card>
        )}

        {/* Budget performance */}
        {budgets.length > 0 && (
          <Card title="Budget Performance">
            {budgets.map((b, i) => {
              const pct = b.limit > 0 ? Math.min((b.spent / b.limit) * 100, 100) : 0;
              const over = b.spent > b.limit;
              return (
                <View key={i} style={styles.budgetRow}>
                  <View style={styles.budgetInfo}>
                    <Text style={styles.budgetName}>{b.category}</Text>
                    <Text style={styles.budgetSub}>
                      {formatCurrency(b.spent)} / {formatCurrency(b.limit)}
                    </Text>
                  </View>
                  <View style={styles.progressBar}>
                    <View style={[
                      styles.progressFill,
                      { width: `${pct}%`, backgroundColor: over ? colors.danger : colors.success }
                    ]} />
                  </View>
                  <Badge label={over ? 'OVER' : `${pct.toFixed(0)}%`} variant={over ? 'danger' : 'success'} />
                </View>
              );
            })}
          </Card>
        )}

        {/* Key Metrics */}
        {metrics.length > 0 && (
          <Card title="Key Metrics">
            {metrics.map((m, i) => (
              <View key={i} style={styles.metricRow}>
                <Text style={styles.metricRowLabel}>{m.label}</Text>
                <Text style={styles.metricRowValue}>{m.value}</Text>
              </View>
            ))}
          </Card>
        )}

        {/* Insights */}
        {insights.length > 0 && (
          <Card title="Insights">
            {insights.map((ins, i) => (
              <View key={i} style={styles.insightRow}>
                <Ionicons name="bulb-outline" size={16} color={colors.warning} />
                <Text style={styles.insightText}>{ins.message || ins.text || JSON.stringify(ins)}</Text>
              </View>
            ))}
          </Card>
        )}

        {/* Anomalies */}
        {anomalies.length > 0 && (
          <Card title="Anomalies Detected">
            {anomalies.map((a, i) => (
              <View key={i} style={styles.anomalyRow}>
                <Ionicons name="warning-outline" size={16} color={colors.danger} />
                <Text style={styles.anomalyText}>{a.description || a.message || JSON.stringify(a)}</Text>
              </View>
            ))}
          </Card>
        )}
      </>
    );
  };

  const renderBehavior = (data) => {
    const b = data?.behavior;
    if (!b) return <EmptyState title="No behavior data" />;
    return (
      <>
        {b.savingsRate !== undefined && (
          <Card title="Savings Rate">
            <Text style={styles.bigNumber}>{(b.savingsRate * 100).toFixed(1)}%</Text>
          </Card>
        )}
        {b.recurringVsOneTime && (
          <Card title="Recurring vs One-Time">
            <View style={styles.grid2}>
              <View style={styles.metricBox}>
                <Text style={styles.metricValue}>{formatCurrency(b.recurringVsOneTime.recurring || 0)}</Text>
                <Text style={styles.metricLabel}>Recurring</Text>
              </View>
              <View style={styles.metricBox}>
                <Text style={styles.metricValue}>{formatCurrency(b.recurringVsOneTime.oneTime || 0)}</Text>
                <Text style={styles.metricLabel}>One-Time</Text>
              </View>
            </View>
          </Card>
        )}
        {(b.leakageCategories || []).length > 0 && (
          <Card title="Spending Leakage">
            {b.leakageCategories.map((lc, i) => (
              <View key={i} style={styles.metricRow}>
                <Text style={styles.metricRowLabel}>{lc.category}</Text>
                <Text style={[styles.metricRowValue, { color: colors.danger }]}>{formatCurrency(lc.amount)}</Text>
              </View>
            ))}
          </Card>
        )}
      </>
    );
  };

  const renderDiagnostic = (data) => {
    const d = data?.diagnostic;
    if (!d) return <EmptyState title="No diagnostic data" />;
    return (
      <>
        <Card title="Data Quality">
          <View style={styles.grid2}>
            <View style={styles.metricBox}>
              <Text style={styles.metricValue}>{(d.missingCategoryRate * 100 || 0).toFixed(1)}%</Text>
              <Text style={styles.metricLabel}>Missing Categories</Text>
            </View>
            <View style={styles.metricBox}>
              <Text style={styles.metricValue}>{d.transactionDensity || '-'}</Text>
              <Text style={styles.metricLabel}>Tx Density</Text>
            </View>
          </View>
        </Card>
        {d.peakSpendDay && (
          <Card title="Peak Spend Day">
            <Text style={styles.bigNumber}>{d.peakSpendDay}</Text>
          </Card>
        )}
        {(d.cashVsCard || []).length > 0 && (
          <Card title="Payment Methods">
            {d.cashVsCard.map((p, i) => (
              <View key={i} style={styles.metricRow}>
                <Text style={styles.metricRowLabel}>{p.mode}</Text>
                <Text style={styles.metricRowValue}>{p.percentage?.toFixed(1)}%</Text>
              </View>
            ))}
          </Card>
        )}
      </>
    );
  };

  const renderPlanning = (data) => {
    const p = data?.planning;
    if (!p) return <EmptyState title="No planning data" />;
    return (
      <>
        {p.runwayForecast && (
          <Card title="Cash Runway">
            <Text style={styles.bigNumber}>{p.runwayForecast.days || '?'} days</Text>
            <Text style={styles.planSub}>{p.runwayForecast.description || ''}</Text>
          </Card>
        )}
        {p.monthEndProjection && (
          <Card title="Month-End Projection">
            <Text style={styles.bigNumber}>{formatCurrency(p.monthEndProjection.projected || 0)}</Text>
          </Card>
        )}
        {(p.whatIfScenarios || []).length > 0 && (
          <Card title="What-If Scenarios">
            {p.whatIfScenarios.map((s, i) => (
              <View key={i} style={styles.metricRow}>
                <Text style={styles.metricRowLabel}>{s.label}</Text>
                <Text style={styles.metricRowValue}>{formatCurrency(s.result || 0)}</Text>
              </View>
            ))}
          </Card>
        )}
      </>
    );
  };

  const renderAnalytics = () => {
    if (!analyticsData) return <EmptyState icon="analytics-outline" title="No data" message="Configure and run analytics" />;
    if (analyticsType === 'core') return renderCore(analyticsData);
    if (analyticsType === 'behavior') return renderBehavior(analyticsData);
    if (analyticsType === 'diagnostic') return renderDiagnostic(analyticsData);
    if (analyticsType === 'planning') return renderPlanning(analyticsData);
    return null;
  };

  return (
    <View style={styles.container}>
      {/* Config bar */}
      <View style={styles.configBar}>
        <View style={{ flex: 1 }}>
          <Text style={styles.configTitle}>
            {ANALYTICS_TYPE_OPTIONS.find(o => o.value === analyticsType)?.label}
          </Text>
          <Text style={styles.configSub}>{hhName(selectedHH) || 'No household selected'}</Text>
        </View>
        <TouchableOpacity style={styles.configBtn} onPress={() => setShowConfig(true)}>
          <Ionicons name="settings-outline" size={18} color={colors.primary} />
          <Text style={styles.configBtnText}>Configure</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.runBtn} onPress={runAnalytics}>
          <Ionicons name="play" size={18} color={colors.white} />
        </TouchableOpacity>
      </View>

      {loading ? (
        <View style={styles.center}><ActivityIndicator color={colors.primary} size="large" /></View>
      ) : (
        <ScrollView
          contentContainerStyle={styles.content}
          showsVerticalScrollIndicator={false}
        >
          {renderAnalytics()}
          <View style={{ height: 30 }} />
        </ScrollView>
      )}

      {/* Config Sheet */}
      <BottomSheet visible={showConfig} onClose={() => setShowConfig(false)} title="Analytics Configuration">
        <Input label="Household"
          value={households.find(h => h.value === selectedHH)?.label}
          onPress={() => setShowHHSheet(true)}
          rightIcon={<Ionicons name="chevron-down" size={18} color={colors.textSecondary} />}
          placeholder="Select household" />
        <Input label="Analytics Type"
          value={ANALYTICS_TYPE_OPTIONS.find(o => o.value === analyticsType)?.label}
          onPress={() => setShowTypeSheet(true)}
          rightIcon={<Ionicons name="chevron-down" size={18} color={colors.textSecondary} />} />
        <Input label="From Date" placeholder="YYYY-MM-DD" value={dateRange.from}
          onChangeText={v => setDateRange(d => ({ ...d, from: v }))} />
        <Input label="To Date" placeholder="YYYY-MM-DD" value={dateRange.to}
          onChangeText={v => setDateRange(d => ({ ...d, to: v }))} />
        <Button title="Run Analytics" onPress={runAnalytics} style={{ marginTop: 8 }} />
      </BottomSheet>

      <SelectSheet visible={showHHSheet} onClose={() => setShowHHSheet(false)}
        title="Select Household" options={households}
        value={selectedHH} onSelect={v => setSelectedHH(v)} />
      <SelectSheet visible={showTypeSheet} onClose={() => setShowTypeSheet(false)}
        title="Analytics Type" options={ANALYTICS_TYPE_OPTIONS}
        value={analyticsType} onSelect={v => setAnalyticsType(v)} />
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  content: { padding: 16 },

  configBar: {
    flexDirection: 'row', alignItems: 'center', gap: 10,
    backgroundColor: colors.white, paddingHorizontal: 16, paddingVertical: 12,
    borderBottomWidth: 1, borderBottomColor: colors.gray100,
  },
  configTitle: { fontSize: 14, fontWeight: '700', color: colors.text },
  configSub: { fontSize: 12, color: colors.textSecondary, marginTop: 1 },
  configBtn: {
    flexDirection: 'row', alignItems: 'center', gap: 5,
    borderWidth: 1, borderColor: colors.primary, borderRadius: 10,
    paddingHorizontal: 10, paddingVertical: 7,
  },
  configBtnText: { fontSize: 13, color: colors.primary, fontWeight: '600' },
  runBtn: {
    width: 38, height: 38, borderRadius: 12,
    backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center',
  },

  grid2: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  metricBox: {
    flex: 1, minWidth: '45%', backgroundColor: colors.gray50,
    borderRadius: 12, padding: 12, alignItems: 'center',
  },
  metricValue: { fontSize: 18, fontWeight: '800', color: colors.text },
  metricLabel: { fontSize: 11, color: colors.textSecondary, marginTop: 4, textAlign: 'center' },

  catRow: {
    flexDirection: 'row', alignItems: 'center', gap: 8,
    paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: colors.gray100,
  },
  catDot: { width: 10, height: 10, borderRadius: 5 },
  catName: { flex: 1, fontSize: 13, color: colors.text },
  catAmount: { fontSize: 13, fontWeight: '600', color: colors.text },
  catPct: { fontSize: 12, color: colors.textSecondary, width: 40, textAlign: 'right' },

  budgetRow: { marginBottom: 14 },
  budgetInfo: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 6 },
  budgetName: { fontSize: 13, fontWeight: '600', color: colors.text },
  budgetSub: { fontSize: 12, color: colors.textSecondary },
  progressBar: {
    height: 8, backgroundColor: colors.gray200, borderRadius: 4, marginBottom: 6, overflow: 'hidden',
  },
  progressFill: { height: '100%', borderRadius: 4 },

  metricRow: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
    paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: colors.gray100,
  },
  metricRowLabel: { fontSize: 13, color: colors.textSecondary },
  metricRowValue: { fontSize: 14, fontWeight: '700', color: colors.text },

  insightRow: {
    flexDirection: 'row', gap: 8, alignItems: 'flex-start',
    paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: colors.gray100,
  },
  insightText: { flex: 1, fontSize: 13, color: colors.text, lineHeight: 20 },

  anomalyRow: {
    flexDirection: 'row', gap: 8, alignItems: 'flex-start',
    paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: colors.gray100,
  },
  anomalyText: { flex: 1, fontSize: 13, color: colors.danger, lineHeight: 20 },

  bigNumber: { fontSize: 32, fontWeight: '900', color: colors.primary, textAlign: 'center', paddingVertical: 8 },
  planSub: { fontSize: 13, color: colors.textSecondary, textAlign: 'center' },
});
