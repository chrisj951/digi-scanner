import { useRouter } from 'expo-router';
import { useEffect, useEffectEvent } from 'react';
import { FlatList, StyleSheet, Switch, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import type { Collection } from '../collections/collection.ts';
import { useCollections } from '../collections/CollectionsProvider';
import { Button } from '../components/Button';
import { formatCards } from '../components/formatCount.ts';
import { formatDate } from '../components/formatDate.ts';
import { Notice } from '../components/Notice';
import { useDrive } from '../drive/DriveProvider';
import type { DriveFile } from '../drive/driveFiles.ts';
import { isGoogleAvailable } from '../drive/googleAccount.ts';
import { showAlert } from '../platform/showAlert.ts';

/** A collection on this phone, on Google Drive, or both. */
type Entry = { key: string; name: string; local: Collection | null; file: DriveFile | null };

function toEntries(collections: Collection[], files: DriveFile[]): Entry[] {
  const local = collections.map((collection) => ({
    key: collection.id,
    name: collection.name,
    local: collection,
    file: files.find(({ collectionId }) => collectionId === collection.id) ?? null,
  }));
  const others = files.filter((file) => local.every((entry) => entry.file !== file));
  return [
    ...local,
    ...others.map((file) => ({ key: file.fileId, name: file.name, local: null, file })),
  ];
}

export function DriveScreen() {
  if (isGoogleAvailable()) return <AvailableDrive />;
  return (
    <View style={styles.content}>
      <Notice message="Google Drive is not set up in this version of the app." />
    </View>
  );
}

function AvailableDrive() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { collections } = useCollections();
  const drive = useDrive();
  const { account, files, activity, failure } = drive;
  const isBusy = activity !== null;

  const open = useEffectEvent(() => void drive.open());
  useEffect(() => open(), []);

  function confirm(title: string, message: string, action: string, onConfirm: () => void) {
    // Otherwise, saving automatically could replace what the user is deciding about.
    drive.setIsAsking(true);
    showAlert(title, message, [
      { text: 'Cancel', style: 'cancel', onPress: () => drive.setIsAsking(false) },
      {
        text: action,
        style: 'destructive',
        onPress: () => {
          drive.setIsAsking(false);
          onConfirm();
        },
      },
    ]);
  }

  function save({ local, file }: Entry) {
    if (!file) return void drive.save(local!, null);
    confirm(
      `Replace ${file.name} on Drive?`,
      `The copy on Drive has ${formatCards(file.cardCount)}, this phone has ${formatCards(local!.scans.length)}.`,
      'Replace',
      () => void drive.save(local!, file),
    );
  }

  function loadFile(file: DriveFile) {
    const local = collections.find(({ id }) => id === file.collectionId);
    if (!local) return void drive.load(file);
    confirm(
      `Replace ${local.name} on this phone?`,
      `This phone has ${formatCards(local.scans.length)}, the copy on Drive has ${formatCards(file.cardCount)}.`,
      'Replace',
      () => void drive.load(file),
    );
  }

  function remove(file: DriveFile) {
    confirm(
      `Delete ${file.name} from Drive?`,
      'It goes to the trash of your Google Drive. Collections on this phone stay.' +
        (drive.isAutoSaving ? ' A collection is saved again when you change it.' : ''),
      'Delete',
      () => void drive.remove(file),
    );
  }

  const isMatched = ({ local, file }: Entry) =>
    local !== null && file !== null && drive.isMatched(local, file);

  function describeUnsaved({ key, file }: Entry): string | null {
    if (file && drive.hasConflict(key)) {
      return 'Also changed on Drive. Save the version on this phone, or load the one on Drive.';
    }
    return drive.isUnsaved(key) ? 'Changes not saved yet' : null;
  }

  const status = (
    <>
      {activity && <Text style={styles.text}>{activity}</Text>}
      {failure && (
        <Text accessibilityLiveRegion="polite" style={styles.error}>
          {failure}
        </Text>
      )}
    </>
  );

  if (!account) {
    return (
      <View style={styles.content}>
        <Text style={styles.text}>
          Keep copies of your collections in a Digi Scanner folder on your Google Drive. The app can
          only see files that it created itself.
        </Text>
        <Button
          label="Connect Google Drive"
          onPress={() => void drive.connect()}
          disabled={isBusy}
        />
        {status}
      </View>
    );
  }

  return (
    <FlatList
      data={files ? toEntries(collections, files) : []}
      keyExtractor={({ key }) => key}
      contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 20 }]}
      ListHeaderComponent={
        <View style={styles.header}>
          <Text style={styles.text}>Connected to {account}</Text>
          <View style={styles.buttons}>
            <Button
              label="Refresh"
              variant="secondary"
              onPress={() => void drive.refresh()}
              disabled={isBusy}
            />
            <Button
              label="Disconnect"
              variant="secondary"
              onPress={() => void drive.disconnect()}
              disabled={isBusy}
            />
          </View>
          <View style={styles.setting}>
            <Text style={styles.settingLabel}>Save changes automatically</Text>
            <Switch
              accessibilityLabel="Save changes automatically"
              value={drive.isAutoSaving}
              onValueChange={drive.setAutoSave}
              trackColor={{ true: '#ffb545' }}
              thumbColor="#ffffff"
            />
          </View>
          {status}
        </View>
      }
      ListEmptyComponent={
        files ? (
          <Text style={styles.text}>No collections on this phone or on Drive yet.</Text>
        ) : undefined
      }
      renderItem={({ item: entry }) => (
        <DriveRow
          entry={entry}
          isMatched={isMatched(entry)}
          note={describeUnsaved(entry)}
          disabled={isBusy}
          onSave={() => save(entry)}
          onLoad={loadFile}
          onDiff={() => router.push(`/collection/${entry.key}/diff`)}
          onDelete={remove}
        />
      )}
    />
  );
}

type DriveRowProps = {
  entry: Entry;
  /** Whether it is the same on this phone and on Drive, so there is nothing to save or load. */
  isMatched: boolean;
  note: string | null;
  disabled: boolean;
  onSave: () => void;
  onLoad: (file: DriveFile) => void;
  onDiff: () => void;
  onDelete: (file: DriveFile) => void;
};

function DriveRow({
  entry,
  isMatched,
  note,
  disabled,
  onSave,
  onLoad,
  onDiff,
  onDelete,
}: DriveRowProps) {
  const { name, local, file } = entry;
  return (
    <View style={styles.row}>
      <Text style={styles.name}>{name}</Text>
      <Text style={styles.text}>
        This phone: {local ? formatCards(local.scans.length) : 'not here'}
      </Text>
      <Text style={styles.text}>
        Drive: {file ? `${formatCards(file.cardCount)}, ${formatDate(file.savedAt)}` : 'not saved'}
      </Text>
      {isMatched && <Text style={styles.matched}>Matched</Text>}
      {note && <Text style={styles.note}>{note}</Text>}
      <View style={styles.buttons}>
        {local && !isMatched && (
          <Button
            label="Save"
            accessibilityLabel={`Save ${name} to Drive`}
            onPress={onSave}
            disabled={disabled}
          />
        )}
        {file && !isMatched && (
          <Button
            label="Load"
            accessibilityLabel={`Load ${name} from Drive`}
            variant="secondary"
            onPress={() => onLoad(file)}
            disabled={disabled}
          />
        )}
        {local && file && !isMatched && (
          <Button
            label="Diff"
            accessibilityLabel={`Show differences of ${name}`}
            variant="secondary"
            onPress={onDiff}
            disabled={disabled}
          />
        )}
        {file && (
          <Button
            label="Delete"
            accessibilityLabel={`Delete ${name} from Drive`}
            variant="secondary"
            onPress={() => onDelete(file)}
            disabled={disabled}
          />
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  content: { padding: 20, gap: 16 },
  header: { gap: 12 },
  text: { color: '#b8c0cc', fontSize: 16 },
  error: { color: '#ff9a8a', fontSize: 16 },
  setting: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 48 },
  settingLabel: { flex: 1, color: '#ffffff', fontSize: 16 },
  matched: { color: '#7fd99a', fontSize: 16 },
  note: { color: '#ffb545', fontSize: 16 },
  row: { gap: 4, paddingTop: 16, borderTopWidth: 1, borderTopColor: '#2a3242' },
  name: { color: '#ffffff', fontSize: 18, fontWeight: '600' },
  buttons: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 8 },
});
