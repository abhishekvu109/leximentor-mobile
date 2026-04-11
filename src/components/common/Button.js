import React from 'react';
import { TouchableOpacity, Text, ActivityIndicator, StyleSheet, View } from 'react-native';
import { colors } from '../../theme/colors';

export const Button = ({
  title,
  onPress,
  loading = false,
  disabled = false,
  variant = 'primary',   // primary | secondary | danger | ghost
  size = 'md',           // sm | md | lg
  icon,
  style,
  textStyle,
}) => {
  const variantStyles = {
    primary: { bg: colors.primary, text: colors.white, border: colors.primary },
    secondary: { bg: colors.gray100, text: colors.gray700, border: colors.gray200 },
    danger: { bg: colors.danger, text: colors.white, border: colors.danger },
    ghost: { bg: 'transparent', text: colors.primary, border: colors.primary },
  };
  const sizeStyles = {
    sm: { paddingHorizontal: 12, paddingVertical: 7, fontSize: 13 },
    md: { paddingHorizontal: 18, paddingVertical: 12, fontSize: 15 },
    lg: { paddingHorizontal: 24, paddingVertical: 15, fontSize: 16 },
  };

  const v = variantStyles[variant];
  const s = sizeStyles[size];

  return (
    <TouchableOpacity
      onPress={onPress}
      disabled={disabled || loading}
      activeOpacity={0.75}
      style={[
        styles.base,
        {
          backgroundColor: v.bg,
          borderColor: v.border,
          paddingHorizontal: s.paddingHorizontal,
          paddingVertical: s.paddingVertical,
          opacity: disabled ? 0.5 : 1,
        },
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator color={v.text} size="small" />
      ) : (
        <View style={styles.row}>
          {icon && <View style={styles.iconWrap}>{icon}</View>}
          <Text style={[styles.text, { color: v.text, fontSize: s.fontSize }, textStyle]}>
            {title}
          </Text>
        </View>
      )}
    </TouchableOpacity>
  );
};

const styles = StyleSheet.create({
  base: {
    borderRadius: 12,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  iconWrap: {
    marginRight: 6,
  },
  text: {
    fontWeight: '600',
    letterSpacing: 0.3,
  },
});
