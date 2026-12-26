import React, { useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { StatusMark } from '@/components/motion/StatusMark';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { InputField } from '@/components/ui/InputField';
import { useGroupStore } from '@/store/groupStore';
import { useTheme } from '@/theme/ThemeProvider';

export default function CreateGroupScreen() {
  const theme = useTheme();
  const createNewGroup = useGroupStore((s) => s.createNewGroup);

  const [groupName, setGroupName] = useState('');
  const [ownerName, setOwnerName] = useState('');
  const [memberInput, setMemberInput] = useState('');
  const [members, setMembers] = useState<string[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleAddMember = () => {
    const trimmed = memberInput.trim();
    if (!trimmed) return;
    if (
      trimmed.toLowerCase() === ownerName.trim().toLowerCase() ||
      members.some((m) => m.toLowerCase() === trimmed.toLowerCase())
    ) {
      setError(`"${trimmed}" is already in the list.`);
      return;
    }
    setError(null);
    setMembers((prev) => [...prev, trimmed]);
    setMemberInput('');
  };

  const handleRemoveMember = (name: string) => {
    setMembers((prev) => prev.filter((m) => m !== name));
  };

  const handleCreate = async () => {
    if (submitting) return;
    setError(null);

    const pendingMember = memberInput.trim();
    const finalMembers =
      pendingMember &&
      !members.some((m) => m.toLowerCase() === pendingMember.toLowerCase())
        ? [...members, pendingMember]
        : members;

    setSubmitting(true);
    try {
      const groupId = await createNewGroup({
        name: groupName,
        ownerName,
        memberNames: finalMembers,
      });
      router.replace(`/groups/${groupId}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not create group.');
      setSubmitting(false);
    }
  };

  return (
    <KeyboardAvoidingView
      style={[styles.root, { backgroundColor: theme.colors.background }]}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
        {error ? <StatusMark type="error" message={error} /> : null}

        <Card style={styles.section}>
          <InputField
            label="Group Name"
            placeholder="e.g., Flat 302 or Goa Trip"
            value={groupName}
            onChangeText={setGroupName}
            autoFocus
          />

          <InputField
            label="Your Name (Canonical Ledger Owner)"
            placeholder="e.g., Kunal"
            value={ownerName}
            onChangeText={setOwnerName}
          />
        </Card>

        <Card style={styles.section}>
          <Text style={[theme.typography.subtitle, { color: theme.colors.textPrimary }]}>
            Add Members
          </Text>
          <Text style={[theme.typography.caption, { color: theme.colors.textSecondary }]}>
            This device becomes the canonical owner. Add roommates or friends below.
          </Text>

          <View style={styles.addRow}>
            <View style={styles.addInputWrap}>
              <InputField
                label="Member Name"
                placeholder="e.g., Rahul"
                value={memberInput}
                onChangeText={setMemberInput}
                onSubmitEditing={handleAddMember}
                returnKeyType="done"
              />
            </View>
            <Button
              title="Add"
              variant="secondary"
              onPress={handleAddMember}
              style={styles.addBtn}
            />
          </View>

          {members.length > 0 ? (
            <View style={styles.chipsWrap}>
              {members.map((m) => (
                <View
                  key={m}
                  style={[
                    styles.chip,
                    {
                      backgroundColor: theme.colors.accentSoft,
                      borderColor: theme.colors.accent,
                    },
                  ]}
                >
                  <Text style={[theme.typography.captionMedium, { color: theme.colors.accent }]}>
                    {m}
                  </Text>
                  <Pressable onPress={() => handleRemoveMember(m)} hitSlop={8}>
                    <Ionicons name="close-circle" size={16} color={theme.colors.accent} />
                  </Pressable>
                </View>
              ))}
            </View>
          ) : null}
        </Card>

        <Button
          title="Create Group Ledger"
          onPress={handleCreate}
          loading={submitting}
          disabled={!groupName.trim() || !ownerName.trim()}
        />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  container: {
    padding: 16,
    gap: 16,
  },
  section: {
    gap: 14,
  },
  addRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 10,
  },
  addInputWrap: {
    flex: 1,
  },
  addBtn: {
    minWidth: 74,
  },
  chipsWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
    borderWidth: 1,
  },
});
