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

// Sama dengan /wallets/new
const R = 6;

type Props = Omit<TextInputProps, "secureTextEntry" | "style"> & {
  label: string;
  error?: string | null;
  hint?: string;
  secure?: boolean;
};

const webReset: any = Platform.OS === "web" ? { outlineStyle: "none" } : null;

export const TextField = forwardRef<TextInput, Props>(function TextField(
  { label, error, hint, secure, onFocus, onBlur, ...rest },
  ref,
) {
  const colors = useColors();
  const styles = useThemedStyles(makeStyles);
  const [focused, setFocused] = useState(false);
  const [hidden, setHidden] = useState(!!secure);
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
          style={[styles.input, webReset]}
          placeholderTextColor={colors.placeholder}
          secureTextEntry={hidden}
          accessibilityLabel={label}
          onFocus={(e) => {
            setFocused(true);
            onFocus?.(e);
          }}
          onBlur={(e) => {
            setFocused(false);
            onBlur?.(e);
          }}
          {...rest}
        />
        {secure ? (
          <Pressable
            onPress={() => setHidden((h) => !h)}
            hitSlop={10}
            accessibilityRole="button"
            accessibilityLabel={
              hidden ? "Tampilkan password" : "Sembunyikan password"
            }
          >
            <MaterialCommunityIcons
              name={hidden ? "eye-outline" : "eye-off-outline"}
              size={18}
              color={colors.muted}
            />
          </Pressable>
        ) : null}
      </View>
      {error ? (
        <Text style={styles.error} accessibilityLiveRegion="polite">
          {error}
        </Text>
      ) : hint ? (
        <Text style={styles.hint}>{hint}</Text>
      ) : null}
    </View>
  );
});

export function FormError({ message }: { message?: string | null }) {
  const colors = useColors();
  const styles = useThemedStyles(makeStyles);
  if (!message) return null;
  return (
    <View style={styles.formError} accessibilityRole="alert">
      <MaterialCommunityIcons
        name="alert-circle-outline"
        size={16}
        color={colors.error}
      />
      <Text style={styles.formErrorText}>{message}</Text>
    </View>
  );
}

const makeStyles = (colors: Colors) =>
  StyleSheet.create({
    wrap: { marginBottom: 14 },
    label: {
      fontSize: 14,
      fontWeight: "600",
      color: colors.ink,
      marginBottom: 6,
    },
    box: {
      flexDirection: "row",
      alignItems: "center",
      gap: 8,
      minHeight: 40,
      borderWidth: 1.5,
      borderColor: colors.line,
      borderRadius: R,
      backgroundColor: colors.surface,
      paddingHorizontal: 12,
    },
    boxFocused: { borderColor: colors.primary },
    boxError: { borderColor: colors.error },
    input: {
      flex: 1,
      minWidth: 0,
      fontSize: 14,
      color: colors.ink,
      paddingVertical: 0,
    },
    error: { fontSize: 12, lineHeight: 17, color: colors.error, marginTop: 6 },
    hint: { fontSize: 12, lineHeight: 17, color: colors.muted, marginTop: 6 },
    formError: {
      flexDirection: "row",
      alignItems: "center",
      gap: 8,
      backgroundColor: colors.errorBg,
      borderWidth: 1,
      borderColor: colors.errorLine,
      borderRadius: R,
      padding: 10,
      marginBottom: 14,
    },
    formErrorText: {
      flex: 1,
      fontSize: 13,
      lineHeight: 18,
      color: colors.error,
    },
  });
