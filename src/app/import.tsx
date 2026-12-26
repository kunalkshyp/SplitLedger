import React, { useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { CameraView, useCameraPermissions } from 'expo-camera';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { FloatingDock } from '@/components/motion/FloatingDock';
import { ScrollReveal } from '@/components/motion/ScrollReveal';
import { StatusMark } from '@/components/motion/StatusMark';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { GroupInvitePayload } from '@/domain/entities/types';
import {
  parseGroupInviteQRValue,
  pickAndImportLedgerSnapshot,
} from '@/features/ledger-transfer/services/ledgerTransferService';
import { useGroupStore } from '@/store/groupStore';
import { useTheme } from '@/theme/ThemeProvider';

export default function ImportScreen() {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const loadSummaries = useGroupStore((s) => s.loadSummaries);

  const [permission, requestPermission] = useCameraPermissions();
  const [scanning, setScanning] = useState(false);
  const [inviteInfo, setInviteInfo] = useState<GroupInvitePayload | null>(null);
  const [importing, setImporting] = useState(false);
  const [status, setStatus] = useState<{ type: 'success' | 'error' | 'info'; message: string } | null>(
    null,
  );

  const handleBarcodeScanned = ({ data }: { data: string }) => {
    if (!scanning) return;
    setScanning(false);
    try {
      const payload = parseGroupInviteQRValue(data);
      setInviteInfo(payload);
      setStatus({
        type: 'info',
        message: `Invitation detected for "${payload.groupName}" (v${payload.ledgerVersion}). Now import the JSON snapshot file.`,
      });
    } catch (err) {
      setStatus({
        type: 'error',
        message: err instanceof Error ? err.message : 'Invalid QR code.',
      });
    }
  };

  const handlePickJson = async (allowOwnerRestore = false) => {
    if (importing) return;
    setImporting(true);
    setStatus(null);
    try {
      const result = await pickAndImportLedgerSnapshot({ allowOwnerRestore });
      if (!result) {
        setImporting(false);
        return;
      }
      await loadSummaries();
      setStatus({
        type: 'success',
        message: `Imported "${result.groupName}" (v${result.ledgerVersion})${result.isReadOnlyMirror ? ' in read-only mode' : ''}.`,
      });
      router.push(`/groups/${result.groupId}`);
    } catch (err) {
      setStatus({
        type: 'error',
        message: err instanceof Error ? err.message : 'Could not import snapshot.',
      });
    } finally {
      setImporting(false);
    }
  };

  const handleStartScan = async () => {
    setStatus(null);
    if (!permission?.granted) {
      const res = await requestPermission();
      if (!res.granted) {
        setStatus({
          type: 'error',
          message: 'Camera permission is required to scan group QR codes.',
        });
        return;
      }
    }
    setScanning(true);
  };

  return (
    <View style={[styles.root, { backgroundColor: theme.colors.background }]}>
      <ScrollView
        contentContainerStyle={[styles.container, { paddingBottom: insets.bottom + 110 }]}
      >
        {status ? <StatusMark type={status.type} message={status.message} /> : null}

        <ScrollReveal index={0}>
          <Card style={styles.section}>
            <Text style={[theme.typography.subtitle, { color: theme.colors.textPrimary }]}>
              1. Import JSON Ledger Snapshot
            </Text>
            <Text style={[theme.typography.caption, { color: theme.colors.textSecondary }]}>
              Select a `.json` ledger snapshot shared by a group owner. Imported groups open
              in read-only mirror mode.
            </Text>
            <Button
              title="Pick JSON Snapshot File"
              onPress={() => handlePickJson(false)}
              loading={importing}
            />
            <Button
              title="Restore Own Backup Snapshot"
              variant="secondary"
              onPress={() => handlePickJson(true)}
              disabled={importing}
            />
          </Card>
        </ScrollReveal>

        <ScrollReveal index={1}>
          <Card style={styles.section}>
            <Text style={[theme.typography.subtitle, { color: theme.colors.textPrimary }]}>
              2. Scan Group Invitation QR
            </Text>
            <Text style={[theme.typography.caption, { color: theme.colors.textSecondary }]}>
              Verify a group invitation reference before importing its snapshot file.
            </Text>

            {scanning ? (
              <View style={styles.cameraWrap}>
                <CameraView
                  style={styles.camera}
                  facing="back"
                  barcodeScannerSettings={{ barcodeTypes: ['qr'] }}
                  onBarcodeScanned={handleBarcodeScanned}
                />
                <Button
                  title="Cancel Scan"
                  variant="secondary"
                  onPress={() => setScanning(false)}
                />
              </View>
            ) : (
              <Button title="Scan QR Code" variant="secondary" onPress={handleStartScan} />
            )}

            {inviteInfo ? (
              <View
                style={[
                  styles.inviteBox,
                  {
                    backgroundColor: theme.colors.surfaceMuted,
                    borderColor: theme.colors.border,
                  },
                ]}
              >
                <Text style={[theme.typography.bodyMedium, { color: theme.colors.textPrimary }]}>
                  Group: {inviteInfo.groupName}
                </Text>
                <Text style={[theme.typography.caption, { color: theme.colors.textSecondary }]}>
                  Version: v{inviteInfo.ledgerVersion} · Group ID: {inviteInfo.groupId.slice(0, 8)}...
                </Text>
              </View>
            ) : null}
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
  cameraWrap: { gap: 10 },
  camera: {
    height: 240,
    borderRadius: 14,
    overflow: 'hidden',
  },
  inviteBox: {
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
    gap: 4,
  },
});
