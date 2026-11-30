import { forwardRef, useState } from "react";
import {
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  TextInputProps,
  View,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { authColors } from "./authTheme";

type Props = TextInputProps & {
  label: string;
  error?: string;
  hint?: string;
  /** true = input password dengan tombol tampil/sembunyi */
  secure?: boolean;
};

export const AuthField = forwardRef<TextInput, Props>(function AuthField(
  { label, error, hint, secure, onFocus, onBlur, ...rest },
  ref,
) {
  const [focused, setFocused] = useState(false);
  const [hidden, setHidden] = useState(true);

  return (
    <View style={styles.wrap}>
      <Text style={styles.label}>{label}</Text>
      <View
        style={[
          styles.box,
          focused && styles.boxFocused,
          !!error && styles.boxError,
        ]}
      >
        <TextInput
          ref={ref}
          {...rest}
          secureTextEntry={secure ? hidden : false}
          placeholderTextColor={authColors.placeholder}
          style={styles.input}
          onFocus={(e) => {
            setFocused(true);
            onFocus?.(e);
          }}
          onBlur={(e) => {
            setFocused(false);
            onBlur?.(e);
          }}
        />
        {secure && (
          <Pressable
            onPress={() => setHidden((h) => !h)}
            hitSlop={12}
            accessibilityRole="button"
            accessibilityLabel={
              hidden ? "Tampilkan password" : "Sembunyikan password"
            }
          >
            <Ionicons
              name={hidden ? "eye-off-outline" : "eye-outline"}
              size={20}
              color={authColors.placeholder}
            />
          </Pressable>
        )}
      </View>
      {error ? (
        <Text style={styles.error}>{error}</Text>
      ) : hint ? (
        <Text style={styles.hint}>{hint}</Text>
      ) : null}
    </View>
  );
});

const styles = StyleSheet.create({
  wrap: { marginBottom: 16 },
  label: {
    fontSize: 14,
    fontWeight: "500",
    color: authColors.text,
    marginBottom: 8,
  },
  box: {
    flexDirection: "row",
    alignItems: "center",
    height: 52,
    paddingHorizontal: 14,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: authColors.border,
    backgroundColor: authColors.surface,
  },
  boxFocused: { borderColor: authColors.primary },
  boxError: { borderColor: authColors.error },
  input: {
    flex: 1,
    fontSize: 15,
    color: authColors.text,
    paddingVertical: 0,
  },
  hint: { marginTop: 6, fontSize: 12, color: authColors.muted },
  error: { marginTop: 6, fontSize: 12, color: authColors.error },
});
