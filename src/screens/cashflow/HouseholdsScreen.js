import React, { useState, useEffect, useCallback } from 'react';
import {
  View, Text, StyleSheet, FlatList, TouchableOpacity,
  RefreshControl, ActivityIndicator, Alert,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { fetchData, postData } from '../../services/dataService';
import { API_HOUSEHOLDS, API_HOUSEHOLD_OVERVIEW } from '../../constants/api';
import { Card } from '../../components/common/Card';
import { Button } from '../../components/common/Button';
import { Input } from '../../components/common/Input';
import { Badge } from '../../components/common/Badge';
import { EmptyState } from '../../components/common/EmptyState';
import { BottomSheet } from '../../components/common/BottomSheet';
import { SelectSheet } from '../../components/common/SelectSheet';
import { colors } from '../../theme/colors';
import { formatCurrency, formatDate } from '../../utils/formatters';

const CURRENCY_OPTIONS = [
  { label: '₹ INR - Indian Rupee', value: 'INR' },
  { label: '$ USD - US Dollar', value: 'USD' },
  { label: '£ GBP - British Pound', value: 'GBP' },
  { label: '€ EUR - Euro', value: 'EUR' },
];

const HouseholdCard = ({ household, onPress }) => {
  const memberCount = household.members?.length || 0;
  const budgetCount = household.budgets?.length || 0;

  return (
    <TouchableOpacity style={styles.hhCard} onPress={onPress} activeOpacity={0.7}>
      <View style={styles.hhCardHeader}>
        <View style={styles.hhAvatar}>
          <Ionicons name="home" size={22} color={colors.white} />
        </View>
        <View style={{ flex: 1, marginLeft: 12 }}>
          <Text style={styles.hhName}>{household.name}</Text>
          <Text style={styles.hhCurrency}>{household.currency} Account</Text>
        </View>
        <Badge
          label={household.status === '1' || household.status === 1 ? 'Active' : 'Inactive'}
          variant={household.status === '1' || household.status === 1 ? 'success' : 'gray'}
        />
      </View>

      <View style={styles.hhBalance}>
        <Text style={styles.balanceLabel}>Available Balance</Text>
        <Text style={styles.balanceValue}>
          {formatCurrency(household.availableBalance, household.currency)}
        </Text>
      </View>

      <View style={styles.hhStats}>
        <View style={styles.statItem}>
          <Ionicons name="people-outline" size={14} color={colors.textSecondary} />
          <Text style={styles.statText}>{memberCount} Members</Text>
        </View>
        <View style={styles.statDivider} />
        <View style={styles.statItem}>
          <Ionicons name="pie-chart-outline" size={14} color={colors.textSecondary} />
          <Text style={styles.statText}>{budgetCount} Budgets</Text>
        </View>
        <View style={styles.statDivider} />
        <View style={styles.statItem}>
          <Ionicons name="calendar-outline" size={14} color={colors.textSecondary} />
          <Text style={styles.statText}>{formatDate(household.createdAt)}</Text>
        </View>
      </View>
    </TouchableOpacity>
  );
};

export const HouseholdsScreen = ({ navigation }) => {
  const { user } = useAuth();
  const toast = useToast();
  const [households, setHouseholds] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [showCreate, setShowCreate] = useState(false);
  const [showCurrencySheet, setShowCurrencySheet] = useState(false);
  const [creating, setCreating] = useState(false);
  const [form, setForm] = useState({ name: '', currency: 'INR' });
  const [errors, setErrors] = useState({});
  const [search, setSearch] = useState('');

  const loadHouseholds = useCallback(async () => {
    try {
      const res = await postData(`${API_HOUSEHOLDS}/search`, { user: user?.username });
      const list = res?.data || [];

      // Fetch available balance for each household in parallel
      const withBalances = await Promise.all(
        list.map(async (hh) => {
          try {
            const ov = await fetchData(`${API_HOUSEHOLD_OVERVIEW}?username=${user?.username}&householdRefId=${hh.refId}`);
            const overview = ov?.data ?? ov;
            return { ...hh, availableBalance: overview?.availableBalance ?? 0 };
          } catch {
            return { ...hh, availableBalance: 0 };
          }
        })
      );
      setHouseholds(withBalances);
    } catch (err) {
      console.warn('Load households error:', err.message);
    }
  }, [user]);

  const fetchAll = async () => {
    setLoading(true);
    await loadHouseholds();
    setLoading(false);
  };

  const onRefresh = async () => {
    setRefreshing(true);
    await loadHouseholds();
    setRefreshing(false);
  };

  useEffect(() => { fetchAll(); }, []);

  const validate = () => {
    const e = {};
    if (!form.name.trim()) e.name = 'Household name is required';
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const handleCreate = async () => {
    if (!validate()) return;
    setCreating(true);
    try {
      await postData(API_HOUSEHOLDS, [{
        name: form.name.trim(),
        currency: form.currency,
        members: [{ user: user?.username, role: 'ADMIN' }],
      }]);
      setShowCreate(false);
      setForm({ name: '', currency: 'INR' });
      await loadHouseholds();
      toast('Household created successfully!');
    } catch (err) {
      toast(err.message || 'Failed to create household', 'error');
    } finally {
      setCreating(false);
    }
  };

  const filtered = households.filter(h =>
    !search || h.name?.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <View style={styles.container}>
      {/* Search bar */}
      <View style={styles.searchWrap}>
        <View style={styles.searchBar}>
          <Ionicons name="search-outline" size={18} color={colors.textSecondary} />
          <Input
            value={search}
            onChangeText={setSearch}
            placeholder="Search households..."
            inputStyle={styles.searchInput}
            style={styles.searchInputWrap}
          />
        </View>
        <TouchableOpacity style={styles.addBtn} onPress={() => setShowCreate(true)}>
          <Ionicons name="add" size={24} color={colors.white} />
        </TouchableOpacity>
      </View>

      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator color={colors.primary} size="large" />
        </View>
      ) : (
        <FlatList
          data={filtered}
          keyExtractor={(item) => String(item.refId)}
          renderItem={({ item }) => (
            <HouseholdCard
              household={item}
              onPress={() => navigation.navigate('HouseholdDetail', { household: item })}
            />
          )}
          contentContainerStyle={styles.listContent}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={[colors.primary]} />}
          showsVerticalScrollIndicator={false}
          ListEmptyComponent={
            <EmptyState
              icon="home-outline"
              title="No households yet"
              message="Tap + to create your first household"
            />
          }
        />
      )}

      {/* Create household sheet */}
      <BottomSheet visible={showCreate} onClose={() => setShowCreate(false)} title="Create Household">
        <Input
          label="Household Name"
          placeholder="e.g. My Family, Bachelor Pad"
          value={form.name}
          onChangeText={(v) => setForm(f => ({ ...f, name: v }))}
          error={errors.name}
        />
        <Input
          label="Currency"
          value={CURRENCY_OPTIONS.find(o => o.value === form.currency)?.label}
          onPress={() => setShowCurrencySheet(true)}
          rightIcon={<Ionicons name="chevron-down" size={18} color={colors.textSecondary} />}
        />
        <Button
          title="Create Household"
          onPress={handleCreate}
          loading={creating}
          style={{ marginTop: 8 }}
        />
        <Button
          title="Cancel"
          onPress={() => setShowCreate(false)}
          variant="secondary"
          style={{ marginTop: 10 }}
        />
      </BottomSheet>

      <SelectSheet
        visible={showCurrencySheet}
        onClose={() => setShowCurrencySheet(false)}
        title="Select Currency"
        options={CURRENCY_OPTIONS}
        value={form.currency}
        onSelect={(v) => setForm(f => ({ ...f, currency: v }))}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },

  searchWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
    gap: 10,
    backgroundColor: colors.white,
    borderBottomWidth: 1,
    borderBottomColor: colors.gray100,
  },
  searchBar: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.gray50,
    borderRadius: 12,
    paddingHorizontal: 12,
    borderWidth: 1,
    borderColor: colors.gray200,
  },
  searchInputWrap: { flex: 1, marginBottom: 0 },
  searchInput: { paddingVertical: 8 },
  addBtn: {
    width: 44, height: 44, borderRadius: 14,
    backgroundColor: colors.primary,
    alignItems: 'center', justifyContent: 'center',
  },

  listContent: { padding: 16, paddingBottom: 30 },

  hhCard: {
    backgroundColor: colors.white,
    borderRadius: 20,
    padding: 18,
    marginBottom: 14,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.07,
    shadowRadius: 8,
    elevation: 3,
    borderWidth: 1,
    borderColor: colors.gray100,
  },
  hhCardHeader: { flexDirection: 'row', alignItems: 'center', marginBottom: 16 },
  hhAvatar: {
    width: 46, height: 46, borderRadius: 14,
    backgroundColor: colors.primary,
    alignItems: 'center', justifyContent: 'center',
  },
  hhName: { fontSize: 16, fontWeight: '700', color: colors.text },
  hhCurrency: { fontSize: 12, color: colors.textSecondary, marginTop: 2 },

  hhBalance: {
    backgroundColor: colors.primaryLight,
    borderRadius: 14,
    padding: 14,
    marginBottom: 14,
    alignItems: 'center',
  },
  balanceLabel: { fontSize: 12, color: colors.primary, marginBottom: 4 },
  balanceValue: { fontSize: 24, fontWeight: '800', color: colors.primary },

  hhStats: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
  },
  statItem: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  statText: { fontSize: 12, color: colors.textSecondary, fontWeight: '500' },
  statDivider: { width: 1, height: 18, backgroundColor: colors.gray200 },
});
