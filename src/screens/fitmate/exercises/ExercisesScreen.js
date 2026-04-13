import React, { useState, useEffect, useCallback, memo } from 'react';
import {
  View, Text, StyleSheet, FlatList, TouchableOpacity,
  RefreshControl, ActivityIndicator, TextInput, Image,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useToast } from '../../../context/ToastContext';
import { postData, fetchData } from '../../../services/dataService';
import { API_FM_EXERCISES, API_FM_BODY_PARTS, API_FM_TRAININGS } from '../../../constants/api';
import { EmptyState } from '../../../components/common/EmptyState';
import { BottomSheet } from '../../../components/common/BottomSheet';
import { SelectSheet } from '../../../components/common/SelectSheet';
import { Button } from '../../../components/common/Button';
import { colors } from '../../../theme/fitmateColors';
import { fetchExerciseImage } from '../../../utils/exerciseImageUtils';

const PAGE_SIZE = 10;

const DIFFICULTY_COLORS = {
  BEGINNER: { bg: colors.successLight, text: colors.success },
  INTERMEDIATE: { bg: colors.warningLight, text: colors.warning },
  ADVANCED: { bg: colors.dangerLight, text: colors.danger },
};

const DEFAULT_FILTER = { bodyPartRefId: '', trainingRefId: '' };

/** Lazily loads and caches a thumbnail for one exercise card. */
const ExerciseThumbnail = memo(({ refId }) => {
  const [uri, setUri] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    fetchExerciseImage(refId, 'THUMBNAIL').then((result) => {
      if (!cancelled) {
        setUri(result);
        setLoading(false);
      }
    });
    return () => { cancelled = true; };
  }, [refId]);

  if (loading) {
    return (
      <View style={styles.cardIcon}>
        <ActivityIndicator size="small" color={colors.primary} />
      </View>
    );
  }

  if (uri) {
    return <Image source={{ uri }} style={styles.cardImage} resizeMode="cover" />;
  }

  return (
    <View style={styles.cardIcon}>
      <Ionicons name="barbell-outline" size={20} color={colors.primary} />
    </View>
  );
});

export const ExercisesScreen = ({ navigation }) => {
  const toast = useToast();

  const [allExercises, setAllExercises] = useState([]);
  const [displayedExercises, setDisplayedExercises] = useState([]);
  const [currentPage, setCurrentPage] = useState(1);
  const [loadingMore, setLoadingMore] = useState(false);

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchTimeout, setSearchTimeout] = useState(null);

  // Filter state
  const [filter, setFilter] = useState(DEFAULT_FILTER);
  const [showFilter, setShowFilter] = useState(false);
  const [showBodyPartSheet, setShowBodyPartSheet] = useState(false);
  const [showTrainingSheet, setShowTrainingSheet] = useState(false);

  // Dropdown options
  const [bodyPartOptions, setBodyPartOptions] = useState([{ label: 'All Body Parts', value: '' }]);
  const [trainingOptions, setTrainingOptions] = useState([{ label: 'All Types', value: '' }]);

  const totalCount = allExercises.length;
  const hasMore = displayedExercises.length < totalCount;
  const isFilterActive = filter.bodyPartRefId !== '' || filter.trainingRefId !== '';

  // Load dropdown reference data once
  useEffect(() => {
    const loadRefs = async () => {
      try {
        const [bpRes, trRes] = await Promise.all([
          fetchData(`${API_FM_BODY_PARTS}?page=0&size=50`).catch(() => null),
          fetchData(`${API_FM_TRAININGS}?page=0&size=50`).catch(() => null),
        ]);
        const bpList = bpRes?.data?.content ?? bpRes?.data ?? bpRes?.content ?? [];
        const trList = trRes?.data?.content ?? trRes?.data ?? trRes?.content ?? [];
        if (Array.isArray(bpList) && bpList.length > 0) {
          setBodyPartOptions([
            { label: 'All Body Parts', value: '' },
            ...bpList.map(b => ({ label: b.name, value: String(b.refId) })),
          ]);
        }
        if (Array.isArray(trList) && trList.length > 0) {
          setTrainingOptions([
            { label: 'All Types', value: '' },
            ...trList.map(t => ({ label: t.name, value: String(t.refId) })),
          ]);
        }
      } catch { /* silently ignore */ }
    };
    loadRefs();
  }, []);

  const loadExercises = useCallback(async (query = '', activeFilter = filter) => {
    try {
      const payload = {
        ...(query && { name: query }),
        ...(activeFilter.bodyPartRefId && { targetBodyPartRefId: activeFilter.bodyPartRefId }),
        ...(activeFilter.trainingRefId && { trainingRefId: activeFilter.trainingRefId }),
        page: 0,
        size: 200,
      };
      const res = await postData(`${API_FM_EXERCISES}/search`, payload);
      const list = res?.data?.content ?? res?.data ?? res?.content ?? [];
      const exerciseList = Array.isArray(list) ? list : [];
      setAllExercises(exerciseList);
      setCurrentPage(1);
      setDisplayedExercises(exerciseList.slice(0, PAGE_SIZE));
    } catch (err) {
      toast(err.message, 'error');
    }
  }, [filter]);

  const fetchAll = async () => {
    setLoading(true);
    await loadExercises(searchQuery, filter);
    setLoading(false);
  };

  const onRefresh = async () => {
    setRefreshing(true);
    await loadExercises(searchQuery, filter);
    setRefreshing(false);
  };

  useEffect(() => { fetchAll(); }, []);

  const handleSearch = (query) => {
    setSearchQuery(query);
    if (searchTimeout) clearTimeout(searchTimeout);
    const timeout = setTimeout(async () => {
      setLoading(true);
      await loadExercises(query, filter);
      setLoading(false);
    }, 400);
    setSearchTimeout(timeout);
  };

  const applyFilter = async () => {
    setShowFilter(false);
    setLoading(true);
    await loadExercises(searchQuery, filter);
    setLoading(false);
  };

  const resetFilter = () => {
    setFilter(DEFAULT_FILTER);
  };

  const loadNextPage = useCallback(() => {
    if (loadingMore || !hasMore) return;
    setLoadingMore(true);
    const nextPage = currentPage + 1;
    setCurrentPage(nextPage);
    setDisplayedExercises(allExercises.slice(0, nextPage * PAGE_SIZE));
    setLoadingMore(false);
  }, [loadingMore, hasMore, currentPage, allExercises]);

  const renderFooter = () => {
    if (!hasMore && totalCount > 0) {
      return (
        <View style={styles.footerEnd}>
          <Text style={styles.footerEndText}>Showing all {totalCount} exercises</Text>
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
            <Text style={styles.loadMoreText}>Load more · {totalCount - displayedExercises.length} remaining</Text>
          </TouchableOpacity>
        )}
      </View>
    );
  };

  const renderItem = ({ item: exercise }) => {
    const dc = DIFFICULTY_COLORS[exercise.difficultyLevel] || DIFFICULTY_COLORS.BEGINNER;
    return (
      <TouchableOpacity
        style={styles.card}
        onPress={() => navigation.navigate('ExerciseDetail', { exercise })}
        activeOpacity={0.8}
      >
        <ExerciseThumbnail refId={exercise.refId} />
        <View style={styles.cardBody}>
          <Text style={styles.cardTitle} numberOfLines={1}>{exercise.name}</Text>
          <View style={styles.chipsRow}>
            {exercise.bodyPart?.name && (
              <View style={styles.chip}>
                <Text style={styles.chipText}>{exercise.bodyPart.name}</Text>
              </View>
            )}
            {exercise.training?.name && (
              <View style={[styles.chip, { backgroundColor: colors.infoLight }]}>
                <Text style={[styles.chipText, { color: colors.info }]}>{exercise.training.name}</Text>
              </View>
            )}
            <View style={[styles.chip, { backgroundColor: dc.bg }]}>
              <Text style={[styles.chipText, { color: dc.text }]}>{exercise.difficultyLevel || 'N/A'}</Text>
            </View>
          </View>
        </View>
        <Ionicons name="chevron-forward" size={18} color={colors.gray400} />
      </TouchableOpacity>
    );
  };

  const selectedBodyPartLabel = bodyPartOptions.find(o => o.value === filter.bodyPartRefId)?.label || 'All Body Parts';
  const selectedTrainingLabel = trainingOptions.find(o => o.value === filter.trainingRefId)?.label || 'All Types';

  return (
    <View style={styles.container}>
      {/* Search + Filter row */}
      <View style={styles.topRow}>
        <View style={styles.searchBar}>
          <Ionicons name="search-outline" size={18} color={colors.gray400} style={styles.searchIcon} />
          <TextInput
            style={styles.searchInput}
            placeholder="Search exercises..."
            placeholderTextColor={colors.textMuted}
            value={searchQuery}
            onChangeText={handleSearch}
            returnKeyType="search"
          />
          {searchQuery.length > 0 && (
            <TouchableOpacity onPress={() => handleSearch('')}>
              <Ionicons name="close-circle" size={18} color={colors.gray400} />
            </TouchableOpacity>
          )}
        </View>
        <TouchableOpacity
          style={[styles.filterBtn, isFilterActive && styles.filterBtnActive]}
          onPress={() => setShowFilter(true)}
          activeOpacity={0.8}
        >
          <Ionicons name="options-outline" size={20} color={isFilterActive ? colors.white : colors.primary} />
          {isFilterActive && <View style={styles.filterDot} />}
        </TouchableOpacity>
      </View>

      {/* Active filter chips */}
      {isFilterActive && (
        <View style={styles.activeFilters}>
          {filter.bodyPartRefId !== '' && (
            <View style={styles.activeChip}>
              <Text style={styles.activeChipText}>{selectedBodyPartLabel}</Text>
              <TouchableOpacity onPress={() => setFilter(f => ({ ...f, bodyPartRefId: '' }))}>
                <Ionicons name="close" size={13} color={colors.primary} />
              </TouchableOpacity>
            </View>
          )}
          {filter.trainingRefId !== '' && (
            <View style={styles.activeChip}>
              <Text style={styles.activeChipText}>{selectedTrainingLabel}</Text>
              <TouchableOpacity onPress={() => setFilter(f => ({ ...f, trainingRefId: '' }))}>
                <Ionicons name="close" size={13} color={colors.primary} />
              </TouchableOpacity>
            </View>
          )}
        </View>
      )}

      {loading ? (
        <View style={styles.center}><ActivityIndicator color={colors.primary} size="large" /></View>
      ) : (
        <FlatList
          data={displayedExercises}
          keyExtractor={item => String(item.refId)}
          renderItem={renderItem}
          contentContainerStyle={styles.listContent}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={[colors.primary]} />}
          showsVerticalScrollIndicator={false}
          onEndReached={loadNextPage}
          onEndReachedThreshold={0.3}
          ListFooterComponent={renderFooter}
          ListEmptyComponent={
            <EmptyState
              icon="barbell-outline"
              title="No exercises found"
              message={searchQuery || isFilterActive ? 'Try adjusting your search or filters' : 'No exercises available'}
            />
          }
        />
      )}

      {/* Filter Bottom Sheet */}
      <BottomSheet visible={showFilter} onClose={() => setShowFilter(false)} title="Filter Exercises">
        <View style={{ marginBottom: 14 }}>
          <Text style={styles.filterLabel}>Body Part</Text>
          <TouchableOpacity style={styles.filterSelect} onPress={() => setShowBodyPartSheet(true)}>
            <Text style={styles.filterSelectText}>{selectedBodyPartLabel}</Text>
            <Ionicons name="chevron-down" size={18} color={colors.textSecondary} />
          </TouchableOpacity>
        </View>
        <View style={{ marginBottom: 14 }}>
          <Text style={styles.filterLabel}>Training Type</Text>
          <TouchableOpacity style={styles.filterSelect} onPress={() => setShowTrainingSheet(true)}>
            <Text style={styles.filterSelectText}>{selectedTrainingLabel}</Text>
            <Ionicons name="chevron-down" size={18} color={colors.textSecondary} />
          </TouchableOpacity>
        </View>
        <Button title="Apply Filter" onPress={applyFilter} style={{ marginTop: 8 }} />
        <Button
          title="Reset"
          onPress={resetFilter}
          variant="secondary"
          style={{ marginTop: 10 }}
        />
      </BottomSheet>

      <SelectSheet
        visible={showBodyPartSheet}
        onClose={() => setShowBodyPartSheet(false)}
        title="Select Body Part"
        options={bodyPartOptions}
        value={filter.bodyPartRefId}
        onSelect={v => setFilter(f => ({ ...f, bodyPartRefId: v }))}
      />

      <SelectSheet
        visible={showTrainingSheet}
        onClose={() => setShowTrainingSheet(false)}
        title="Select Training Type"
        options={trainingOptions}
        value={filter.trainingRefId}
        onSelect={v => setFilter(f => ({ ...f, trainingRefId: v }))}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },

  topRow: {
    flexDirection: 'row', alignItems: 'center',
    paddingHorizontal: 16, paddingTop: 16, paddingBottom: 8, gap: 10,
  },
  searchBar: {
    flex: 1, flexDirection: 'row', alignItems: 'center',
    backgroundColor: colors.white, borderRadius: 14,
    paddingHorizontal: 14, paddingVertical: 10,
    borderWidth: 1.5, borderColor: colors.gray200,
  },
  searchIcon: { marginRight: 8 },
  searchInput: { flex: 1, fontSize: 15, color: colors.text },
  filterBtn: {
    width: 44, height: 44, borderRadius: 14,
    alignItems: 'center', justifyContent: 'center',
    borderWidth: 1.5, borderColor: colors.primary,
    backgroundColor: colors.white,
  },
  filterBtnActive: {
    backgroundColor: colors.primary, borderColor: colors.primary,
  },
  filterDot: {
    position: 'absolute', top: 6, right: 6,
    width: 7, height: 7, borderRadius: 4,
    backgroundColor: colors.warning,
    borderWidth: 1, borderColor: colors.white,
  },

  activeFilters: {
    flexDirection: 'row', flexWrap: 'wrap', gap: 8,
    paddingHorizontal: 16, paddingBottom: 8,
  },
  activeChip: {
    flexDirection: 'row', alignItems: 'center', gap: 5,
    backgroundColor: colors.primaryLight, borderRadius: 20,
    paddingHorizontal: 10, paddingVertical: 5,
    borderWidth: 1, borderColor: colors.primary + '40',
  },
  activeChipText: { fontSize: 12, fontWeight: '600', color: colors.primary },

  listContent: { paddingHorizontal: 16, paddingBottom: 30 },

  card: {
    flexDirection: 'row', alignItems: 'center', gap: 12,
    backgroundColor: colors.white, borderRadius: 14, padding: 14, marginBottom: 8,
    shadowColor: '#000', shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05, shadowRadius: 4, elevation: 1,
    borderWidth: 1, borderColor: colors.gray100,
  },
  cardIcon: {
    width: 48, height: 48, borderRadius: 12,
    backgroundColor: colors.primaryLight,
    alignItems: 'center', justifyContent: 'center', flexShrink: 0,
  },
  cardImage: {
    width: 48, height: 48, borderRadius: 12, flexShrink: 0,
  },
  cardBody: { flex: 1 },
  cardTitle: { fontSize: 14, fontWeight: '700', color: colors.text, marginBottom: 6 },
  chipsRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  chip: {
    backgroundColor: colors.primaryLight, borderRadius: 8,
    paddingHorizontal: 8, paddingVertical: 3,
  },
  chipText: { fontSize: 11, fontWeight: '600', color: colors.primary },

  footerLoader: { paddingVertical: 16, alignItems: 'center' },
  loadMoreBtn: {
    flexDirection: 'row', alignItems: 'center', gap: 8,
    backgroundColor: colors.white, borderRadius: 12,
    paddingHorizontal: 20, paddingVertical: 10,
    borderWidth: 1, borderColor: colors.primary,
  },
  loadMoreText: { fontSize: 13, color: colors.primary, fontWeight: '600' },
  footerEnd: { paddingVertical: 20, alignItems: 'center' },
  footerEndText: { fontSize: 12, color: colors.textSecondary },

  filterLabel: { fontSize: 13, fontWeight: '600', color: colors.textSecondary, marginBottom: 6 },
  filterSelect: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    borderWidth: 1.5, borderColor: colors.gray200, borderRadius: 12,
    backgroundColor: colors.white, paddingHorizontal: 14, paddingVertical: 13,
  },
  filterSelectText: { fontSize: 15, color: colors.text },
});
