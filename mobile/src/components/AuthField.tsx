import { forwardRef, useState } from "react";
import {
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  TextInputProps,
  View,
} from "react-native";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { useColors, useThemedStyles, type Colors } from "../lib/theme";
import { useResolvedScheme } from "../lib/themeMode";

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
  const c = useColors();
  const scheme = useResolvedScheme();
  const styles = useThemedStyles(createStyles);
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
          onFocus={(e) => {
            setFocused(true);
            onFocus?.(e);
          }}
          onBlur={(e) => {
            setFocused(false);
            onBlur?.(e);
          }}
          secureTextEntry={secure ? hidden : false}
          placeholderTextColor={c.placeholder}
          keyboardAppearance={scheme}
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
            <MaterialCommunityIcons
              name={hidden ? "eye-off-outline" : "eye-outline"}
              size={18}
              color={c.placeholder}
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

/** Didefinisikan di level module supaya useThemedStyles (useMemo) stabil. */
const createStyles = (c: Colors) =>
  StyleSheet.create({
    wrap: { marginBottom: 14 },
    label: {
      fontSize: 14,
      fontWeight: "600",
      color: c.ink,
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
      borderColor: c.line,
      backgroundColor: c.surface,
    },
    inputWeb: {
      // hilangkan outline bawaan browser saat fokus
      outlineStyle: "none",
      outlineWidth: 0,
    } as any,
    boxFocused: { borderColor: c.primary },
    boxError: { borderColor: c.error },
    input: {
      flex: 1,
      minWidth: 0,
      fontSize: 14,
      color: c.ink,
      paddingVertical: 0,
    },
    hint: { marginTop: 6, fontSize: 12, color: c.muted },
    error: { marginTop: 6, fontSize: 12, color: c.error },
  });
