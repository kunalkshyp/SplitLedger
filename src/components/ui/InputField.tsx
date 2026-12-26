import React from 'react';
import { StyleSheet, Text, TextInput, TextInputProps, View } from 'react-native';
import { useTheme } from '@/theme/ThemeProvider';

interface InputFieldProps extends TextInputProps {
  label: string;
  error?: string;
}

export function InputField({ label, error, style, ...props }: InputFieldProps) {
  const theme = useTheme();
  return (
    <View style={styles.container}>
      <Text style={[theme.typography.captionMedium, { color: theme.colors.textSecondary }]}>
        {label}
      </Text>
      <TextInput
        placeholderTextColor={theme.colors.textMuted}
        style={[
          styles.input,
          theme.typography.body,
          {
            backgroundColor: theme.colors.surfaceMuted,
            borderColor: error ? theme.colors.negative : theme.colors.border,
            color: theme.colors.textPrimary,
            borderRadius: theme.radii.md,
          },
          style,
        ]}
        {...props}
      />
      {error ? (
        <Text style={[theme.typography.caption, { color: theme.colors.negative }]}>
          {error}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: 6,
  },
  input: {
    minHeight: 46,
    borderWidth: 1,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
});
