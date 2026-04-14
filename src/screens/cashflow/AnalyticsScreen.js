import React, { useState, useEffect, useCallback } from 'react';
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity,
  RefreshControl, Alert, ActivityIndicator,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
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

// Safely convert any value to a renderable string — prevents "Objects are not valid as React child" crashes
const safeStr = (v) => {
  if (v === null || v === undefined) return '';
  if (typeof v === 'string') return v;
  if (typeof v === 'number' || typeof v === 'boolean') return String(v);
  if (typeof v === 'object') {
    // Try common label-like fields first
    const label = v.label || v.name || v.title || v.message || v.description || v.text || v.value;
    if (typeof label === 'string') return label;
    if (typeof label === 'number') return String(label);
    return JSON.stringify(v);
  }
  return String(v);
};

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
      // API may nest as res.data.data or res.data — mirror the web UI pattern
      const payload = res?.data?.data ?? res?.data ?? res;
      console.log('[Analytics] raw payload keys:', payload ? Object.keys(payload) : null);
      setAnalyticsData(payload || null);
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

    // categories: can be {name: amount}, {name: {total, percentage, ...}}, or an array
    const categoriesRaw = data?.categories;
    let categories = [];
    if (Array.isArray(categoriesRaw)) {
      categories = categoriesRaw.map(c => ({
        label: safeStr(c.label || c.name || c.category || ''),
        total: Number(c.total || c.amount || c.value || 0),
        percentage: Number(c.percentage || 0),
      }));
    } else if (categoriesRaw && typeof categoriesRaw === 'object') {
      const entries = Object.entries(categoriesRaw);
      // values can be numbers OR objects with {total, percentage, ...}
      const extractAmount = (v) => {
        if (typeof v === 'number') return v;
        if (v && typeof v === 'object') return Number(v.total || v.amount || v.value || 0);
        return Number(v) || 0;
      };
      const extractPct = (v) => {
        if (v && typeof v === 'object') return Number(v.percentage || 0);
        return 0;
      };
      const totalAmt = entries.reduce((s, [, v]) => s + extractAmount(v), 0);
      categories = entries
        .map(([label, v]) => ({
          label,
          total: extractAmount(v),
          percentage: extractPct(v) || (totalAmt > 0 ? (extractAmount(v) / totalAmt) * 100 : 0),
        }))
        .sort((a, b) => b.total - a.total);
    }

    // members can be an array [{key, percentage}] or an object — normalise to array
    const membersRaw = data?.members;
    let memberStats = [];
    if (Array.isArray(membersRaw)) {
      memberStats = membersRaw;
    } else if (membersRaw && typeof membersRaw === 'object') {
      memberStats = Object.entries(membersRaw).map(([key, val]) => ({
        key,
        percentage: typeof val === 'number' ? val : val?.percentage ?? 0,
      }));
    }

    const toArr = (v) => Array.isArray(v) ? v : (v && typeof v === 'object' ? Object.values(v) : []);
    const budgets = toArr(data?.budgets);
    const insights = toArr(data?.insights);
    // anomalies: array of {date, total, zscore, ...} objects
    const anomalies = toArr(data?.anomalies);

    // metrics: object like {CATEGORY_TOTAL: {Others:7816,...}, MEMBER_TOTAL: {...}, DAILY_TOTALS: {...}}
    // Convert to [{label, entries: [{key, amount}]}] for proper rendering
    const metricsRaw = data?.metrics;
    const metrics = (() => {
      if (!metricsRaw || typeof metricsRaw !== 'object' || Array.isArray(metricsRaw)) return [];
      return Object.entries(metricsRaw).map(([label, val]) => {
        if (val && typeof val === 'object' && !Array.isArray(val)) {
          const entries = Object.entries(val)
            .map(([k, v]) => ({ key: k, amount: Number(v) || 0 }))
            .sort((a, b) => b.amount - a.amount)
            .slice(0, 5);
          return { label, entries, isMap: true };
        }
        return { label, value: safeStr(val), isMap: false };
      });
    })();

    const validCategories = categories.filter(c => (c.total || 0) > 0);
    const maxCatTotal = validCategories.reduce((m, c) => Math.max(m, c.total || 0), 0);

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
                <Text style={styles.metricValue}>{Number(summary.transactions) || 0}</Text>
                <Text style={styles.metricLabel}>Transactions</Text>
              </View>
              <View style={styles.metricBox}>
                <Text style={styles.metricValue}>{formatCurrency(Number(summary.averagePerDay) || 0)}</Text>
                <Text style={styles.metricLabel}>Avg/Day</Text>
              </View>
              <View style={styles.metricBox}>
                <Text style={styles.metricValue}>{Number(summary.days) || 0}</Text>
                <Text style={styles.metricLabel}>Days</Text>
              </View>
            </View>
          </Card>
        )}

        {/* Category Breakdown — custom bars (no external chart lib) */}
        {validCategories.length > 0 && (
          <Card title="Spending by Category">
            {validCategories.map((cat, i) => {
              const barPct = maxCatTotal > 0 ? ((cat.total || 0) / maxCatTotal) : 0;
              return (
                <View key={i} style={styles.catRow}>
                  <View style={[styles.catDot, { backgroundColor: PIE_COLORS[i % PIE_COLORS.length] }]} />
                  <View style={{ flex: 1 }}>
                    <View style={styles.catTopRow}>
                      <Text style={styles.catName}>{cat.label}</Text>
                      <View style={styles.catRight}>
                        <Text style={styles.catAmount}>{formatCurrency(cat.total)}</Text>
                        <Text style={styles.catPct}>{cat.percentage?.toFixed(1)}%</Text>
                      </View>
                    </View>
                    <View style={styles.catBarTrack}>
                      <View style={[styles.catBarFill, {
                        width: `${Math.round(barPct * 100)}%`,
                        backgroundColor: PIE_COLORS[i % PIE_COLORS.length],
                      }]} />
                    </View>
                  </View>
                </View>
              );
            })}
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
                    <Text style={styles.budgetName}>{safeStr(b.category || b.name || b.label || '')}</Text>
                    <Text style={styles.budgetSub}>
                      {formatCurrency(Number(b.spent) || 0)} / {formatCurrency(Number(b.limit) || 0)}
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
              <View key={i} style={styles.metricGroup}>
                <Text style={styles.metricGroupLabel}>
                  {m.label.replace(/_/g, ' ')}
                </Text>
                {m.isMap ? (
                  m.entries.map((e, j) => (
                    <View key={j} style={styles.metricRow}>
                      <Text style={styles.metricRowLabel}>{e.key}</Text>
                      <Text style={styles.metricRowValue}>{formatCurrency(e.amount)}</Text>
                    </View>
                  ))
                ) : (
                  <Text style={styles.metricRowValue}>{m.value}</Text>
                )}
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
                <Text style={styles.insightText}>{safeStr(ins.message || ins.text || ins.description || ins)}</Text>
              </View>
            ))}
          </Card>
        )}

        {/* Anomalies */}
        {anomalies.length > 0 && (
          <Card title="Anomalies Detected">
            {anomalies.map((a, i) => {
              let msg;
              if (typeof a === 'string') {
                msg = a;
              } else if (a && typeof a === 'object') {
                if (a.description || a.message || a.text) {
                  msg = safeStr(a.description || a.message || a.text);
                } else if (a.date && a.total !== undefined) {
                  msg = `${a.date}  ·  ${formatCurrency(Number(a.total) || 0)}  ·  z-score: ${Number(a.zscore || 0).toFixed(2)}`;
                } else {
                  msg = Object.entries(a).map(([k, v]) => `${k}: ${safeStr(v)}`).join('  ·  ');
                }
              } else {
                msg = safeStr(a);
              }
              return (
                <View key={i} style={styles.anomalyRow}>
                  <Ionicons name="warning-outline" size={16} color={colors.danger} />
                  <Text style={styles.anomalyText}>{msg}</Text>
                </View>
              );
            })}
          </Card>
        )}

        {/* Member share */}
        {memberStats.length > 0 && (
          <Card title="Member Spending Share">
            {memberStats.map((m, i) => {
              const pct = Number(m.percentage ?? m.share ?? 0);
              return (
                <View key={i} style={styles.metricRow}>
                  <View style={styles.memberShareLeft}>
                    <View style={styles.memberShareDot}>
                      <Text style={styles.memberShareInit}>{(m.key || m.username || '?')[0].toUpperCase()}</Text>
                    </View>
                    <Text style={styles.metricRowLabel}>{m.key || m.username}</Text>
                  </View>
                  <View style={styles.memberShareRight}>
                    <View style={styles.memberShareBar}>
                      <View style={[styles.memberShareFill, { width: `${Math.min(pct, 100)}%` }]} />
                    </View>
                    <Text style={styles.memberSharePct}>{pct.toFixed(0)}%</Text>
                  </View>
                </View>
              );
            })}
          </Card>
        )}
      </>
    );
  };

  const renderBehavior = (data) => {
    // API may return { behavior: {...} } or the behavior object directly
    const b = (data?.behavior && typeof data.behavior === 'object') ? data.behavior : data;
    if (!b || Object.keys(b).length === 0) return <EmptyState icon="trending-up-outline" title="No behavior data" message="Run analytics to see behavior insights" />;

    const leakage = Array.isArray(b.leakageCategories) ? b.leakageCategories : [];
    const recurring = b.recurringVsOneTime;
    const savingsRate = b.savingsRate;

    return (
      <>
        {savingsRate !== undefined && savingsRate !== null && (
          <Card title="Savings Rate">
            <Text style={styles.bigNumber}>{(Number(savingsRate) * 100).toFixed(1)}%</Text>
          </Card>
        )}

        {recurring && typeof recurring === 'object' && (
          <Card title="Recurring vs One-Time">
            <View style={styles.grid2}>
              <View style={styles.metricBox}>
                <Text style={styles.metricValue}>{formatCurrency(Number(recurring.recurring) || 0)}</Text>
                <Text style={styles.metricLabel}>Recurring</Text>
              </View>
              <View style={styles.metricBox}>
                <Text style={styles.metricValue}>{formatCurrency(Number(recurring.oneTime) || 0)}</Text>
                <Text style={styles.metricLabel}>One-Time</Text>
              </View>
            </View>
          </Card>
        )}

        {leakage.length > 0 && (
          <Card title="Spending Leakage">
            {leakage.map((lc, i) => (
              <View key={i} style={styles.leakageRow}>
                <View style={styles.leakageInfo}>
                  <Text style={styles.metricRowLabel}>{safeStr(lc.category || lc.name || lc.label || '')}</Text>
                  {(lc.avgPerTransaction || lc.avg) && (
                    <Text style={styles.leakageSub}>Avg: {formatCurrency(Number(lc.avgPerTransaction || lc.avg) || 0)}</Text>
                  )}
                </View>
                <Text style={[styles.metricRowValue, { color: colors.danger }]}>
                  {formatCurrency(Number(lc.amount || lc.total || 0))}
                </Text>
              </View>
            ))}
          </Card>
        )}

        {/* Fallback: render all top-level keys we don't explicitly handle */}
        {leakage.length === 0 && !recurring && savingsRate === undefined && (
          <EmptyState icon="trending-up-outline" title="No behavior data available" />
        )}
      </>
    );
  };

  const renderDiagnostic = (data) => {
    // API may return { diagnostic: {...} } or the diagnostic object directly
    const d = (data?.diagnostic && typeof data.diagnostic === 'object') ? data.diagnostic : data;
    if (!d || Object.keys(d).length === 0) return <EmptyState icon="pulse-outline" title="No diagnostic data" message="Run analytics to see diagnostics" />;

    const cashVsCard = Array.isArray(d.cashVsCard) ? d.cashVsCard
      : (d.cashVsCard && typeof d.cashVsCard === 'object') ? Object.entries(d.cashVsCard).map(([mode, percentage]) => ({ mode, percentage }))
      : [];

    // peakSpendDay can be a string or an object {date, total}
    const peakDay = typeof d.peakSpendDay === 'string' ? d.peakSpendDay
      : (d.peakSpendDay?.date || null);
    const peakAmount = typeof d.peakSpendDay === 'object' ? Number(d.peakSpendDay?.total) || 0 : Number(d.peakSpendAmount) || 0;

    const missingRate = Number(d.missingCategoryRate) || 0;
    const txDensity = safeStr(d.transactionDensity || d.density || '-');

    return (
      <>
        <Card title="Data Quality">
          <View style={styles.grid2}>
            <View style={styles.metricBox}>
              <Text style={styles.metricValue}>{(missingRate * 100).toFixed(1)}%</Text>
              <Text style={styles.metricLabel}>Missing Categories</Text>
            </View>
            <View style={styles.metricBox}>
              <Text style={styles.metricValue}>{txDensity}</Text>
              <Text style={styles.metricLabel}>Tx Density</Text>
            </View>
          </View>
        </Card>

        {peakDay && (
          <Card title="Peak Spending Day">
            <Text style={styles.bigNumber}>{peakDay}</Text>
            {peakAmount > 0 && (
              <Text style={[styles.planSub, { color: colors.danger, fontWeight: '700' }]}>
                {formatCurrency(peakAmount)}
              </Text>
            )}
          </Card>
        )}

        {cashVsCard.length > 0 && (
          <Card title="Payment Methods">
            {cashVsCard.map((p, i) => {
              const pct = Number(p.percentage) || 0;
              return (
                <View key={i} style={styles.metricRow}>
                  <Text style={styles.metricRowLabel}>{safeStr(p.mode || p.method || p.type || '')}</Text>
                  <View style={styles.memberShareRight}>
                    <View style={styles.memberShareBar}>
                      <View style={[styles.memberShareFill, { width: `${Math.min(pct, 100)}%` }]} />
                    </View>
                    <Text style={styles.memberSharePct}>{pct.toFixed(0)}%</Text>
                  </View>
                </View>
              );
            })}
          </Card>
        )}
      </>
    );
  };

  const renderPlanning = (data) => {
    // API may return { planning: {...} } or the planning object directly
    const p = (data?.planning && typeof data.planning === 'object') ? data.planning : data;
    if (!p || Object.keys(p).length === 0) return <EmptyState icon="calendar-outline" title="No planning data" message="Run analytics to see projections" />;

    const runway = p.runwayForecast;
    const projection = p.monthEndProjection;
    const whatIf = Array.isArray(p.whatIfScenarios) ? p.whatIfScenarios : [];
    const goalTracking = Array.isArray(p.goalTracking) ? p.goalTracking : [];

    return (
      <>
        {projection && typeof projection === 'object' && (
          <Card title="Month-End Projection">
            <Text style={styles.bigNumber}>{formatCurrency(Number(projection.projected || projection.total || projection.amount) || 0)}</Text>
            {projection.range !== undefined && (
              <Text style={styles.planSub}>Range: ±{formatCurrency(Number(projection.range) || 0)}</Text>
            )}
            {(projection.method || projection.daysOfData) && (
              <Text style={styles.planSub}>
                Based on {projection.daysOfData || '?'} days · {safeStr(projection.method || '')}
              </Text>
            )}
          </Card>
        )}

        {runway && typeof runway === 'object' && (
          <Card title="Cash Runway">
            <Text style={styles.bigNumber}>{runway.days || '?'} days</Text>
            {runway.description ? <Text style={styles.planSub}>{safeStr(runway.description)}</Text> : null}
          </Card>
        )}

        {whatIf.length > 0 && (
          <Card title="What-If Scenarios">
            {whatIf.map((s, i) => {
              const saving = Number(s.result || s.saving || s.savings || s.amount || 0);
              return (
                <View key={i} style={styles.whatIfRow}>
                  <Text style={styles.whatIfLabel}>{safeStr(s.label || s.scenario || s.name || '')}</Text>
                  <Text style={styles.whatIfSave}>{formatCurrency(saving)} Save</Text>
                </View>
              );
            })}
          </Card>
        )}

        {goalTracking.length > 0 && (
          <Card title="Goal Tracking">
            {goalTracking.map((g, i) => {
              const pct = Number(g.percentage || g.progress || 0);
              return (
                <View key={i} style={styles.metricRow}>
                  <Text style={styles.metricRowLabel}>{safeStr(g.goal || g.label || g.name || '')}</Text>
                  <Text style={styles.metricRowValue}>{pct.toFixed(0)}%</Text>
                </View>
              );
            })}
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
    flexDirection: 'row', alignItems: 'flex-start', gap: 10,
    paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: colors.gray100,
  },
  catDot: { width: 10, height: 10, borderRadius: 5, marginTop: 4 },
  catTopRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 5 },
  catName: { fontSize: 13, color: colors.text, flex: 1 },
  catRight: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  catAmount: { fontSize: 13, fontWeight: '600', color: colors.text },
  catPct: { fontSize: 12, color: colors.textSecondary, minWidth: 36, textAlign: 'right' },
  catBarTrack: { height: 5, backgroundColor: colors.gray100, borderRadius: 3, overflow: 'hidden' },
  catBarFill: { height: '100%', borderRadius: 3 },

  budgetRow: { marginBottom: 14 },
  budgetInfo: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 6 },
  budgetName: { fontSize: 13, fontWeight: '600', color: colors.text },
  budgetSub: { fontSize: 12, color: colors.textSecondary },
  progressBar: {
    height: 8, backgroundColor: colors.gray200, borderRadius: 4, marginBottom: 6, overflow: 'hidden',
  },
  progressFill: { height: '100%', borderRadius: 4 },

  metricGroup: {
    marginBottom: 12, borderBottomWidth: 1, borderBottomColor: colors.gray100, paddingBottom: 8,
  },
  metricGroupLabel: {
    fontSize: 11, fontWeight: '800', color: colors.primary,
    textTransform: 'uppercase', letterSpacing: 0.6, marginBottom: 6,
  },
  metricRow: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
    paddingVertical: 5,
  },
  metricRowLabel: { fontSize: 13, color: colors.textSecondary },
  metricRowValue: { fontSize: 13, fontWeight: '700', color: colors.text },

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

  memberShareLeft: { flexDirection: 'row', alignItems: 'center', gap: 8, flex: 1 },
  memberShareDot: {
    width: 28, height: 28, borderRadius: 8, backgroundColor: colors.primaryLight,
    alignItems: 'center', justifyContent: 'center',
  },
  memberShareInit: { fontSize: 12, fontWeight: '800', color: colors.primary },
  memberShareRight: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  memberShareBar: { width: 80, height: 6, backgroundColor: colors.gray100, borderRadius: 3, overflow: 'hidden' },
  memberShareFill: { height: '100%', backgroundColor: colors.primary, borderRadius: 3 },
  memberSharePct: { fontSize: 13, fontWeight: '700', color: colors.primary, width: 36, textAlign: 'right' },

  leakageRow: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: colors.gray100,
  },
  leakageInfo: { flex: 1, marginRight: 8 },
  leakageSub: { fontSize: 11, color: colors.textSecondary, marginTop: 2 },

  whatIfRow: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: colors.gray100,
  },
  whatIfLabel: { flex: 1, fontSize: 13, color: colors.text, marginRight: 8 },
  whatIfSave: { fontSize: 13, fontWeight: '700', color: colors.success },
});
