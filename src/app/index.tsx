import React, { useCallback, useEffect } from 'react';
import {
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { router, useFocusEffect } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AnimatedBalance } from '@/components/motion/AnimatedBalance';
import { CrtWarpBackground } from '@/components/motion/CrtWarpBackground';
import { FloatingDock } from '@/components/motion/FloatingDock';
import { GlassIcon } from '@/components/motion/GlassIcon';
import { ScrollReveal } from '@/components/motion/ScrollReveal';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { useGroupStore } from '@/store/groupStore';
import { useUIStore } from '@/store/uiStore';
import { useTheme } from '@/theme/ThemeProvider';
import { formatDisplayDate } from '@/utils/date';
import { formatINR } from '@/utils/money';

export default function HomeScreen() {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const { summaries, loadingSummaries, loadSummaries } = useGroupStore();
  const hasSeenOnboarding = useUIStore((s) => s.hasSeenOnboarding);

  useEffect(() => {
    if (hasSeenOnboarding === false) {
      router.replace('/onboarding');
    }
  }, [hasSeenOnboarding]);

  useFocusEffect(
    useCallback(() => {
      loadSummaries();
    }, [loadSummaries]),
  );

  const totalNetMinor = summaries.reduce((acc, s) => acc + s.ownerNetMinor, 0);

  return (
    <View style={[styles.root, { backgroundColor: theme.colors.background }]}>
      <ScrollView
        contentContainerStyle={{ paddingBottom: insets.bottom + 110 }}
        refreshControl={
          <RefreshControl
            refreshing={loadingSummaries}
            onRefresh={loadSummaries}
            tintColor={theme.colors.accent}
          />
        }
      >
        <CrtWarpBackground height={210}>
          <View style={[styles.hero, { paddingTop: insets.top + 18 }]}>
            <View style={styles.heroTopRow}>
              <View>
                <Text style={[theme.typography.label, { color: '#10B981' }]}>
                  SPLITLEDGER · INR
                </Text>
                <Text style={[theme.typography.brand, { color: '#F5F7F5', marginTop: 2 }]}>
                  Your Ledgers
                </Text>
              </View>
              <GlassIcon
                name="add"
                size="md"
                accent
                onPress={() => router.push('/groups/create')}
              />
            </View>

            <ScrollReveal index={0}>
              <View style={styles.netBox}>
                <Text style={[theme.typography.caption, { color: '#9CAFA5' }]}>
                  Overall Net Balance
                </Text>
                <AnimatedBalance
                  amountMinor={totalNetMinor}
                  showSign
                  style={[
                    theme.typography.amountHero,
                    {
                      color:
                        totalNetMinor > 0
                          ? '#10B981'
                          : totalNetMinor < 0
                            ? '#F87171'
                            : '#F5F7F5',
                    },
                  ]}
                />
              </View>
            </ScrollReveal>
          </View>
        </CrtWarpBackground>

        <View style={styles.content}>
          {summaries.length === 0 ? (
            <ScrollReveal index={1}>
              <Card elevated style={styles.emptyCard}>
                <GlassIcon name="wallet-outline" size="lg" accent />
                <Text
                  style={[
                    theme.typography.title,
                    { color: theme.colors.textPrimary, textAlign: 'center', marginTop: 8 },
                  ]}
                >
                  No expense groups yet
                </Text>
                <Text
                  style={[
                    theme.typography.body,
                    { color: theme.colors.textSecondary, textAlign: 'center' },
                  ]}
                >
                  Create a group for your flat, hostel, or trip — or import a snapshot from a
                  friend.
                </Text>
                <View style={styles.emptyActions}>
                  <Button
                    title="Create your first group"
                    onPress={() => router.push('/groups/create')}
                  />
                  <Button
                    title="Import Ledger Snapshot"
                    variant="secondary"
                    onPress={() => router.push('/import')}
                  />
                </View>
              </Card>
            </ScrollReveal>
          ) : (
            <View style={styles.listSection}>
              <View style={styles.sectionHeader}>
                <Text
                  style={[theme.typography.subtitle, { color: theme.colors.textPrimary }]}
                >
                  Active Groups ({summaries.length})
                </Text>
                <Pressable onPress={() => router.push('/groups/create')}>
                  <Text style={[theme.typography.captionMedium, { color: theme.colors.accent }]}>
                    + New Group
                  </Text>
                </Pressable>
              </View>

              {summaries.map((item, idx) => {
                const netColor =
                  item.ownerNetMinor > 0
                    ? theme.colors.positive
                    : item.ownerNetMinor < 0
                      ? theme.colors.negative
                      : theme.colors.textSecondary;

                return (
                  <ScrollReveal key={item.group.id} index={idx + 1}>
                    <Pressable
                      onPress={() => router.push(`/groups/${item.group.id}`)}
                      style={({ pressed }) => [{ opacity: pressed ? 0.85 : 1 }]}
                    >
                      <Card style={styles.groupCard}>
                        <View style={styles.groupTop}>
                          <View style={styles.groupTitleWrap}>
                            <Text
                              style={[
                                theme.typography.subtitle,
                                { color: theme.colors.textPrimary },
                              ]}
                            >
                              {item.group.name}
                            </Text>
                            <View style={styles.badgeRow}>
                              <Text
                                style={[
                                  theme.typography.caption,
                                  { color: theme.colors.textSecondary },
                                ]}
                              >
                                {item.activeMemberCount} members · v{item.group.ledgerVersion}
                              </Text>
                              {!item.isOwner ? (
                                <View
                                  style={[
                                    styles.mirrorBadge,
                                    { backgroundColor: theme.colors.warningSoft },
                                  ]}
                                >
                                  <Text
                                    style={[
                                      theme.typography.label,
                                      { color: theme.colors.warning, fontSize: 10 },
                                    ]}
                                  >
                                    READ-ONLY
                                  </Text>
                                </View>
                              ) : null}
                            </View>
                          </View>

                          <View style={styles.balanceCol}>
                            <Text
                              style={[theme.typography.amountMedium, { color: netColor }]}
                            >
                              {formatINR(item.ownerNetMinor, {
                                showSign: true,
                                omitZeroDecimals: true,
                              })}
                            </Text>
                            <Text
                              style={[
                                theme.typography.caption,
                                { color: theme.colors.textMuted, fontSize: 11 },
                              ]}
                            >
                              {item.ownerNetMinor > 0
                                ? 'owed to you'
                                : item.ownerNetMinor < 0
                                  ? 'you owe'
                                  : 'settled'}
                            </Text>
                          </View>
                        </View>

                        <View
                          style={[
                            styles.groupFooter,
                            { borderTopColor: theme.colors.borderSubtle },
                          ]}
                        >
                          <Text
                            style={[
                              theme.typography.caption,
                              { color: theme.colors.textMuted },
                            ]}
                          >
                            Total spent: {formatINR(item.totalExpenseMinor, { omitZeroDecimals: true })}
                          </Text>
                          <View style={styles.updatedRow}>
                            <Text
                              style={[
                                theme.typography.caption,
                                { color: theme.colors.textMuted },
                              ]}
                            >
                              {formatDisplayDate(item.group.updatedAt)}
                            </Text>
                            <Ionicons
                              name="chevron-forward"
                              size={14}
                              color={theme.colors.textMuted}
                            />
                          </View>
                        </View>
                      </Card>
                    </Pressable>
                  </ScrollReveal>
                );
              })}
            </View>
          )}
        </View>
      </ScrollView>

      <FloatingDock />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  hero: {
    paddingHorizontal: 20,
    paddingBottom: 22,
    gap: 18,
  },
  heroTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  netBox: {
    gap: 4,
  },
  content: {
    padding: 16,
  },
  emptyCard: {
    alignItems: 'center',
    paddingVertical: 28,
    paddingHorizontal: 20,
    gap: 10,
  },
  emptyActions: {
    width: '100%',
    gap: 10,
    marginTop: 10,
  },
  listSection: {
    gap: 12,
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 2,
  },
  groupCard: {
    gap: 12,
  },
  groupTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: 12,
  },
  groupTitleWrap: {
    flex: 1,
    gap: 4,
  },
  badgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flexWrap: 'wrap',
  },
  mirrorBadge: {
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 6,
  },
  balanceCol: {
    alignItems: 'flex-end',
    gap: 2,
  },
  groupFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingTop: 10,
    borderTopWidth: 1,
  },
  updatedRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
});
