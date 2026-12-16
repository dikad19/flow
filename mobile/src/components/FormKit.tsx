import { MaterialCommunityIcons } from "@expo/vector-icons";
import { forwardRef, useState } from "react";
import {
  ActivityIndicator,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  TextInputProps,
  View,
} from "react-native";
import { space, useColors, useThemedStyles, type Colors } from "../lib/theme";

// Sama dengan /wallets/new: satu ukuran untuk semua field dan tombol
const R = 6;
const FIELD_H = 40;
const webNoOutline = Platform.select({
  web: { outlineStyle: "none" } as object,
});

type FieldProps = Omit<TextInputProps, "style" | "secureTextEntry"> & {
  label: string;
  error?: string | null;
  hint?: string;
  /** true = input password dengan tombol tampil/sembunyi */
  secure?: boolean;
  /** teks tetap di kiri input, mis. "@" atau "Rp" */
  prefix?: string;
};

/**
 * Field teks: label, kotak 40, border fokus primary, pesan error atau hint di bawah.
 * Menerima semua props TextInput (ref, onSubmitEditing, autoComplete, dll).
 */
export const InputField = forwardRef<TextInput, FieldProps>(function InputField(
  { label, error, hint, secure, prefix, multiline, onFocus, onBlur, ...rest },
  ref,
) {
  const colors = useColors();
  const styles = useThemedStyles(createStyles);
  const [focused, setFocused] = useState(false);
  const [hidden, setHidden] = useState(true);

  return (
    <View style={{ gap: 6 }}>
      <Text style={styles.label}>{label}</Text>
      <View
        style={[
          styles.box,
          multiline && styles.boxMulti,
          focused && { borderColor: colors.primary },
          !!error && { borderColor: colors.error },
        ]}
      >
        {prefix ? <Text style={styles.prefix}>{prefix}</Text> : null}
        <TextInput
          ref={ref}
          accessibilityLabel={label}
          placeholderTextColor={colors.muted}
          {...rest}
          multiline={multiline}
          secureTextEntry={secure ? hidden : false}
          style={[styles.input, multiline && styles.inputMulti]}
          onFocus={(e) => {
            setFocused(true);
            onFocus?.(e);
          }}
          onBlur={(e) => {
            setFocused(false);
            onBlur?.(e);
          }}
        />
        {secure ? (
          <Pressable
            onPress={() => setHidden((h) => !h)}
            hitSlop={12}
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

/** Tombol utama untuk footer `Screen`: tinggi 40, radius 6, font 14/500. */
export function SaveButton({
  title,
  onPress,
  loading,
  disabled,
}: {
  title: string;
  onPress: () => void;
  loading?: boolean;
  disabled?: boolean;
}) {
  const colors = useColors();
  const styles = useThemedStyles(createStyles);
  return (
    <Pressable
      onPress={onPress}
      disabled={loading || disabled}
      accessibilityRole="button"
      accessibilityState={{ disabled: !!disabled, busy: !!loading }}
      style={({ pressed }) => [
        styles.saveBtn,
        disabled && { opacity: 0.5 },
        (pressed || loading) && { opacity: 0.7 },
      ]}
    >
      {loading ? (
        <ActivityIndicator color={colors.onPrimary} />
      ) : (
        <Text style={styles.saveText}>{title}</Text>
      )}
    </Pressable>
  );
}

/** Di level module supaya useThemedStyles (useMemo) stabil. */
const createStyles = (c: Colors) =>
  StyleSheet.create({
    label: { fontSize: 14, fontWeight: "600", color: c.ink },
    box: {
      flexDirection: "row",
      alignItems: "center",
      gap: space.sm,
      minHeight: FIELD_H,
      paddingHorizontal: space.md,
      borderRadius: R,
      borderWidth: 1.5,
      borderColor: c.line,
      backgroundColor: c.surface,
      overflow: "hidden",
    },
    boxMulti: { alignItems: "flex-start" },
    prefix: { fontSize: 14, fontWeight: "500", color: c.muted },
    input: {
      flex: 1,
      minWidth: 0,
      fontSize: 14,
      color: c.ink,
      paddingVertical: 0,
      ...webNoOutline,
    },
    inputMulti: {
      minHeight: 72,
      paddingVertical: 10,
      textAlignVertical: "top",
    },
    error: { fontSize: 12, color: c.error },
    hint: { fontSize: 12, lineHeight: 17, color: c.muted },

    saveBtn: {
      minHeight: FIELD_H,
      borderRadius: R,
      backgroundColor: c.primary,
      alignItems: "center",
      justifyContent: "center",
      paddingHorizontal: space.md,
    },
    saveText: { fontSize: 14, fontWeight: "500", color: c.onPrimary },
  });
