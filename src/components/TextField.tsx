import {
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
  type TextInputProps,
} from 'react-native';

type Props = TextInputProps & {
  accessibilityLabel: string;
  /** Shows an × while there is text, which calls this. */
  onClear?: () => void;
};

export function TextField({ onClear, ...props }: Props) {
  return (
    <View>
      <TextInput
        autoCorrect={false}
        placeholderTextColor="#b8c0cc"
        selectionColor="#ffb545"
        {...props}
        style={[styles.input, onClear && styles.clearable]}
      />
      {onClear && props.value !== '' && (
        <TouchableOpacity
          accessibilityRole="button"
          accessibilityLabel={`Clear ${props.accessibilityLabel.toLowerCase()}`}
          onPress={onClear}
          style={styles.clear}
        >
          <Text style={styles.symbol}>×</Text>
        </TouchableOpacity>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  input: {
    minHeight: 48,
    paddingHorizontal: 16,
    borderWidth: 1,
    borderColor: '#4a5468',
    borderRadius: 8,
    color: '#ffffff',
    fontSize: 16,
  },
  // Keeps long text from running under the ×.
  clearable: { paddingRight: 48 },
  clear: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    width: 48,
    alignItems: 'center',
    justifyContent: 'center',
  },
  symbol: { color: '#b8c0cc', fontSize: 28, lineHeight: 32 },
});
