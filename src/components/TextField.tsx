import { StyleSheet, TextInput, type TextInputProps } from 'react-native';

type Props = TextInputProps & { accessibilityLabel: string };

export function TextField(props: Props) {
  return (
    <TextInput
      autoCorrect={false}
      placeholderTextColor="#b8c0cc"
      selectionColor="#ffb545"
      {...props}
      style={styles.input}
    />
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
});
