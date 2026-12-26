import React, { useEffect } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { AnimatedBalance } from '@/components/motion/AnimatedBalance';
import { ScrollReveal } from '@/components/motion/ScrollReveal';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { useGroupStore } from '@/store/groupStore';
import { useTheme } from '@/theme/ThemeProvider';
import { formatINR } from '@/utils/money';

export default function BalancesScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const theme = useTheme();
  const { activeGroup, loadGroupDetail } = useGroupStore();

  useEffect(() => {
    if (id && (!activeGroup || activeGroup.group.id !== id)) {
      loadGroupDetail(id);
    }
  }, [activeGroup, id, loadGroupDetail]);

  if (!activeGroup || activeGroup.group.id !== id) {
    return (
      <View style={[styles.center, { backgroundColor: theme.colors.background }]}>
        <Text style={[theme.typography.body, { color: theme.colors.textSecondary }]}>
          Loading balances...
        </Text>
      </View>
    );
  }

  const { group, isOwner, members, balances, suggestions } = activeGroup;
  const memberMap = new Map(members.map((m) => [m.id, m]));

  return (
    <ScrollView
      style={[styles.root, { backgroundColor: theme.colors.background }]}
      contentContainerStyle={styles.container}
    >
      <ScrollReveal index={0}>
        <Text style={[theme.typography.subtitle, { color: theme.colors.textPrimary }]}>
          Member Net Balances
        </Text>
        <Text style={[theme.typography.caption, { color: theme.colors.textSecondary }]}>
          Positive means owed money · Negative means owes money
        </Text>
      </ScrollReveal>

      <Card style={styles.listCard}>
        {balances.map((b, idx) => {
          const member = memberMap.get(b.memberId);
          const color =
            b.netMinor > 0
              ? theme.colors.positive
              : b.netMinor < 0
                ? theme.colors.negative
                : theme.colors.textSecondary;

          return (
            <ScrollReveal key={b.memberId} index={idx + 1}>
              <View
                style={[
                  styles.balanceRow,
                  idx > 0 && { borderTopWidth: 1, borderTopColor: theme.colors.borderSubtle },
                ]}
              >
                <View>
                  <Text style={[theme.typography.subtitle, { color: theme.colors.textPrimary }]}>
                    {member?.displayName ?? 'Member'}
                    {member?.status === 'archived' ? ' (Archived)' : ''}
                  </Text>
                  <Text style={[theme.typography.caption, { color: theme.colors.textMuted }]}>
                    Paid {formatINR(b.paidMinor)} · Share {formatINR(b.shareMinor)}
                  </Text>
                </View>

                <AnimatedBalance
                  amountMinor={b.netMinor}
                  showSign
                  style={[theme.typography.amountMedium, { color }]}
                />
              </View>
            </ScrollReveal>
          );
        })}
      </Card>

      <ScrollReveal index={balances.length + 1}>
        <Text style={[theme.typography.subtitle, { color: theme.colors.textPrimary }]}>
          Suggested Settlements
        </Text>
        <Text style={[theme.typography.caption, { color: theme.colors.textSecondary }]}>
          Recommendations only — nothing is recorded until you confirm.
        </Text>
      </ScrollReveal>

      {suggestions.length === 0 ? (
        <Card>
          <Text style={[theme.typography.body, { color: theme.colors.positive }]}>
            All balances are settled!
          </Text>
        </Card>
      ) : (
        <View style={styles.suggestionsList}>
          {suggestions.map((s, idx) => {
            const fromName = memberMap.get(s.fromMemberId)?.displayName ?? 'Member';
            const toName = memberMap.get(s.toMemberId)?.displayName ?? 'Member';
            return (
              <Card key={`${s.fromMemberId}-${s.toMemberId}-${idx}`} style={styles.suggCard}>
                <View style={styles.suggTop}>
                  <Text style={[theme.typography.body, { color: theme.colors.textPrimary }]}>
                    <Text style={{ fontWeight: '700' }}>{fromName}</Text> →{' '}
                    <Text style={{ fontWeight: '700' }}>{toName}</Text>
                  </Text>
                  <Text style={[theme.typography.subtitle, { color: theme.colors.accent }]}>
                    {formatINR(s.amountMinor)}
                  </Text>
                </View>
                {isOwner ? (
                  <Button
                    title="Record This Settlement"
                    variant="secondary"
                    onPress={() =>
                      router.push({
                        pathname: `/groups/${group.id}/settlements`,
                        params: {
                          fromId: s.fromMemberId,
                          toId: s.toMemberId,
                          amountMinor: String(s.amountMinor),
                        },
                      })
                    }
                    style={{ minHeight: 40 }}
                  />
                ) : null}
              </Card>
            );
          })}
        </View>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  container: { padding: 16, gap: 14, paddingBottom: 40 },
  listCard: { paddingVertical: 6 },
  balanceRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 12,
  },
  suggestionsList: { gap: 10 },
  suggCard: { gap: 10 },
  suggTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
});
