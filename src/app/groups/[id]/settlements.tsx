import React, { useEffect, useMemo, useState } from 'react';
import {
  Alert,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { SlideCommit } from '@/components/motion/SlideCommit';
import { StatusMark } from '@/components/motion/StatusMark';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { InputField } from '@/components/ui/InputField';
import { useGroupStore } from '@/store/groupStore';
import { useTheme } from '@/theme/ThemeProvider';
import { formatDisplayDate, todayDateString } from '@/utils/date';
import { formatINR, paiseToInputString, parseINRToPaise } from '@/utils/money';

export default function SettlementsScreen() {
  const { id, fromId, toId, amountMinor } = useLocalSearchParams<{
    id: string;
    fromId?: string;
    toId?: string;
    amountMinor?: string;
  }>();
  const theme = useTheme();
  const { activeGroup, loadGroupDetail, addSettlement, reverseGroupSettlement } =
    useGroupStore();

  useEffect(() => {
    if (id && (!activeGroup || activeGroup.group.id !== id)) {
      loadGroupDetail(id);
    }
  }, [activeGroup, id, loadGroupDetail]);

  const activeMembers = useMemo(
    () => (activeGroup?.members ?? []).filter((m) => m.status === 'active'),
    [activeGroup?.members],
  );

  const [fromMemberId, setFromMemberId] = useState(fromId ?? '');
  const [toMemberId, setToMemberId] = useState(toId ?? '');
  const [amountInput, setAmountInput] = useState(
    amountMinor ? paiseToInputString(Number(amountMinor)) : '',
  );
  const [settledAt, setSettledAt] = useState(todayDateString());
  const [submitting, setSubmitting] = useState(false);
  const [status, setStatus] = useState<{ type: 'success' | 'error'; message: string } | null>(
    null,
  );

  const effectiveFromId = fromMemberId || activeMembers[1]?.id || '';
  const effectiveToId = toMemberId || activeMembers[0]?.id || '';

  if (!activeGroup || activeGroup.group.id !== id) {
    return (
      <View style={[styles.center, { backgroundColor: theme.colors.background }]}>
        <Text style={[theme.typography.body, { color: theme.colors.textSecondary }]}>
          Loading settlements...
        </Text>
      </View>
    );
  }

  const { group, isOwner, members, settlements } = activeGroup;
  const memberMap = new Map(members.map((m) => [m.id, m]));
  const parsedAmount = parseINRToPaise(amountInput);

  const handleCommitSettlement = async () => {
    if (submitting || !isOwner) return;
    setStatus(null);

    if (!parsedAmount || parsedAmount <= 0) {
      setStatus({ type: 'error', message: 'Enter a valid positive settlement amount.' });
      return;
    }
    if (!effectiveFromId || !effectiveToId || effectiveFromId === effectiveToId) {
      setStatus({ type: 'error', message: 'Payer and receiver must be different members.' });
      return;
    }

    setSubmitting(true);
    try {
      await addSettlement({
        groupId: group.id,
        fromMemberId: effectiveFromId,
        toMemberId: effectiveToId,
        amountMinor: parsedAmount,
        settledAt,
      });
      setAmountInput('');
      setStatus({
        type: 'success',
        message: `Settlement of ${formatINR(parsedAmount)} recorded.`,
      });
    } catch (err) {
      setStatus({
        type: 'error',
        message: err instanceof Error ? err.message : 'Could not record settlement.',
      });
    } finally {
      setSubmitting(false);
    }
  };

  const confirmReverseSettlement = (settlementId: string, amount: number) => {
    Alert.alert(
      'Reverse Settlement',
      `Reverse this ${formatINR(amount)} settlement? It will stay in history as reversed and balances will revert.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Reverse',
          style: 'destructive',
          onPress: async () => {
            try {
              await reverseGroupSettlement(group.id, settlementId);
              setStatus({ type: 'success', message: 'Settlement reversed.' });
            } catch (err) {
              setStatus({
                type: 'error',
                message: err instanceof Error ? err.message : 'Reversal failed.',
              });
            }
          },
        },
      ],
    );
  };

  return (
    <KeyboardAvoidingView
      style={[styles.root, { backgroundColor: theme.colors.background }]}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
        {status ? <StatusMark type={status.type} message={status.message} /> : null}

        {isOwner ? (
          <Card style={styles.section}>
            <Text style={[theme.typography.subtitle, { color: theme.colors.textPrimary }]}>
              Record Settlement
            </Text>

            <Text style={[theme.typography.captionMedium, { color: theme.colors.textSecondary }]}>
              Person Who Paid
            </Text>
            <View style={styles.chipsWrap}>
              {activeMembers.map((m) => {
                const selected = effectiveFromId === m.id;
                return (
                  <Pressable
                    key={m.id}
                    onPress={() => setFromMemberId(m.id)}
                    style={[
                      styles.chip,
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
                      {m.displayName}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            <Text style={[theme.typography.captionMedium, { color: theme.colors.textSecondary }]}>
              Person Who Received
            </Text>
            <View style={styles.chipsWrap}>
              {activeMembers.map((m) => {
                const selected = effectiveToId === m.id;
                return (
                  <Pressable
                    key={m.id}
                    onPress={() => setToMemberId(m.id)}
                    style={[
                      styles.chip,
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
                      {m.displayName}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            <View style={styles.row2}>
              <View style={{ flex: 1 }}>
                <InputField
                  label="Amount (₹ INR)"
                  placeholder="0.00"
                  keyboardType="decimal-pad"
                  value={amountInput}
                  onChangeText={setAmountInput}
                />
              </View>
              <View style={{ flex: 1 }}>
                <InputField
                  label="Date (YYYY-MM-DD)"
                  placeholder="2026-12-26"
                  value={settledAt}
                  onChangeText={setSettledAt}
                />
              </View>
            </View>

            <SlideCommit
              label="Slide to Record Settlement"
              confirmButtonLabel="Confirm Settlement"
              loading={submitting}
              disabled={!parsedAmount || parsedAmount <= 0 || effectiveFromId === effectiveToId}
              onCommit={handleCommitSettlement}
            />
          </Card>
        ) : (
          <StatusMark
            type="warning"
            message="Read-only mode: only the canonical owner can record or reverse settlements."
          />
        )}

        <View style={styles.historySection}>
          <Text style={[theme.typography.subtitle, { color: theme.colors.textPrimary }]}>
            Settlement History ({settlements.length})
          </Text>

          {settlements.length === 0 ? (
            <Card>
              <Text style={[theme.typography.body, { color: theme.colors.textSecondary }]}>
                No settlements recorded yet.
              </Text>
            </Card>
          ) : (
            settlements.map((s) => {
              const fromName = memberMap.get(s.fromMemberId)?.displayName ?? 'Member';
              const toName = memberMap.get(s.toMemberId)?.displayName ?? 'Member';
              const isReversed = s.reversedBy !== null;

              return (
                <Card key={s.id} style={[styles.historyCard, isReversed && { opacity: 0.55 }]}>
                  <View style={styles.historyTop}>
                    <View style={{ flex: 1, gap: 2 }}>
                      <Text
                        style={[
                          theme.typography.bodyMedium,
                          {
                            color: theme.colors.textPrimary,
                            textDecorationLine: isReversed ? 'line-through' : 'none',
                          },
                        ]}
                      >
                        {fromName} paid {toName}
                      </Text>
                      <Text style={[theme.typography.caption, { color: theme.colors.textMuted }]}>
                        {formatDisplayDate(s.settledAt)}
                        {isReversed ? ' · REVERSED' : ''}
                      </Text>
                    </View>

                    <Text
                      style={[
                        theme.typography.amountMedium,
                        { color: isReversed ? theme.colors.textMuted : theme.colors.positive },
                      ]}
                    >
                      {formatINR(s.amountMinor)}
                    </Text>
                  </View>

                  {isOwner && !isReversed ? (
                    <Button
                      title="Reverse Settlement"
                      variant="danger"
                      onPress={() => confirmReverseSettlement(s.id, s.amountMinor)}
                      style={{ minHeight: 38 }}
                    />
                  ) : null}
                </Card>
              );
            })
          )}
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  container: { padding: 16, gap: 16, paddingBottom: 40 },
  section: { gap: 12 },
  chipsWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 999,
    borderWidth: 1,
  },
  row2: { flexDirection: 'row', gap: 12 },
  historySection: { gap: 10 },
  historyCard: { gap: 10 },
  historyTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 12,
  },
});
