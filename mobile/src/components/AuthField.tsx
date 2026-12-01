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
import { Platform } from "react-native";
// Sama dengan /wallets/new
const R = 6;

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
          accessibilityLabel={label}
          {...rest}
          secureTextEntry={secure ? hidden : false}
          placeholderTextColor={authColors.placeholder}
          style={[styles.input, Platform.OS === "web" && styles.inputWeb]}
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
              size={18}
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
  wrap: { marginBottom: 14 },
  label: {
    fontSize: 14,
    fontWeight: "600",
    color: authColors.text,
    marginBottom: 6,
  },

  box: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    minHeight: 40,
    paddingHorizontal: 12,
    borderRadius: R,
    borderWidth: 1.5,
    borderColor: authColors.border,
    backgroundColor: authColors.surface,
  },
  inputWeb: {
    // hilangkan outline bawaan browser saat fokus
    outlineStyle: "none",
    outlineWidth: 0,
  } as any,
  boxFocused: { borderColor: authColors.primary },
  boxError: { borderColor: authColors.error },
  input: {
    flex: 1,
    minWidth: 0,
    fontSize: 14,
    color: authColors.text,
    paddingVertical: 0,
  },
  hint: { marginTop: 6, fontSize: 12, color: authColors.muted },
  error: { marginTop: 6, fontSize: 12, color: authColors.error },
});
