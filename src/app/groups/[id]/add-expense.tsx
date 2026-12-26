import React, { useEffect, useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';
import { OptionWheel, WheelOption } from '@/components/motion/OptionWheel';
import { StatusMark } from '@/components/motion/StatusMark';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { InputField } from '@/components/ui/InputField';
import {
  calculateEqualSplit,
  calculateExactSplit,
  calculatePercentageSplit,
  validatePayerAllocations,
} from '@/domain/calculations/splits';
import { Member, SplitAllocation, SplitMethod } from '@/domain/entities/types';
import { useGroupStore } from '@/store/groupStore';
import { useTheme } from '@/theme/ThemeProvider';
import { todayDateString } from '@/utils/date';
import { formatINR, parseINRToPaise } from '@/utils/money';

const SPLIT_OPTIONS: WheelOption<SplitMethod>[] = [
  { value: 'equal', label: 'Equal', icon: 'reorder-two-outline' },
  { value: 'exact', label: 'Exact ₹', icon: 'cash-outline' },
  { value: 'percentage', label: 'Percent %', icon: 'pie-chart-outline' },
];

function computeLivePreview(
  totalMinor: number | null,
  participantIds: string[],
  splitMethod: SplitMethod,
  exactInputs: Record<string, string>,
  percentInputs: Record<string, string>,
): { shares: SplitAllocation[]; error: string | null } {
  if (!totalMinor || totalMinor <= 0) {
    return { shares: [], error: 'Enter a valid positive amount.' };
  }
  if (participantIds.length === 0) {
    return { shares: [], error: 'Select at least one participant.' };
  }

  try {
    if (splitMethod === 'equal') {
      return { shares: calculateEqualSplit(totalMinor, participantIds), error: null };
    }

    if (splitMethod === 'exact') {
      const entries: SplitAllocation[] = [];
      for (const memberId of participantIds) {
        const raw = (exactInputs[memberId] ?? '').trim();
        const paise = raw === '' ? 0 : parseINRToPaise(raw);
        if (paise === null) {
          return { shares: [], error: 'Enter valid exact INR amounts for participants.' };
        }
        entries.push({ memberId, amountMinor: paise });
      }
      return { shares: calculateExactSplit(totalMinor, entries), error: null };
    }

    const pctEntries = participantIds.map((memberId) => {
      const raw = (percentInputs[memberId] ?? '').trim();
      const pct = raw === '' ? 0 : Number(raw);
      return { memberId, percentage: pct };
    });
    return { shares: calculatePercentageSplit(totalMinor, pctEntries), error: null };
  } catch (err) {
    return {
      shares: [],
      error: err instanceof Error ? err.message : 'Invalid split values.',
    };
  }
}

function computeResolvedPayers(
  totalMinor: number | null,
  multiPayer: boolean,
  singlePayerId: string,
  activeMembers: Member[],
  payerInputs: Record<string, string>,
): { payers: SplitAllocation[]; error: string | null } {
  if (!totalMinor || totalMinor <= 0) {
    return { payers: [], error: 'Enter expense amount first.' };
  }
  try {
    if (!multiPayer) {
      if (!singlePayerId) return { payers: [], error: 'Select a payer.' };
      return {
        payers: validatePayerAllocations(totalMinor, [
          { memberId: singlePayerId, amountMinor: totalMinor },
        ]),
        error: null,
      };
    }

    const entries: SplitAllocation[] = [];
    for (const m of activeMembers) {
      const raw = (payerInputs[m.id] ?? '').trim();
      if (!raw) continue;
      const paise = parseINRToPaise(raw);
      if (paise === null) {
        return { payers: [], error: `Invalid amount for payer ${m.displayName}.` };
      }
      if (paise > 0) {
        entries.push({ memberId: m.id, amountMinor: paise });
      }
    }
    return { payers: validatePayerAllocations(totalMinor, entries), error: null };
  } catch (err) {
    return {
      payers: [],
      error: err instanceof Error ? err.message : 'Invalid payer contributions.',
    };
  }
}

export default function AddExpenseScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const theme = useTheme();
  const { activeGroup, loadGroupDetail, addExpense } = useGroupStore();

  useEffect(() => {
    if (id && (!activeGroup || activeGroup.group.id !== id)) {
      loadGroupDetail(id);
    }
  }, [activeGroup, id, loadGroupDetail]);

  const activeMembers = (activeGroup?.members ?? []).filter((m) => m.status === 'active');
  const defaultOwner =
    activeMembers.find((m) => m.role === 'owner') ?? activeMembers[0] ?? null;

  const [description, setDescription] = useState('');
  const [amountInput, setAmountInput] = useState('');
  const [expenseDate, setExpenseDate] = useState(todayDateString());
  const [splitMethod, setSplitMethod] = useState<SplitMethod>('equal');

  const [multiPayer, setMultiPayer] = useState(false);
  const [singlePayerId, setSinglePayerId] = useState<string>('');
  const [payerInputs, setPayerInputs] = useState<Record<string, string>>({});

  const [selectedParticipants, setSelectedParticipants] = useState<Record<string, boolean>>({});
  const [exactInputs, setExactInputs] = useState<Record<string, string>>({});
  const [percentInputs, setPercentInputs] = useState<Record<string, string>>({});

  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const effectiveSinglePayerId = singlePayerId || defaultOwner?.id || '';
  const totalMinor = parseINRToPaise(amountInput);

  const participantIds = activeMembers
    .filter((m) => selectedParticipants[m.id] ?? true)
    .map((m) => m.id);

  const livePreview = computeLivePreview(
    totalMinor,
    participantIds,
    splitMethod,
    exactInputs,
    percentInputs,
  );

  const resolvedPayers = computeResolvedPayers(
    totalMinor,
    multiPayer,
    effectiveSinglePayerId,
    activeMembers,
    payerInputs,
  );

  const toggleParticipant = (memberId: string) => {
    setSelectedParticipants((prev) => ({
      ...prev,
      [memberId]: !(prev[memberId] ?? true),
    }));
  };

  const handleSave = async () => {
    if (submitting || !activeGroup || !defaultOwner) return;
    setSubmitError(null);

    if (!description.trim()) {
      setSubmitError('Please enter an expense description.');
      return;
    }
    if (!totalMinor || totalMinor <= 0) {
      setSubmitError('Amount must be greater than ₹0.');
      return;
    }
    if (resolvedPayers.error) {
      setSubmitError(resolvedPayers.error);
      return;
    }
    if (livePreview.error) {
      setSubmitError(livePreview.error);
      return;
    }

    setSubmitting(true);
    try {
      await addExpense({
        groupId: activeGroup.group.id,
        description: description.trim(),
        totalMinor,
        expenseDate,
        createdBy: defaultOwner.id,
        payers: resolvedPayers.payers,
        shares: livePreview.shares,
      });
      router.back();
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : 'Failed to save expense.');
      setSubmitting(false);
    }
  };

  const memberMap = new Map(activeMembers.map((m) => [m.id, m]));

  return (
    <KeyboardAvoidingView
      style={[styles.root, { backgroundColor: theme.colors.background }]}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
        {submitError ? <StatusMark type="error" message={submitError} /> : null}

        <Card style={styles.section}>
          <InputField
            label="Description"
            placeholder="e.g., Electricity bill, Groceries"
            value={description}
            onChangeText={setDescription}
            autoFocus
          />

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
                value={expenseDate}
                onChangeText={setExpenseDate}
              />
            </View>
          </View>
        </Card>

        <Card style={styles.section}>
          <View style={styles.rowBetween}>
            <Text style={[theme.typography.subtitle, { color: theme.colors.textPrimary }]}>
              Paid By
            </Text>
            <Pressable
              onPress={() => setMultiPayer((v) => !v)}
              style={[
                styles.pillToggle,
                {
                  backgroundColor: multiPayer
                    ? theme.colors.accentSoft
                    : theme.colors.surfaceMuted,
                  borderColor: multiPayer ? theme.colors.accent : theme.colors.border,
                },
              ]}
            >
              <Text
                style={[
                  theme.typography.captionMedium,
                  { color: multiPayer ? theme.colors.accent : theme.colors.textSecondary },
                ]}
              >
                {multiPayer ? 'Multiple Payers' : 'Single Payer'}
              </Text>
            </Pressable>
          </View>

          {!multiPayer ? (
            <View style={styles.chipsWrap}>
              {activeMembers.map((m) => {
                const selected = effectiveSinglePayerId === m.id;
                return (
                  <Pressable
                    key={m.id}
                    onPress={() => setSinglePayerId(m.id)}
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
          ) : (
            <View style={styles.inputList}>
              {activeMembers.map((m) => (
                <View key={m.id} style={styles.inlineInputRow}>
                  <Text
                    style={[
                      theme.typography.body,
                      { color: theme.colors.textPrimary, flex: 1 },
                    ]}
                  >
                    {m.displayName}
                  </Text>
                  <TextInput
                    placeholder="₹ 0"
                    placeholderTextColor={theme.colors.textMuted}
                    keyboardType="decimal-pad"
                    value={payerInputs[m.id] ?? ''}
                    onChangeText={(val) =>
                      setPayerInputs((prev) => ({ ...prev, [m.id]: val }))
                    }
                    style={[
                      styles.smallInput,
                      {
                        backgroundColor: theme.colors.surfaceMuted,
                        borderColor: theme.colors.border,
                        color: theme.colors.textPrimary,
                      },
                    ]}
                  />
                </View>
              ))}
              {resolvedPayers.error && totalMinor ? (
                <Text style={[theme.typography.caption, { color: theme.colors.negative }]}>
                  {resolvedPayers.error}
                </Text>
              ) : null}
            </View>
          )}
        </Card>

        <Card style={styles.section}>
          <OptionWheel
            options={SPLIT_OPTIONS}
            selected={splitMethod}
            onSelect={setSplitMethod}
          />

          <Text
            style={[
              theme.typography.captionMedium,
              { color: theme.colors.textSecondary, marginTop: 4 },
            ]}
          >
            Participants ({participantIds.length}/{activeMembers.length})
          </Text>

          <View style={styles.inputList}>
            {activeMembers.map((m) => {
              const included = selectedParticipants[m.id] ?? true;
              return (
                <View key={m.id} style={styles.inlineInputRow}>
                  <Pressable
                    onPress={() => toggleParticipant(m.id)}
                    style={styles.checkRow}
                  >
                    <Ionicons
                      name={included ? 'checkbox' : 'square-outline'}
                      size={22}
                      color={included ? theme.colors.accent : theme.colors.textMuted}
                    />
                    <Text
                      style={[
                        theme.typography.body,
                        {
                          color: included
                            ? theme.colors.textPrimary
                            : theme.colors.textMuted,
                        },
                      ]}
                    >
                      {m.displayName}
                    </Text>
                  </Pressable>

                  {included && splitMethod === 'exact' ? (
                    <TextInput
                      placeholder="₹ 0.00"
                      placeholderTextColor={theme.colors.textMuted}
                      keyboardType="decimal-pad"
                      value={exactInputs[m.id] ?? ''}
                      onChangeText={(val) =>
                        setExactInputs((prev) => ({ ...prev, [m.id]: val }))
                      }
                      style={[
                        styles.smallInput,
                        {
                          backgroundColor: theme.colors.surfaceMuted,
                          borderColor: theme.colors.border,
                          color: theme.colors.textPrimary,
                        },
                      ]}
                    />
                  ) : null}

                  {included && splitMethod === 'percentage' ? (
                    <TextInput
                      placeholder="0 %"
                      placeholderTextColor={theme.colors.textMuted}
                      keyboardType="decimal-pad"
                      value={percentInputs[m.id] ?? ''}
                      onChangeText={(val) =>
                        setPercentInputs((prev) => ({ ...prev, [m.id]: val }))
                      }
                      style={[
                        styles.smallInput,
                        {
                          backgroundColor: theme.colors.surfaceMuted,
                          borderColor: theme.colors.border,
                          color: theme.colors.textPrimary,
                        },
                      ]}
                    />
                  ) : null}
                </View>
              );
            })}
          </View>
        </Card>

        <Card elevated style={styles.section}>
          <Text style={[theme.typography.subtitle, { color: theme.colors.textPrimary }]}>
            Live Split Preview
          </Text>
          {livePreview.error ? (
            <StatusMark type="warning" message={livePreview.error} />
          ) : (
            <View style={styles.previewList}>
              {livePreview.shares.map((s) => (
                <View key={s.memberId} style={styles.detailRow}>
                  <Text style={[theme.typography.body, { color: theme.colors.textSecondary }]}>
                    {memberMap.get(s.memberId)?.displayName ?? 'Member'}
                  </Text>
                  <Text style={[theme.typography.bodyMedium, { color: theme.colors.accent }]}>
                    {formatINR(s.amountMinor)}
                  </Text>
                </View>
              ))}
            </View>
          )}
        </Card>

        <Button
          title="Save Expense"
          onPress={handleSave}
          loading={submitting}
          disabled={
            !description.trim() ||
            !totalMinor ||
            !!resolvedPayers.error ||
            !!livePreview.error
          }
        />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  container: { padding: 16, gap: 16, paddingBottom: 40 },
  section: { gap: 12 },
  row2: { flexDirection: 'row', gap: 12 },
  rowBetween: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  pillToggle: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
    borderWidth: 1,
  },
  chipsWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 999,
    borderWidth: 1,
  },
  inputList: { gap: 10 },
  inlineInputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  checkRow: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 4,
  },
  smallInput: {
    width: 110,
    height: 40,
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 10,
    textAlign: 'right',
    fontSize: 15,
  },
  previewList: { gap: 6 },
  detailRow: { flexDirection: 'row', justifyContent: 'space-between' },
});
