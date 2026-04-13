import React, { useState, useEffect } from 'react';
import {
  View, Text, StyleSheet, ScrollView, Image,
  Modal, TouchableOpacity, ActivityIndicator, Pressable,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { colors } from '../../../theme/fitmateColors';
import { fetchExerciseImage } from '../../../utils/exerciseImageUtils';

const DIFFICULTY_COLORS = {
  BEGINNER: { bg: colors.successLight, text: colors.success },
  INTERMEDIATE: { bg: colors.warningLight, text: colors.warning },
  ADVANCED: { bg: colors.dangerLight, text: colors.danger },
};

const RISK_COLORS = {
  LOW: { bg: colors.successLight, text: colors.success },
  MEDIUM: { bg: colors.warningLight, text: colors.warning },
  HIGH: { bg: colors.dangerLight, text: colors.danger },
};

const Chip = ({ label, bg, textColor }) => (
  <View style={[styles.chip, { backgroundColor: bg || colors.primaryLight }]}>
    <Text style={[styles.chipText, { color: textColor || colors.primary }]}>{label}</Text>
  </View>
);

export const ExerciseDetailScreen = ({ route }) => {
  const { exercise } = route.params;
  const insets = useSafeAreaInsets();

  const [thumbnailUri, setThumbnailUri] = useState(null);
  const [thumbnailLoading, setThumbnailLoading] = useState(true);

  const [gifUri, setGifUri] = useState(null);
  const [gifLoading, setGifLoading] = useState(false);
  const [showGifModal, setShowGifModal] = useState(false);

  const dc = DIFFICULTY_COLORS[exercise.difficultyLevel] || DIFFICULTY_COLORS.BEGINNER;
  const rc = RISK_COLORS[exercise.riskLevel] || RISK_COLORS.LOW;

  // Load thumbnail on mount
  useEffect(() => {
    let cancelled = false;
    fetchExerciseImage(exercise.refId, 'THUMBNAIL').then((uri) => {
      if (!cancelled) {
        setThumbnailUri(uri);
        setThumbnailLoading(false);
      }
    });
    return () => { cancelled = true; };
  }, [exercise.refId]);

  const openGifModal = async () => {
    setShowGifModal(true);
    if (!gifUri) {
      setGifLoading(true);
      const uri = await fetchExerciseImage(exercise.refId, 'GIF');
      setGifUri(uri);
      setGifLoading(false);
    }
  };

  const InfoRow = ({ icon, label, value }) => (
    <View style={styles.infoRow}>
      <View style={styles.infoIcon}>
        <Ionicons name={icon} size={16} color={colors.primary} />
      </View>
      <View style={styles.infoContent}>
        <Text style={styles.infoLabel}>{label}</Text>
        <Text style={styles.infoValue}>{value || '-'}</Text>
      </View>
    </View>
  );

  // targetMuscles is an array of muscle name strings from the API
  const targetMuscles = Array.isArray(exercise.targetMuscles) ? exercise.targetMuscles : [];
  // equipments is an array of equipment name strings from the API
  const equipments = Array.isArray(exercise.equipments) ? exercise.equipments : [];

  return (
    <>
      <ScrollView
        style={styles.container}
        contentContainerStyle={{ paddingBottom: insets.bottom + 30 }}
        showsVerticalScrollIndicator={false}
      >
        {/* Header */}
        <View style={styles.header}>
          {thumbnailLoading ? (
            <View style={styles.headerImagePlaceholder}>
              <ActivityIndicator color={colors.white} size="large" />
            </View>
          ) : thumbnailUri ? (
            <Image source={{ uri: thumbnailUri }} style={styles.headerImage} resizeMode="cover" />
          ) : (
            <View style={styles.headerIconWrap}>
              <Ionicons name="barbell" size={32} color={colors.white} />
            </View>
          )}
          <Text style={styles.title}>{exercise.name}</Text>
          {exercise.description ? (
            <Text style={styles.description}>{exercise.description}</Text>
          ) : null}

          {/* View Animation Button */}
          <TouchableOpacity style={styles.gifBtn} onPress={openGifModal} activeOpacity={0.8}>
            <Ionicons name="play-circle-outline" size={18} color={colors.white} />
            <Text style={styles.gifBtnText}>View Animation</Text>
          </TouchableOpacity>
        </View>

        {/* Badges */}
        <View style={styles.badgesRow}>
          <View style={[styles.badge, { backgroundColor: dc.bg }]}>
            <Text style={[styles.badgeText, { color: dc.text }]}>
              {exercise.difficultyLevel || 'Unknown'} Difficulty
            </Text>
          </View>
          <View style={[styles.badge, { backgroundColor: rc.bg }]}>
            <Text style={[styles.badgeText, { color: rc.text }]}>
              {exercise.riskLevel || 'Unknown'} Risk
            </Text>
          </View>
        </View>

        {/* Details Card */}
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Details</Text>
          <InfoRow icon="body-outline" label="Body Part" value={exercise.bodyPart?.name} />
          <InfoRow icon="barbell-outline" label="Training Type" value={exercise.training?.name} />
          <InfoRow icon="speedometer-outline" label="Unit of Measurement" value={exercise.unitOfMeasurement} />
        </View>

        {/* Target Muscles */}
        {targetMuscles.length > 0 && (
          <View style={styles.card}>
            <Text style={styles.cardTitle}>Target Muscles</Text>
            <View style={styles.chipsRow}>
              {targetMuscles.map((muscle, i) => (
                <Chip key={i} label={typeof muscle === 'string' ? muscle : muscle.name} />
              ))}
            </View>
          </View>
        )}

        {/* Equipment */}
        {equipments.length > 0 && (
          <View style={styles.card}>
            <Text style={styles.cardTitle}>Equipment</Text>
            <View style={styles.chipsRow}>
              {equipments.map((eq, i) => (
                <Chip
                  key={i}
                  label={typeof eq === 'string' ? eq : eq.name}
                  bg={colors.infoLight}
                  textColor={colors.info}
                />
              ))}
            </View>
          </View>
        )}
      </ScrollView>

      {/* GIF Modal */}
      <Modal
        visible={showGifModal}
        transparent
        animationType="fade"
        onRequestClose={() => setShowGifModal(false)}
      >
        <Pressable style={styles.modalOverlay} onPress={() => setShowGifModal(false)}>
          <Pressable style={styles.modalContent} onPress={() => {}}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>{exercise.name}</Text>
              <TouchableOpacity onPress={() => setShowGifModal(false)} hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}>
                <Ionicons name="close-circle" size={26} color={colors.textSecondary} />
              </TouchableOpacity>
            </View>
            <View style={styles.gifContainer}>
              {gifLoading ? (
                <View style={styles.gifPlaceholder}>
                  <ActivityIndicator color={colors.primary} size="large" />
                  <Text style={styles.gifLoadingText}>Loading animation...</Text>
                </View>
              ) : gifUri ? (
                <Image source={{ uri: gifUri }} style={styles.gifImage} resizeMode="contain" />
              ) : (
                <View style={styles.gifPlaceholder}>
                  <Ionicons name="image-outline" size={48} color={colors.gray300} />
                  <Text style={styles.gifMissingText}>No animation available</Text>
                </View>
              )}
            </View>
          </Pressable>
        </Pressable>
      </Modal>
    </>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },

  header: {
    backgroundColor: colors.primary,
    padding: 24,
    alignItems: 'center',
  },
  headerImagePlaceholder: {
    width: 100, height: 100, borderRadius: 20,
    backgroundColor: 'rgba(255,255,255,0.15)',
    alignItems: 'center', justifyContent: 'center', marginBottom: 14,
  },
  headerImage: {
    width: 100, height: 100, borderRadius: 20, marginBottom: 14,
  },
  headerIconWrap: {
    width: 100, height: 100, borderRadius: 20,
    backgroundColor: 'rgba(255,255,255,0.2)',
    alignItems: 'center', justifyContent: 'center', marginBottom: 14,
  },
  title: { fontSize: 22, fontWeight: '800', color: colors.white, textAlign: 'center' },
  description: {
    fontSize: 14, color: 'rgba(255,255,255,0.8)', marginTop: 8, textAlign: 'center', lineHeight: 20,
  },
  gifBtn: {
    flexDirection: 'row', alignItems: 'center', gap: 6,
    marginTop: 16, paddingHorizontal: 18, paddingVertical: 9,
    backgroundColor: 'rgba(255,255,255,0.2)', borderRadius: 20,
    borderWidth: 1, borderColor: 'rgba(255,255,255,0.4)',
  },
  gifBtnText: { fontSize: 13, fontWeight: '700', color: colors.white },

  badgesRow: {
    flexDirection: 'row', gap: 10, padding: 16, justifyContent: 'center',
  },
  badge: { borderRadius: 10, paddingHorizontal: 14, paddingVertical: 7 },
  badgeText: { fontSize: 12, fontWeight: '700' },

  card: {
    backgroundColor: colors.white, marginHorizontal: 16, marginBottom: 12,
    borderRadius: 14, padding: 16,
    borderWidth: 1, borderColor: colors.gray100,
    shadowColor: '#000', shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04, shadowRadius: 4, elevation: 1,
  },
  cardTitle: { fontSize: 14, fontWeight: '700', color: colors.text, marginBottom: 12 },

  infoRow: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 10 },
  infoIcon: {
    width: 32, height: 32, borderRadius: 8,
    backgroundColor: colors.primaryLight,
    alignItems: 'center', justifyContent: 'center', flexShrink: 0,
  },
  infoContent: { flex: 1 },
  infoLabel: { fontSize: 11, color: colors.textSecondary, fontWeight: '600', marginBottom: 1 },
  infoValue: { fontSize: 14, color: colors.text, fontWeight: '600' },

  chipsRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { backgroundColor: colors.primaryLight, borderRadius: 8, paddingHorizontal: 10, paddingVertical: 5 },
  chipText: { fontSize: 13, fontWeight: '600', color: colors.primary },

  // GIF Modal
  modalOverlay: {
    flex: 1, backgroundColor: 'rgba(0,0,0,0.6)',
    justifyContent: 'center', alignItems: 'center', padding: 20,
  },
  modalContent: {
    backgroundColor: colors.white, borderRadius: 20, width: '100%',
    overflow: 'hidden',
  },
  modalHeader: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingHorizontal: 18, paddingVertical: 14,
    borderBottomWidth: 1, borderBottomColor: colors.gray100,
  },
  modalTitle: { fontSize: 16, fontWeight: '700', color: colors.text, flex: 1, marginRight: 10 },
  gifContainer: {
    minHeight: 280, alignItems: 'center', justifyContent: 'center', padding: 16,
  },
  gifImage: { width: '100%', height: 280 },
  gifPlaceholder: { alignItems: 'center', gap: 12 },
  gifLoadingText: { fontSize: 14, color: colors.textSecondary },
  gifMissingText: { fontSize: 14, color: colors.textSecondary, fontWeight: '600' },
});
