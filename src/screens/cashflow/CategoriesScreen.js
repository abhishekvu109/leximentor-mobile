import React, { useState, useEffect, useCallback } from 'react';
import {
  View, Text, StyleSheet, FlatList, TouchableOpacity,
  RefreshControl, Alert, ActivityIndicator,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { postData, putData, deleteData } from '../../services/dataService';
import { API_CATEGORIES } from '../../constants/api';
import { Button } from '../../components/common/Button';
import { Input } from '../../components/common/Input';
import { Badge } from '../../components/common/Badge';
import { EmptyState } from '../../components/common/EmptyState';
import { BottomSheet } from '../../components/common/BottomSheet';
import { colors } from '../../theme/colors';

const CATEGORY_ICONS = [
  'fast-food-outline', 'car-outline', 'home-outline', 'medkit-outline',
  'school-outline', 'shirt-outline', 'film-outline', 'barbell-outline',
  'gift-outline', 'briefcase-outline', 'phone-portrait-outline', 'wifi-outline',
];

export const CategoriesScreen = () => {
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [showAdd, setShowAdd] = useState(false);
  const [editingCat, setEditingCat] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [form, setForm] = useState({ name: '' });
  const [errors, setErrors] = useState({});
  const [search, setSearch] = useState('');

  const loadCategories = useCallback(async () => {
    try {
      const res = await postData(`${API_CATEGORIES}/search`, { sortBy: 'name', sortDir: 'asc' });
      setCategories(res?.data || []);
    } catch (err) { console.warn(err.message); }
  }, []);

  const fetchAll = async () => {
    setLoading(true);
    await loadCategories();
    setLoading(false);
  };

  const onRefresh = async () => {
    setRefreshing(true);
    await loadCategories();
    setRefreshing(false);
  };

  useEffect(() => { fetchAll(); }, []);

  const validate = () => {
    const e = {};
    if (!form.name.trim()) e.name = 'Category name is required';
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const handleSubmit = async () => {
    if (!validate()) return;
    setSubmitting(true);
    try {
      if (editingCat) {
        await putData(API_CATEGORIES, [{ refId: String(editingCat.refId), name: form.name.trim() }]);
        Alert.alert('Success', 'Category updated!');
      } else {
        await postData(API_CATEGORIES, [{ name: form.name.trim() }]);
        Alert.alert('Success', 'Category created!');
      }
      setShowAdd(false);
      setEditingCat(null);
      setForm({ name: '' });
      await loadCategories();
    } catch (err) {
      Alert.alert('Error', err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleEdit = (cat) => {
    setEditingCat(cat);
    setForm({ name: cat.name });
    setShowAdd(true);
  };

  const handleDelete = (cat) => {
    Alert.alert('Delete Category', `Delete "${cat.name}"?`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete', style: 'destructive',
        onPress: async () => {
          try {
            await deleteData(API_CATEGORIES, [{ refId: String(cat.refId) }]);
            await loadCategories();
          } catch (err) { Alert.alert('Error', err.message); }
        },
      },
    ]);
  };

  const filtered = categories.filter(c =>
    !search || c.name?.toLowerCase().includes(search.toLowerCase())
  );

  const getIcon = (name) => {
    const icons = {
      food: 'fast-food-outline', travel: 'car-outline', transport: 'car-outline',
      home: 'home-outline', medical: 'medkit-outline', health: 'medkit-outline',
      education: 'school-outline', cloth: 'shirt-outline', entertainment: 'film-outline',
      fitness: 'barbell-outline', gift: 'gift-outline', work: 'briefcase-outline',
    };
    const key = Object.keys(icons).find(k => name?.toLowerCase().includes(k));
    return key ? icons[key] : 'pricetag-outline';
  };

  const renderItem = ({ item: cat }) => (
    <View style={styles.catCard}>
      <View style={styles.catIcon}>
        <Ionicons name={getIcon(cat.name)} size={20} color={colors.primary} />
      </View>
      <Text style={styles.catName}>{cat.name}</Text>
      <View style={{ flex: 1 }} />
      <Badge
        label={cat.status === '1' || cat.status === 1 ? 'Active' : 'Inactive'}
        variant={cat.status === '1' || cat.status === 1 ? 'success' : 'gray'}
        style={{ marginRight: 8 }}
      />
      <TouchableOpacity onPress={() => handleEdit(cat)} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
        <Ionicons name="pencil-outline" size={18} color={colors.textSecondary} />
      </TouchableOpacity>
      <TouchableOpacity onPress={() => handleDelete(cat)} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }} style={{ marginLeft: 8 }}>
        <Ionicons name="trash-outline" size={18} color={colors.danger} />
      </TouchableOpacity>
    </View>
  );

  return (
    <View style={styles.container}>
      <View style={styles.topBar}>
        <View style={styles.searchBar}>
          <Ionicons name="search-outline" size={18} color={colors.textSecondary} />
          <Input
            value={search}
            onChangeText={setSearch}
            placeholder="Search categories..."
            inputStyle={styles.searchInput}
            style={styles.searchInputWrap}
          />
        </View>
        <TouchableOpacity style={styles.addBtn} onPress={() => { setEditingCat(null); setForm({ name: '' }); setShowAdd(true); }}>
          <Ionicons name="add" size={24} color={colors.white} />
        </TouchableOpacity>
      </View>

      <View style={styles.countBar}>
        <Text style={styles.countText}>{filtered.length} categories</Text>
      </View>

      {loading ? (
        <View style={styles.center}><ActivityIndicator color={colors.primary} size="large" /></View>
      ) : (
        <FlatList
          data={filtered}
          keyExtractor={item => String(item.refId)}
          renderItem={renderItem}
          contentContainerStyle={styles.listContent}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={[colors.primary]} />}
          showsVerticalScrollIndicator={false}
          ListEmptyComponent={
            <EmptyState
              icon="pricetag-outline"
              title="No categories"
              message="Create categories to organize your expenses"
            />
          }
        />
      )}

      <BottomSheet
        visible={showAdd}
        onClose={() => { setShowAdd(false); setEditingCat(null); }}
        title={editingCat ? 'Edit Category' : 'New Category'}
        scrollable={false}
      >
        <Input
          label="Category Name *"
          placeholder="e.g. Groceries, Transport, Entertainment"
          value={form.name}
          onChangeText={v => setForm(f => ({ ...f, name: v }))}
          error={errors.name}
        />
        <Button
          title={editingCat ? 'Update Category' : 'Create Category'}
          onPress={handleSubmit}
          loading={submitting}
          style={{ marginTop: 8 }}
        />
        <Button
          title="Cancel"
          onPress={() => { setShowAdd(false); setEditingCat(null); }}
          variant="secondary"
          style={{ marginTop: 10 }}
        />
      </BottomSheet>
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },

  topBar: {
    flexDirection: 'row', alignItems: 'center', gap: 10,
    backgroundColor: colors.white, paddingHorizontal: 16, paddingVertical: 12,
    borderBottomWidth: 1, borderBottomColor: colors.gray100,
  },
  searchBar: {
    flex: 1, flexDirection: 'row', alignItems: 'center',
    backgroundColor: colors.gray50, borderRadius: 12,
    paddingHorizontal: 12, borderWidth: 1, borderColor: colors.gray200,
  },
  searchInputWrap: { flex: 1, marginBottom: 0 },
  searchInput: { paddingVertical: 8 },
  addBtn: {
    width: 44, height: 44, borderRadius: 14,
    backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center',
  },

  countBar: {
    backgroundColor: colors.gray50, paddingHorizontal: 16, paddingVertical: 8,
    borderBottomWidth: 1, borderBottomColor: colors.gray100,
  },
  countText: { fontSize: 12, color: colors.textSecondary, fontWeight: '500' },

  listContent: { padding: 16, paddingBottom: 30 },

  catCard: {
    flexDirection: 'row', alignItems: 'center', gap: 12,
    backgroundColor: colors.white, borderRadius: 14, padding: 14, marginBottom: 10,
    shadowColor: '#000', shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05, shadowRadius: 4, elevation: 2,
    borderWidth: 1, borderColor: colors.gray100,
  },
  catIcon: {
    width: 40, height: 40, borderRadius: 12,
    backgroundColor: colors.primaryLight, alignItems: 'center', justifyContent: 'center',
  },
  catName: { fontSize: 15, fontWeight: '600', color: colors.text, flex: 1 },
});
