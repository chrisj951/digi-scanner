import { useRouter } from 'expo-router';
import { useState } from 'react';
import { ScrollView, StyleSheet, Text } from 'react-native';

import type { StoredCards } from '../cards/cardStore.ts';
import { useCardListRefresh, type RefreshStatus } from '../cards/useCardListRefresh.ts';
import { loadShowPictures, saveShowPictures } from '../collections/viewSettings.ts';
import { Button } from '../components/Button';
import { formatCards } from '../components/formatCount.ts';
import { formatDate } from '../components/formatDate.ts';
import { SwitchRow } from '../components/SwitchRow';
import { isWindowsApp } from '../platform/isWindowsApp.ts';

const STATUS_MESSAGES: Record<RefreshStatus, string | null> = {
  idle: null,
  refreshing: null,
  done: 'The card list is up to date.',
  failed: 'Could not refresh the card list. Check your connection and try again.',
};

export function SettingsScreen() {
  const router = useRouter();
  const { saved, status, refresh } = useCardListRefresh();
  const [showPictures, setShowPictures] = useState(loadShowPictures);
  const isRefreshing = status === 'refreshing';
  const message = STATUS_MESSAGES[status];

  return (
    <ScrollView contentContainerStyle={styles.screen}>
      <Text accessibilityRole="header" style={styles.heading}>
        Collections
      </Text>
      <SwitchRow
        label="Show pictures"
        description="The primary picture of each collection and deck in the list of them"
        value={showPictures}
        onChange={(value) => {
          setShowPictures(value);
          saveShowPictures(value);
        }}
      />
      <Text accessibilityRole="header" style={styles.heading}>
        Card list
      </Text>
      <Text style={styles.text}>
        The names and numbers of all known cards. Refresh it when a newly released card is not
        recognized. Your collections are not affected.
      </Text>
      {saved !== undefined && <Text style={styles.detail}>{describe(saved)}</Text>}
      <Button
        label={isRefreshing ? 'Refreshing…' : 'Refresh card list'}
        onPress={() => void refresh()}
        disabled={isRefreshing}
      />
      {message && (
        <Text
          accessibilityLiveRegion="polite"
          style={[styles.text, status === 'failed' && styles.error]}
        >
          {message}
        </Text>
      )}
      <Text accessibilityRole="header" style={styles.heading}>
        Google Drive
      </Text>
      {isWindowsApp ? (
        <Text style={styles.text}>Google Drive is only available in the Android app.</Text>
      ) : (
        <>
          <Text style={styles.text}>
            Save your collections to Google Drive, or load them from it.
          </Text>
          <Button label="Open Google Drive" onPress={() => router.push('/drive')} />
        </>
      )}
    </ScrollView>
  );
}

function describe(saved: StoredCards | null): string {
  if (!saved) return 'Not downloaded yet';
  return `${formatCards(saved.cards.length)}, updated ${formatDate(saved.savedAt)}`;
}

const styles = StyleSheet.create({
  screen: { padding: 20, gap: 16 },
  heading: { color: '#ffffff', fontSize: 20, fontWeight: '600' },
  text: { color: '#b8c0cc', fontSize: 16 },
  detail: { color: '#ffb545', fontSize: 16 },
  error: { color: '#ff9a8a' },
});
