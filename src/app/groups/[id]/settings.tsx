import React, { useEffect, useState } from 'react';
import { Alert, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import QRCode from 'react-native-qrcode-svg';
import { FoldSend } from '@/components/motion/FoldSend';
import { StatusMark } from '@/components/motion/StatusMark';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { InputField } from '@/components/ui/InputField';
import {
  buildGroupInviteQRValue,
  exportAndShareGroupLedger,
} from '@/features/ledger-transfer/services/ledgerTransferService';
import { useGroupStore } from '@/store/groupStore';
import { useTheme } from '@/theme/ThemeProvider';
import { formatDisplayDate } from '@/utils/date';

export default function GroupSettingsScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const theme = useTheme();
  const {
    activeGroup,
    loadGroupDetail,
    renameGroup,
    addMember,
    archiveGroupMember,
    restoreGroupMember,
  } = useGroupStore();

  useEffect(() => {
    if (id && (!activeGroup || activeGroup.group.id !== id)) {
      loadGroupDetail(id);
    }
  }, [activeGroup, id, loadGroupDetail]);

  const [nameInput, setNameInput] = useState<string | null>(null);
  const [newMemberName, setNewMemberName] = useState('');
  const [foldTrigger, setFoldTrigger] = useState(0);
  const [status, setStatus] = useState<{ type: 'success' | 'error'; message: string } | null>(
    null,
  );

  if (!activeGroup || activeGroup.group.id !== id) {
    return (
      <View style={[styles.center, { backgroundColor: theme.colors.background }]}>
        <Text style={[theme.typography.body, { color: theme.colors.textSecondary }]}>
          Loading settings...
        </Text>
      </View>
    );
  }

  const { group, isOwner, members } = activeGroup;
  const displayedName = nameInput ?? group.name;
  const qrValue = buildGroupInviteQRValue(group);

  const handleRename = async () => {
    setStatus(null);
    try {
      await renameGroup(group.id, displayedName);
      setNameInput(null);
      setStatus({ type: 'success', message: 'Group name updated.' });
    } catch (err) {
      setStatus({
        type: 'error',
        message: err instanceof Error ? err.message : 'Rename failed.',
      });
    }
  };

  const handleAddMember = async () => {
    if (!newMemberName.trim()) return;
    setStatus(null);
    try {
      await addMember(group.id, newMemberName.trim());
      setNewMemberName('');
      setStatus({ type: 'success', message: 'Member added to ledger.' });
    } catch (err) {
      setStatus({
        type: 'error',
        message: err instanceof Error ? err.message : 'Could not add member.',
      });
    }
  };

  const handleArchiveToggle = (memberId: string, name: string, archived: boolean) => {
    if (archived) {
      restoreGroupMember(group.id, memberId)
        .then(() => setStatus({ type: 'success', message: `${name} restored.` }))
        .catch((err) =>
          setStatus({
            type: 'error',
            message: err instanceof Error ? err.message : 'Restore failed.',
          }),
        );
      return;
    }

    Alert.alert(
      'Archive Member',
      `Archive ${name}? Their historical expenses and balances stay intact, and they will be hidden from new expense splits.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Archive',
          style: 'destructive',
          onPress: async () => {
            try {
              await archiveGroupMember(group.id, memberId);
              setStatus({ type: 'success', message: `${name} archived.` });
            } catch (err) {
              setStatus({
                type: 'error',
                message: err instanceof Error ? err.message : 'Archive failed.',
              });
            }
          },
        },
      ],
    );
  };

  const handleExport = async () => {
    setFoldTrigger((n) => n + 1);
    setStatus(null);
    try {
      await exportAndShareGroupLedger(group.id);
      await loadGroupDetail(group.id);
      setStatus({
        type: 'success',
        message: `Ledger snapshot v${group.ledgerVersion} exported.`,
      });
    } catch (err) {
      setStatus({
        type: 'error',
        message: err instanceof Error ? err.message : 'Export failed.',
      });
    }
  };

  return (
    <ScrollView
      style={[styles.root, { backgroundColor: theme.colors.background }]}
      contentContainerStyle={styles.container}
      keyboardShouldPersistTaps="handled"
    >
      {status ? <StatusMark type={status.type} message={status.message} /> : null}

      {isOwner ? (
        <Card style={styles.section}>
          <Text style={[theme.typography.subtitle, { color: theme.colors.textPrimary }]}>
            Group Identity
          </Text>
          <InputField label="Group Name" value={displayedName} onChangeText={setNameInput} />
          <Button
            title="Save Group Name"
            variant="secondary"
            onPress={handleRename}
            disabled={!displayedName.trim() || displayedName.trim() === group.name}
          />
        </Card>
      ) : null}

      <Card style={styles.section}>
        <Text style={[theme.typography.subtitle, { color: theme.colors.textPrimary }]}>
          Members ({members.length})
        </Text>
        <Text style={[theme.typography.caption, { color: theme.colors.textSecondary }]}>
          Members with financial history are archived rather than deleted to preserve ledger
          integrity.
        </Text>

        {isOwner ? (
          <View style={styles.addRow}>
            <View style={{ flex: 1 }}>
              <InputField
                label="Add Member"
                placeholder="e.g., Kabir"
                value={newMemberName}
                onChangeText={setNewMemberName}
                onSubmitEditing={handleAddMember}
              />
            </View>
            <Button
              title="Add"
              onPress={handleAddMember}
              disabled={!newMemberName.trim()}
              style={{ minWidth: 74 }}
            />
          </View>
        ) : null}

        <View style={styles.memberList}>
          {members.map((m) => (
            <View
              key={m.id}
              style={[styles.memberRow, { borderTopColor: theme.colors.borderSubtle }]}
            >
              <View>
                <Text style={[theme.typography.bodyMedium, { color: theme.colors.textPrimary }]}>
                  {m.displayName}
                </Text>
                <Text style={[theme.typography.caption, { color: theme.colors.textMuted }]}>
                  {m.role === 'owner' ? 'Canonical Owner' : 'Member'} · {m.status}
                </Text>
              </View>
              {isOwner && m.role !== 'owner' ? (
                <Button
                  title={m.status === 'archived' ? 'Restore' : 'Archive'}
                  variant={m.status === 'archived' ? 'secondary' : 'ghost'}
                  onPress={() =>
                    handleArchiveToggle(m.id, m.displayName, m.status === 'archived')
                  }
                  style={{ minHeight: 34, paddingVertical: 4, paddingHorizontal: 10 }}
                />
              ) : null}
            </View>
          ))}
        </View>
      </Card>

      <FoldSend triggerKey={foldTrigger}>
        <Card elevated style={styles.section}>
          <Text style={[theme.typography.subtitle, { color: theme.colors.textPrimary }]}>
            Group Invitation QR & Snapshot
          </Text>
          <Text style={[theme.typography.caption, { color: theme.colors.textSecondary }]}>
            A QR code identifies this group. Share the JSON ledger snapshot separately so
            members can import a read-only copy.
          </Text>

          <View style={styles.qrBox}>
            <View style={styles.qrFrame}>
              <QRCode value={qrValue} size={172} backgroundColor="#FFFFFF" color="#0B0F0E" />
            </View>
          </View>

          <View style={styles.metaList}>
            <View style={styles.metaRow}>
              <Text style={[theme.typography.caption, { color: theme.colors.textMuted }]}>
                Ledger Version
              </Text>
              <Text style={[theme.typography.captionMedium, { color: theme.colors.textPrimary }]}>
                v{group.ledgerVersion}
              </Text>
            </View>
            <View style={styles.metaRow}>
              <Text style={[theme.typography.caption, { color: theme.colors.textMuted }]}>
                Last Exported
              </Text>
              <Text style={[theme.typography.captionMedium, { color: theme.colors.textPrimary }]}>
                {group.lastExportedAt ? formatDisplayDate(group.lastExportedAt) : 'Never'}
              </Text>
            </View>
          </View>

          <Button title="Export & Share JSON Snapshot" onPress={handleExport} />
        </Card>
      </FoldSend>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  container: { padding: 16, gap: 16, paddingBottom: 40 },
  section: { gap: 12 },
  addRow: { flexDirection: 'row', alignItems: 'flex-end', gap: 10 },
  memberList: { gap: 4 },
  memberRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 10,
    borderTopWidth: 1,
  },
  qrBox: { alignItems: 'center', paddingVertical: 8 },
  qrFrame: {
    padding: 14,
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
  },
  metaList: { gap: 6 },
  metaRow: { flexDirection: 'row', justifyContent: 'space-between' },
});
