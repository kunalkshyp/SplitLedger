import React from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { CrtWarpBackground } from '@/components/motion/CrtWarpBackground';
import { GlassIcon } from '@/components/motion/GlassIcon';
import { ScrollReveal } from '@/components/motion/ScrollReveal';
import { Button } from '@/components/ui/Button';
import { useUIStore } from '@/store/uiStore';
import { useTheme } from '@/theme/ThemeProvider';

const PILLARS = [
  {
    icon: 'shield-checkmark-outline' as const,
    title: '100% Offline & Private',
    desc: 'Every rupee and paise is stored locally in SQLite on your device. No accounts, no cloud tracking.',
  },
  {
    icon: 'git-branch-outline' as const,
    title: 'One Canonical Owner',
    desc: 'The group creator owns the master ledger. Roommates can import read-only JSON snapshots anytime.',
  },
  {
    icon: 'calculator-outline' as const,
    title: 'Exact Paise Precision',
    desc: 'Deterministic integer-paise arithmetic guarantees every split and balance sums to zero.',
  },
];

export default function OnboardingScreen() {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const markOnboardingSeen = useUIStore((s) => s.markOnboardingSeen);

  const handleGetStarted = async () => {
    await markOnboardingSeen();
    router.replace('/');
  };

  return (
    <View style={[styles.container, { backgroundColor: theme.colors.background }]}>
      <CrtWarpBackground height={260}>
        <View style={[styles.hero, { paddingTop: insets.top + 32 }]}>
          <ScrollReveal index={0}>
            <Text style={[theme.typography.label, { color: '#10B981' }]}>
              SPLITLEDGER · OFFLINE LEDGER
            </Text>
          </ScrollReveal>
          <ScrollReveal index={1}>
            <Text style={[theme.typography.display, styles.heroTitle, { color: '#F5F7F5' }]}>
              Shared expenses,{'\n'}settled with clarity.
            </Text>
          </ScrollReveal>
          <ScrollReveal index={2}>
            <Text style={[theme.typography.body, { color: '#9CAFA5', marginTop: 8 }]}>
              Create a group, log expenses in seconds, and know exactly who owes whom.
            </Text>
          </ScrollReveal>
        </View>
      </CrtWarpBackground>

      <ScrollView
        contentContainerStyle={[
          styles.body,
          { paddingBottom: Math.max(insets.bottom, 20) + 20 },
        ]}
      >
        <View style={styles.pillars}>
          {PILLARS.map((item, idx) => (
            <ScrollReveal key={item.title} index={idx + 3}>
              <View
                style={[
                  styles.pillarCard,
                  {
                    backgroundColor: theme.colors.surface,
                    borderColor: theme.colors.border,
                  },
                ]}
              >
                <GlassIcon name={item.icon} size="md" accent />
                <View style={styles.pillarText}>
                  <Text style={[theme.typography.subtitle, { color: theme.colors.textPrimary }]}>
                    {item.title}
                  </Text>
                  <Text style={[theme.typography.caption, { color: theme.colors.textSecondary }]}>
                    {item.desc}
                  </Text>
                </View>
              </View>
            </ScrollReveal>
          ))}
        </View>

        <ScrollReveal index={6}>
          <Button title="Start Using SplitLedger" onPress={handleGetStarted} />
        </ScrollReveal>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  hero: {
    paddingHorizontal: 24,
    paddingBottom: 28,
    gap: 6,
  },
  heroTitle: {
    marginTop: 4,
  },
  body: {
    padding: 20,
    gap: 24,
  },
  pillars: {
    gap: 14,
  },
  pillarCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    padding: 16,
    borderRadius: 16,
    borderWidth: 1,
  },
  pillarText: {
    flex: 1,
    gap: 4,
  },
});
