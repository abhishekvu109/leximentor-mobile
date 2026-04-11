import React, { createContext, useContext, useRef, useState } from 'react';
import { Animated, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors } from '../theme/colors';

const ToastContext = createContext(null);

const VARIANTS = {
  success: { bg: '#1DB954', icon: 'checkmark-circle', iconColor: '#fff', text: '#fff' },
  error:   { bg: '#E53935', icon: 'close-circle',     iconColor: '#fff', text: '#fff' },
  info:    { bg: colors.primary, icon: 'information-circle', iconColor: '#fff', text: '#fff' },
  warning: { bg: '#F59E0B', icon: 'warning',           iconColor: '#fff', text: '#fff' },
};

export const ToastProvider = ({ children }) => {
  const [toast, setToast] = useState(null);
  const translateY = useRef(new Animated.Value(-120)).current;
  const opacity    = useRef(new Animated.Value(0)).current;
  const timerRef   = useRef(null);
  const insets     = useSafeAreaInsets();

  const hide = () => {
    Animated.parallel([
      Animated.timing(translateY, { toValue: -120, duration: 280, useNativeDriver: true }),
      Animated.timing(opacity,    { toValue: 0,    duration: 280, useNativeDriver: true }),
    ]).start(() => setToast(null));
  };

  const showToast = (message, type = 'success', duration = 3000) => {
    if (timerRef.current) clearTimeout(timerRef.current);

    // Reset position before showing
    translateY.setValue(-120);
    opacity.setValue(0);
    setToast({ message, type });

    Animated.parallel([
      Animated.spring(translateY, { toValue: 0, useNativeDriver: true, bounciness: 8 }),
      Animated.timing(opacity,    { toValue: 1, duration: 200, useNativeDriver: true }),
    ]).start();

    timerRef.current = setTimeout(hide, duration);
  };

  const v = toast ? (VARIANTS[toast.type] || VARIANTS.success) : null;

  return (
    <ToastContext.Provider value={showToast}>
      {children}
      {toast && v && (
        <Animated.View
          style={[
            styles.toast,
            { backgroundColor: v.bg, top: insets.top + 12, transform: [{ translateY }], opacity },
          ]}
          pointerEvents="none"
        >
          <Ionicons name={v.icon} size={22} color={v.iconColor} style={styles.toastIcon} />
          <Text style={[styles.toastText, { color: v.text }]} numberOfLines={3}>
            {toast.message}
          </Text>
        </Animated.View>
      )}
    </ToastContext.Provider>
  );
};

export const useToast = () => {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error('useToast must be used inside ToastProvider');
  return ctx;
};

const styles = StyleSheet.create({
  toast: {
    position: 'absolute',
    left: 16,
    right: 16,
    zIndex: 9999,
    borderRadius: 14,
    paddingVertical: 14,
    paddingHorizontal: 16,
    flexDirection: 'row',
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.2,
    shadowRadius: 12,
    elevation: 10,
  },
  toastIcon: { marginRight: 10, flexShrink: 0 },
  toastText: { flex: 1, fontSize: 14, fontWeight: '600', lineHeight: 20 },
});
