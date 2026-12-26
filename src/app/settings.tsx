import React, { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { FloatingDock } from '@/components/motion/FloatingDock';
import { ScrollReveal } from '@/components/motion/ScrollReveal';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { getLocalDeviceId } from '@/database/client';
import { useUIStore } from '@/store/uiStore';
import { ThemePreference, useTheme } from '@/theme/ThemeProvider';

const THEME_OPTIONS: { value: ThemePreference; label: string }[] = [
  { value: 'dark', label: 'Dark (Charcoal)' },
  { value: 'light', label: 'Light' },
  { value: 'system', label: 'System' },
];

export default function AppSettingsScreen() {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const { themePreference, setThemePreference } = useUIStore();
  const [deviceId, setDeviceId] = useState<string>('...');

  useEffect(() => {
    getLocalDeviceId()
      .then(setDeviceId)
      .catch(() => setDeviceId('Unavailable'));
  }, []);

  return (
    <View style={[styles.root, { backgroundColor: theme.colors.background }]}>
      <ScrollView
        contentContainerStyle={[styles.container, { paddingBottom: insets.bottom + 110 }]}
      >
        <ScrollReveal index={0}>
          <Card style={styles.section}>
            <Text style={[theme.typography.subtitle, { color: theme.colors.textPrimary }]}>
              Appearance
            </Text>
            <View style={styles.optionsRow}>
              {THEME_OPTIONS.map((opt) => {
                const selected = themePreference === opt.value;
                return (
                  <Pressable
                    key={opt.value}
                    onPress={() => setThemePreference(opt.value)}
                    style={[
                      styles.optionChip,
                      {
                        backgroundColor: selected
                          ? theme.colors.accent
                          : theme.colors.surfaceMuted,
                        borderColor: selected ? theme.colors.accent : theme.colors.border,
                      },
                    ]}
                  >
                    <Text
                      style={[
                        theme.typography.captionMedium,
                        {
                          color: selected
                            ? theme.colors.accentText
                            : theme.colors.textPrimary,
                        },
                      ]}
                    >
                      {opt.label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </Card>
        </ScrollReveal>

        <ScrollReveal index={1}>
          <Card style={styles.section}>
            <Text style={[theme.typography.subtitle, { color: theme.colors.textPrimary }]}>
              Device Identity & Backup
            </Text>
            <Text style={[theme.typography.caption, { color: theme.colors.textSecondary }]}>
              Your local device ID identifies canonical ledger ownership without any account or
              login.
            </Text>
            <View
              style={[
                styles.idBox,
                {
                  backgroundColor: theme.colors.surfaceMuted,
                  borderColor: theme.colors.border,
                },
              ]}
            >
              <Text style={[theme.typography.caption, { color: theme.colors.textPrimary }]}>
                {deviceId}
              </Text>
            </View>
            <Text style={[theme.typography.caption, { color: theme.colors.textMuted }]}>
              To back up a group, open Group Settings → Export & Share JSON Snapshot. To restore
              on the same device, use Import → Restore Own Backup Snapshot.
            </Text>
          </Card>
        </ScrollReveal>

        <ScrollReveal index={2}>
          <Card style={styles.section}>
            <Text style={[theme.typography.subtitle, { color: theme.colors.textPrimary }]}>
              About SplitLedger
            </Text>
            <Text style={[theme.typography.caption, { color: theme.colors.textSecondary }]}>
              Offline-first shared expense ledger · Currency: INR (paise precision) · Version
              1.0.0
            </Text>
            <Button
              title="View Onboarding Guide"
              variant="secondary"
              onPress={() => router.push('/onboarding')}
            />
          </Card>
        </ScrollReveal>
      </ScrollView>

      <FloatingDock />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  container: { padding: 16, gap: 16 },
  section: { gap: 12 },
  optionsRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  optionChip: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 10,
    borderWidth: 1,
  },
  idBox: {
    padding: 10,
    borderRadius: 10,
    borderWidth: 1,
  },
});
