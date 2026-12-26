import React, { useCallback, useState } from 'react';
import {
  Alert,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { router, Stack, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { AnimatedBalance } from '@/components/motion/AnimatedBalance';
import { FoldSend } from '@/components/motion/FoldSend';
import { GlassIcon } from '@/components/motion/GlassIcon';
import { ScrollReveal } from '@/components/motion/ScrollReveal';
import { StatusMark } from '@/components/motion/StatusMark';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { exportAndShareGroupLedger } from '@/features/ledger-transfer/services/ledgerTransferService';
import { useGroupStore } from '@/store/groupStore';
import { useTheme } from '@/theme/ThemeProvider';
import { formatDisplayDate } from '@/utils/date';
import { formatINR } from '@/utils/money';

export default function GroupDetailsScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const theme = useTheme();
  const {
    activeGroup,
    loadingGroup,
    loadGroupDetail,
    reverseGroupExpense,
  } = useGroupStore();

  const [expandedExpenseId, setExpandedExpenseId] = useState<string | null>(null);
  const [foldTrigger, setFoldTrigger] = useState(0);
  const [status, setStatus] = useState<{ type: 'success' | 'error'; message: string } | null>(
    null,
  );

  useFocusEffect(
    useCallback(() => {
      if (id) {
        loadGroupDetail(id);
      }
    }, [id, loadGroupDetail]),
  );

  if (!activeGroup || activeGroup.group.id !== id) {
    return (
      <View style={[styles.center, { backgroundColor: theme.colors.background }]}>
        <Text style={[theme.typography.body, { color: theme.colors.textSecondary }]}>
          Loading group ledger...
        </Text>
      </View>
    );
  }

  const { group, isOwner, members, expenses, balances, suggestions, totalExpenseMinor } =
    activeGroup;

  const memberMap = new Map(members.map((m) => [m.id, m]));
  const ownerMember = members.find((m) => m.role === 'owner') ?? members[0];
  const ownerBalance =
    balances.find((b) => b.memberId === ownerMember?.id)?.netMinor ?? 0;

  const handleExport = async () => {
    setFoldTrigger((n) => n + 1);
    setStatus(null);
    try {
      await exportAndShareGroupLedger(group.id);
      await loadGroupDetail(group.id);
      setStatus({ type: 'success', message: `Exported v${group.ledgerVersion} snapshot.` });
    } catch (err) {
      setStatus({
        type: 'error',
        message: err instanceof Error ? err.message : 'Export failed.',
      });
    }
  };

  const confirmReverseExpense = (expenseId: string, description: string) => {
    Alert.alert(
      'Reverse Expense',
      `Reverse "${description}"? The record will remain in history as reversed and balances will update.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Reverse',
          style: 'destructive',
          onPress: async () => {
            try {
              await reverseGroupExpense(group.id, expenseId);
              setStatus({ type: 'success', message: `Reversed "${description}".` });
            } catch (err) {
              setStatus({
                type: 'error',
                message: err instanceof Error ? err.message : 'Could not reverse expense.',
              });
            }
          },
        },
      ],
    );
  };

  return (
    <View style={[styles.root, { backgroundColor: theme.colors.background }]}>
      <Stack.Screen options={{ title: group.name }} />
      <ScrollView
        contentContainerStyle={styles.container}
        refreshControl={
          <RefreshControl
            refreshing={loadingGroup}
            onRefresh={() => loadGroupDetail(group.id)}
            tintColor={theme.colors.accent}
          />
        }
      >
        {!isOwner ? (
          <StatusMark
            type="warning"
            message="Read-only snapshot mirror. Only the canonical owner device can add or edit entries."
          />
        ) : null}

        {status ? <StatusMark type={status.type} message={status.message} /> : null}

        <ScrollReveal index={0}>
          <FoldSend triggerKey={foldTrigger}>
            <Card elevated style={styles.overviewCard}>
              <View style={styles.overviewTop}>
                <View>
                  <Text style={[theme.typography.label, { color: theme.colors.accent }]}>
                    LEDGER v{group.ledgerVersion} · {group.currency}
                  </Text>
                  <Text
                    style={[
                      theme.typography.title,
                      { color: theme.colors.textPrimary, marginTop: 4 },
                    ]}
                  >
                    {group.name}
                  </Text>
                  <Text
                    style={[theme.typography.caption, { color: theme.colors.textSecondary }]}
                  >
                    {members.filter((m) => m.status === 'active').length} active members
                  </Text>
                </View>

                <View style={styles.rightStats}>
                  <Text style={[theme.typography.caption, { color: theme.colors.textMuted }]}>
                    {ownerMember?.displayName ?? 'Owner'} Balance
                  </Text>
                  <AnimatedBalance
                    amountMinor={ownerBalance}
                    showSign
                    style={[
                      theme.typography.amountLarge,
                      {
                        color:
                          ownerBalance > 0
                            ? theme.colors.positive
                            : ownerBalance < 0
                              ? theme.colors.negative
                              : theme.colors.textPrimary,
                      },
                    ]}
                  />
                </View>
              </View>

              <View
                style={[styles.overviewDivider, { borderTopColor: theme.colors.borderSubtle }]}
              >
                <Text style={[theme.typography.caption, { color: theme.colors.textSecondary }]}>
                  Total Recorded Expenses
                </Text>
                <Text style={[theme.typography.subtitle, { color: theme.colors.textPrimary }]}>
                  {formatINR(totalExpenseMinor)}
                </Text>
              </View>
            </Card>
          </FoldSend>
        </ScrollReveal>

        <ScrollReveal index={1}>
          <View style={styles.actionsRow}>
            <GlassIcon
              name="add-circle-outline"
              label="Expense"
              accent
              disabled={!isOwner}
              onPress={() => router.push(`/groups/${group.id}/add-expense`)}
            />
            <GlassIcon
              name="pie-chart-outline"
              label="Balances"
              onPress={() => router.push(`/groups/${group.id}/balances`)}
            />
            <GlassIcon
              name="swap-horizontal-outline"
              label="Settle"
              onPress={() => router.push(`/groups/${group.id}/settlements`)}
            />
            <GlassIcon
              name="share-outline"
              label="Export"
              onPress={handleExport}
            />
            <GlassIcon
              name="options-outline"
              label="Settings"
              onPress={() => router.push(`/groups/${group.id}/settings`)}
            />
          </View>
        </ScrollReveal>

        {suggestions.length > 0 ? (
          <ScrollReveal index={2}>
            <Card style={styles.sectionCard}>
              <View style={styles.sectionHeader}>
                <Text style={[theme.typography.subtitle, { color: theme.colors.textPrimary }]}>
                  Who Owes Whom
                </Text>
                <Pressable onPress={() => router.push(`/groups/${group.id}/balances`)}>
                  <Text style={[theme.typography.captionMedium, { color: theme.colors.accent }]}>
                    View All
                  </Text>
                </Pressable>
              </View>

              {suggestions.slice(0, 3).map((s, idx) => {
                const fromName = memberMap.get(s.fromMemberId)?.displayName ?? 'Member';
                const toName = memberMap.get(s.toMemberId)?.displayName ?? 'Member';
                return (
                  <View
                    key={`${s.fromMemberId}-${s.toMemberId}-${idx}`}
                    style={[
                      styles.oweRow,
                      { borderTopColor: theme.colors.borderSubtle },
                    ]}
                  >
                    <Text style={[theme.typography.body, { color: theme.colors.textPrimary }]}>
                      <Text style={{ fontWeight: '600' }}>{fromName}</Text> owes{' '}
                      <Text style={{ fontWeight: '600' }}>{toName}</Text>
                    </Text>
                    <Text
                      style={[theme.typography.bodyMedium, { color: theme.colors.accent }]}
                    >
                      {formatINR(s.amountMinor)}
                    </Text>
                  </View>
                );
              })}
            </Card>
          </ScrollReveal>
        ) : null}

        <View style={styles.expenseSection}>
          <View style={styles.sectionHeader}>
            <Text style={[theme.typography.subtitle, { color: theme.colors.textPrimary }]}>
              Recent Expenses ({expenses.length})
            </Text>
            {isOwner ? (
              <Button
                title="+ Add Expense"
                variant="ghost"
                onPress={() => router.push(`/groups/${group.id}/add-expense`)}
                style={{ minHeight: 34, paddingVertical: 4, paddingHorizontal: 8 }}
              />
            ) : null}
          </View>

          {expenses.length === 0 ? (
            <Card style={styles.emptyExpenses}>
              <Text
                style={[
                  theme.typography.body,
                  { color: theme.colors.textSecondary, textAlign: 'center' },
                ]}
              >
                No expenses recorded yet.
              </Text>
              {isOwner ? (
                <Button
                  title="Add First Expense"
                  onPress={() => router.push(`/groups/${group.id}/add-expense`)}
                />
              ) : null}
            </Card>
          ) : (
            expenses.map(({ expense, payers, shares }) => {
              const isReversed = expense.reversedBy !== null;
              const isExpanded = expandedExpenseId === expense.id;
              const payerSummary =
                payers.length === 1
                  ? `Paid by ${memberMap.get(payers[0]!.memberId)?.displayName ?? 'Member'}`
                  : `Paid by ${payers.length} members`;

              return (
                <Pressable
                  key={expense.id}
                  onPress={() =>
                    setExpandedExpenseId(isExpanded ? null : expense.id)
                  }
                >
                  <Card
                    style={[
                      styles.expenseCard,
                      isReversed && { opacity: 0.55 },
                    ]}
                  >
                    <View style={styles.expenseTop}>
                      <View style={{ flex: 1, gap: 3 }}>
                        <View style={styles.descRow}>
                          <Text
                            style={[
                              theme.typography.subtitle,
                              {
                                color: theme.colors.textPrimary,
                                textDecorationLine: isReversed ? 'line-through' : 'none',
                              },
                            ]}
                          >
                            {expense.description}
                          </Text>
                          {isReversed ? (
                            <View
                              style={[
                                styles.revBadge,
                                { backgroundColor: theme.colors.negativeSoft },
                              ]}
                            >
                              <Text
                                style={[
                                  theme.typography.label,
                                  { color: theme.colors.negative, fontSize: 10 },
                                ]}
                              >
                                REVERSED
                              </Text>
                            </View>
                          ) : null}
                        </View>
                        <Text
                          style={[
                            theme.typography.caption,
                            { color: theme.colors.textSecondary },
                          ]}
                        >
                          {payerSummary} · {formatDisplayDate(expense.expenseDate)}
                        </Text>
                      </View>
                      <View style={styles.expenseAmtCol}>
                        <Text
                          style={[
                            theme.typography.amountMedium,
                            {
                              color: isReversed
                                ? theme.colors.textMuted
                                : theme.colors.textPrimary,
                            },
                          ]}
                        >
                          {formatINR(expense.totalMinor)}
                        </Text>
                        <Ionicons
                          name={isExpanded ? 'chevron-up' : 'chevron-down'}
                          size={14}
                          color={theme.colors.textMuted}
                        />
                      </View>
                    </View>

                    {isExpanded ? (
                      <View
                        style={[
                          styles.expandedBox,
                          { borderTopColor: theme.colors.borderSubtle },
                        ]}
                      >
                        <Text
                          style={[theme.typography.label, { color: theme.colors.textMuted }]}
                        >
                          PAYERS
                        </Text>
                        {payers.map((p) => (
                          <View key={p.memberId} style={styles.detailRow}>
                            <Text
                              style={[
                                theme.typography.caption,
                                { color: theme.colors.textSecondary },
                              ]}
                            >
                              {memberMap.get(p.memberId)?.displayName ?? 'Member'}
                            </Text>
                            <Text
                              style={[
                                theme.typography.captionMedium,
                                { color: theme.colors.textPrimary },
                              ]}
                            >
                              {formatINR(p.amountMinor)}
                            </Text>
                          </View>
                        ))}

                        <Text
                          style={[
                            theme.typography.label,
                            { color: theme.colors.textMuted, marginTop: 6 },
                          ]}
                        >
                          SHARES ({shares.length})
                        </Text>
                        {shares.map((s) => (
                          <View key={s.memberId} style={styles.detailRow}>
                            <Text
                              style={[
                                theme.typography.caption,
                                { color: theme.colors.textSecondary },
                              ]}
                            >
                              {memberMap.get(s.memberId)?.displayName ?? 'Member'}
                            </Text>
                            <Text
                              style={[
                                theme.typography.captionMedium,
                                { color: theme.colors.textPrimary },
                              ]}
                            >
                              {formatINR(s.amountMinor)}
                            </Text>
                          </View>
                        ))}

                        {isOwner && !isReversed ? (
                          <Button
                            title="Reverse Expense"
                            variant="danger"
                            onPress={() =>
                              confirmReverseExpense(expense.id, expense.description)
                            }
                            style={{ marginTop: 8, minHeight: 40 }}
                          />
                        ) : null}
                      </View>
                    ) : null}
                  </Card>
                </Pressable>
              );
            })
          )}
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  container: { padding: 16, gap: 16, paddingBottom: 40 },
  overviewCard: { gap: 14 },
  overviewTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: 12,
  },
  rightStats: { alignItems: 'flex-end', gap: 2 },
  overviewDivider: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingTop: 12,
    borderTopWidth: 1,
  },
  actionsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingHorizontal: 4,
  },
  sectionCard: { gap: 10 },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  oweRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingTop: 8,
    borderTopWidth: 1,
  },
  expenseSection: { gap: 10 },
  emptyExpenses: { paddingVertical: 24, gap: 12 },
  expenseCard: { gap: 10 },
  expenseTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 12,
  },
  descRow: { flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' },
  revBadge: { paddingHorizontal: 6, paddingVertical: 2, borderRadius: 5 },
  expenseAmtCol: { alignItems: 'flex-end', gap: 2 },
  expandedBox: {
    paddingTop: 10,
    borderTopWidth: 1,
    gap: 4,
  },
  detailRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
});
