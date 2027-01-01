import { useState, type ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { looksLikeCardList } from '../collections/importCards.ts';
import { Button } from './Button';
import { TextField } from './TextField';

type Props = {
  initialName?: string;
  /** Names of the other collections, which can't be used again. */
  takenNames: string[];
  isDeck?: boolean;
  submitLabel: string;
  onSubmit: (name: string) => void;
  /** More about it, between the name and the button. */
  children?: ReactNode;
};

export function CollectionNameForm({
  initialName = '',
  takenNames,
  isDeck = false,
  submitLabel,
  onSubmit,
  children,
}: Props) {
  const [text, setText] = useState(initialName);
  const name = text.trim();
  const isTaken = takenNames.some((taken) => taken.toLowerCase() === name.toLowerCase());
  // The list is often still copied when an import asks for a name, so it is easily pasted here.
  const isCardList = looksLikeCardList(name);
  const isValid = name !== '' && !isTaken && !isCardList;

  function submit() {
    if (isValid) onSubmit(name);
  }

  return (
    <View style={styles.form}>
      <TextField
        accessibilityLabel={isDeck ? 'Deck name' : 'Collection name'}
        placeholder={`Name, for example ${isDeck ? 'Red Hybrid' : 'Box 1'}`}
        value={text}
        onChangeText={setText}
        onClear={() => setText('')}
        onSubmitEditing={submit}
        autoFocus
        maxLength={60}
      />
      {isTaken && (
        <Text style={styles.error}>You already have a collection or deck with this name.</Text>
      )}
      {isCardList && (
        <Text style={styles.error}>This is a card list. Please enter a name instead.</Text>
      )}
      {children}
      <Button label={submitLabel} onPress={submit} disabled={!isValid} />
    </View>
  );
}

const styles = StyleSheet.create({
  form: { padding: 20, gap: 16 },
  error: { color: '#ff9a8a', fontSize: 15 },
});
