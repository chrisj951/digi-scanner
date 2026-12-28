import { useRouter } from 'expo-router';
import { Alert, FlatList, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button } from '../components/Button';
import { ScanRow } from '../components/ScanRow';
import { useScanSession } from '../session/ScanSessionProvider';

/** Lists every card of this session in the order they were scanned, like the physical stack. */
export function ScannedCardsScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { session, dispatch } = useScanSession();
  const total = session.scans.length;

  function confirmNewSession() {
    Alert.alert('Start a new session?', 'This clears the list of scanned cards.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Clear list',
        style: 'destructive',
        onPress: () => {
          dispatch({ type: 'cleared' });
          router.back();
        },
      },
    ]);
  }

  return (
    <View style={styles.screen} testID="scanned-cards">
      <FlatList
        data={session.scans}
        keyExtractor={({ id }) => String(id)}
        contentContainerStyle={styles.list}
        ItemSeparatorComponent={Separator}
        ListHeaderComponent={
          <Text style={styles.total}>{total === 1 ? '1 card' : `${total} cards`}</Text>
        }
        ListEmptyComponent={<Text style={styles.empty}>No cards scanned yet.</Text>}
        renderItem={({ item: { id, card }, index }) => (
          <ScanRow
            position={index + 1}
            card={card}
            onRemove={() => dispatch({ type: 'removed', id })}
          />
        )}
      />
      <View style={[styles.actions, { paddingBottom: insets.bottom + 16 }]}>
        <Button
          label="New session"
          variant="secondary"
          disabled={total === 0}
          onPress={confirmNewSession}
        />
        <Button label="Keep scanning" onPress={() => router.back()} />
      </View>
    </View>
  );
}

function Separator() {
  return <View style={styles.separator} />;
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  list: { padding: 20 },
  total: { color: '#b8c0cc', fontSize: 16, marginBottom: 16 },
  empty: { color: '#ffffff', fontSize: 16 },
  separator: { height: 1, backgroundColor: '#2a3242' },
  actions: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    padding: 16,
    borderTopWidth: 1,
    borderTopColor: '#2a3242',
  },
});
