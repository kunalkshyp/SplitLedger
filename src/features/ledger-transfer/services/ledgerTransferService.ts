import * as DocumentPicker from 'expo-document-picker';
import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { getDatabase } from '@/database/client';
import { markGroupExported } from '@/database/repositories/groupRepository';
import {
  buildGroupSnapshot,
  importGroupSnapshot,
  ImportSnapshotResult,
} from '@/database/repositories/snapshotRepository';
import { Group, GroupInvitePayload } from '@/domain/entities/types';
import { ValidationError } from '@/domain/errors/LedgerError';
import { groupInvitePayloadSchema } from '@/domain/validation/schemas';

export function buildGroupInviteQRValue(group: Group): string {
  const payload: GroupInvitePayload = {
    type: 'splitledger_invite',
    version: 1,
    groupId: group.id,
    groupName: group.name,
    ownerDeviceId: group.ownerDeviceId,
    ledgerVersion: group.ledgerVersion,
  };
  return JSON.stringify(payload);
}

export function parseGroupInviteQRValue(raw: string): GroupInvitePayload {
  let obj: unknown;
  try {
    obj = JSON.parse(raw);
  } catch {
    throw new ValidationError('QR code does not contain a valid SplitLedger invitation.');
  }

  const parsed = groupInvitePayloadSchema.safeParse(obj);
  if (!parsed.success) {
    throw new ValidationError('Unrecognized SplitLedger QR invitation format.');
  }
  return parsed.data;
}

export async function exportAndShareGroupLedger(groupId: string): Promise<string> {
  const db = await getDatabase();
  const snapshot = await buildGroupSnapshot(db, groupId);
  const safeName = snapshot.group.name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '');
  const filename = `splitledger-${safeName || 'group'}-v${snapshot.group.ledgerVersion}.json`;

  const file = new File(Paths.cache, filename);
  file.write(JSON.stringify(snapshot, null, 2));

  const exportedAt = await markGroupExported(db, groupId);

  const canShare = await Sharing.isAvailableAsync();
  if (canShare) {
    await Sharing.shareAsync(file.uri, {
      mimeType: 'application/json',
      dialogTitle: `Share ${snapshot.group.name} Ledger`,
      UTI: 'public.json',
    });
  }

  return exportedAt;
}

export async function pickAndImportLedgerSnapshot(options?: {
  allowOwnerRestore?: boolean;
}): Promise<ImportSnapshotResult | null> {
  const result = await DocumentPicker.getDocumentAsync({
    type: ['application/json', 'text/plain', '*/*'],
    copyToCacheDirectory: true,
    multiple: false,
  });

  if (result.canceled || !result.assets || result.assets.length === 0) {
    return null;
  }

  const asset = result.assets[0];
  if (!asset?.uri) {
    throw new ValidationError('Could not read the selected file.');
  }

  const file = new File(asset.uri);
  const rawJson = await file.text();
  const db = await getDatabase();
  return importGroupSnapshot(db, rawJson, options);
}
