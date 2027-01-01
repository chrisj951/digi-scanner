import { useState } from 'react';
import {
  FlatList,
  Keyboard,
  KeyboardAvoidingView,
  Modal,
  StyleSheet,
  Switch,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import type { CardCatalog } from '../cards/CardCatalog.ts';
import {
  FIELD_LABELS,
  type Comparison,
  type Condition,
  type ConditionField,
} from '../cards/cardFilter.ts';
import { CARD_COLORS, CARD_TYPES } from '../cards/types.ts';
import { Button } from './Button';
import { ChoiceChips } from './ChoiceChips';
import { HeaderButton } from './HeaderButton';
import { TextField } from './TextField';
import { useKeyboardVisible } from './useKeyboardVisible.ts';

type Props = {
  catalog: CardCatalog;
  onPick: (condition: Condition) => void;
  onClose: () => void;
};

const FIELDS = Object.entries(FIELD_LABELS).map(([value, label]) => ({
  value: value as ConditionField,
  label,
}));

const LEVELS = ['0', '1', '2', '3', '4', '5', '6', '7'];

const toOptions = <T extends string>(values: readonly T[]) =>
  values.map((value) => ({ value, label: value }));

/** Covers the screen to choose what cards have to be or have, or must not. */
export function ConditionPicker({ catalog, onPick, onClose }: Props) {
  const insets = useSafeAreaInsets();
  const isTyping = useKeyboardVisible();
  const [field, setField] = useState<ConditionField>('color');
  const [isNegated, setIsNegated] = useState(false);
  const pick = (condition: Condition) => onPick({ ...condition, isNegated });

  function renderValue() {
    switch (field) {
      case 'color':
        return (
          <ChoiceChips
            options={toOptions(CARD_COLORS)}
            onSelect={(value) => pick({ field, value })}
          />
        );
      case 'type':
        return (
          <ChoiceChips
            options={toOptions(CARD_TYPES)}
            onSelect={(value) => pick({ field, value })}
          />
        );
      case 'trait':
        return (
          <NamePicker
            key={field}
            label="Find a trait"
            names={catalog.traits}
            onPick={(value) => pick({ field, value })}
            onPickPart={(value) => pick({ field, value, isPartial: true })}
          />
        );
      case 'native':
        return (
          <NamePicker
            key={field}
            label="Find a native effect"
            names={catalog.nativeKeywords}
            onPick={(value) => pick({ field, value })}
          />
        );
      case 'keyword':
        return (
          <NamePicker
            key={field}
            label="Find a keyword"
            names={catalog.keywords}
            onPick={(value) => pick({ field, value })}
          />
        );
      case 'level':
        return (
          <ChoiceChips
            options={toOptions(LEVELS)}
            onSelect={(value) => pick({ field, value: Number(value) })}
          />
        );
      case 'dp':
        return (
          <NumberCondition
            key={field}
            label="DP"
            placeholder="For example 5000"
            maxLength={6}
            onSubmit={(comparison, value) => pick({ field, comparison, value })}
          />
        );
      case 'cost':
        return (
          <NumberCondition
            key={field}
            label="Cost"
            placeholder="For example 5"
            maxLength={2}
            onSubmit={(comparison, value) => pick({ field, comparison, value })}
          />
        );
      case 'name':
        return (
          <TextCondition
            key={field}
            label="Part of the name"
            placeholder="For example Greymon"
            onSubmit={(value) => pick({ field, value })}
          />
        );
      case 'text':
        return (
          <TextCondition
            key={field}
            label="Part of the text"
            placeholder="For example gain 1 memory"
            onSubmit={(value) => pick({ field, value })}
          />
        );
      case 'set':
        return (
          <NamePicker
            key={field}
            label="Find a set number"
            names={catalog.sets}
            onPick={(value) => pick({ field, value })}
          />
        );
    }
  }

  return (
    <Modal animationType="slide" onRequestClose={onClose} statusBarTranslucent>
      <KeyboardAvoidingView behavior="padding" style={styles.screen}>
        <View
          style={[
            styles.content,
            // The keyboard already covers the edge of the screen.
            { paddingTop: insets.top, paddingBottom: isTyping ? 0 : insets.bottom },
          ]}
        >
          <View style={styles.header}>
            <Text accessibilityRole="header" numberOfLines={1} style={styles.title}>
              {isTyping ? `${isNegated ? 'NOT ' : ''}${FIELD_LABELS[field]}` : 'Add a filter'}
            </Text>
            {isTyping && <HeaderButton label="All filters" onPress={Keyboard.dismiss} />}
            <HeaderButton label="Cancel" onPress={onClose} />
          </View>
          {/* Makes room for what is being typed, and for the names that it finds. */}
          {!isTyping && (
            <>
              <View style={styles.negation}>
                <Text style={styles.negationLabel}>NOT: only cards without this</Text>
                <Switch
                  accessibilityLabel="NOT: only cards without this"
                  value={isNegated}
                  onValueChange={setIsNegated}
                  trackColor={{ true: '#ffb545' }}
                  thumbColor="#ffffff"
                />
              </View>
              <ChoiceChips options={FIELDS} selected={field} onSelect={setField} />
            </>
          )}
          <View style={[styles.value, !isTyping && styles.divided]}>{renderValue()}</View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

type NamePickerProps = {
  label: string;
  names: string[];
  onPick: (name: string) => void;
  /** Offers to pick the typed text itself, for all names that contain it. */
  onPickPart?: (part: string) => void;
};

/** Picks one of many names, which can be narrowed down by typing. */
function NamePicker({ label, names, onPick, onPickPart }: NamePickerProps) {
  const [query, setQuery] = useState('');
  const part = query.trim();
  const found = names.filter((name) => name.toLowerCase().includes(part.toLowerCase()));
  return (
    <>
      <TextField
        accessibilityLabel={label}
        placeholder={label}
        value={query}
        onChangeText={setQuery}
      />
      {onPickPart && part !== '' && found.length > 0 && (
        <Button label={`All containing “${part}”`} onPress={() => onPickPart(part)} />
      )}
      <FlatList
        style={styles.names}
        data={found}
        keyExtractor={(name) => name}
        keyboardShouldPersistTaps="handled"
        ListEmptyComponent={<Text style={styles.hint}>There is none with this name.</Text>}
        renderItem={({ item: name }) => (
          <TouchableOpacity
            accessibilityRole="button"
            onPress={() => onPick(name)}
            style={styles.name}
          >
            <Text style={styles.nameText}>{name}</Text>
          </TouchableOpacity>
        )}
      />
    </>
  );
}

type TextConditionProps = { label: string; placeholder: string; onSubmit: (text: string) => void };

function TextCondition({ label, placeholder, onSubmit }: TextConditionProps) {
  const [text, setText] = useState('');
  const value = text.trim();
  // Without a letter or digit, there is nothing to look for.
  const isValid = /[\p{L}\p{N}]/u.test(value);
  const submit = () => {
    if (isValid) onSubmit(value);
  };
  return (
    <>
      <TextField
        accessibilityLabel={label}
        placeholder={placeholder}
        value={text}
        onChangeText={setText}
        onSubmitEditing={submit}
        autoFocus
      />
      <Button label="Add" onPress={submit} disabled={!isValid} />
    </>
  );
}

const COMPARISONS: Comparison[] = ['exactly', 'at least', 'at most'];

type NumberConditionProps = {
  label: string;
  placeholder: string;
  maxLength: number;
  onSubmit: (comparison: Comparison, value: number) => void;
};

function NumberCondition({ label, placeholder, maxLength, onSubmit }: NumberConditionProps) {
  const [comparison, setComparison] = useState<Comparison>('exactly');
  const [text, setText] = useState('');
  return (
    <>
      <ChoiceChips
        options={toOptions(COMPARISONS)}
        selected={comparison}
        onSelect={setComparison}
      />
      <TextField
        accessibilityLabel={label}
        placeholder={placeholder}
        value={text}
        onChangeText={(typed) => setText(typed.replace(/\D/g, ''))}
        keyboardType="number-pad"
        maxLength={maxLength}
        autoFocus
      />
      <Button
        label="Add"
        onPress={() => onSubmit(comparison, Number(text))}
        disabled={text === ''}
      />
    </>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#10141c' },
  content: { flex: 1, paddingHorizontal: 20 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 8,
  },
  title: { flex: 1, color: '#ffffff', fontSize: 20, fontWeight: '600' },
  negation: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    minHeight: 48,
    marginBottom: 8,
  },
  negationLabel: { flexShrink: 1, color: '#ffffff', fontSize: 16 },
  value: { flex: 1, gap: 16 },
  divided: {
    marginTop: 16,
    paddingTop: 16,
    borderTopWidth: 1,
    borderTopColor: '#2a3242',
  },
  names: { flex: 1 },
  name: {
    minHeight: 48,
    justifyContent: 'center',
    borderBottomWidth: 1,
    borderBottomColor: '#2a3242',
  },
  nameText: { color: '#ffffff', fontSize: 18 },
  hint: { color: '#b8c0cc', fontSize: 16 },
});
