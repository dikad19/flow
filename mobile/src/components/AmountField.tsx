import { useState } from "react";
import {
  StyleSheet,
  Text,
  TextInput,
  TextInputProps,
  View,
} from "react-native";
import { authColors } from "./authTheme";

// Sama dengan /wallets/new
const R = 6;

type Props = Omit<TextInputProps, "style"> & {
  label: string;
  error?: string;
  prefix?: string;
};

/** Input nominal. Format ribuan diatur oleh pemanggil lewat `value`. */
export function AmountField({
  label,
  error,
  prefix = "Rp",
  onFocus,
  onBlur,
  ...rest
}: Props) {
  const [focused, setFocused] = useState(false);

  return (
    <View style={s.wrap}>
      <Text style={s.label}>{label}</Text>
      <View style={[s.box, focused && s.boxFocused, !!error && s.boxError]}>
        <Text style={s.prefix}>{prefix}</Text>
        <TextInput
          {...rest}
          placeholderTextColor={authColors.placeholder}
          style={s.input}
          accessibilityLabel={label}
          onFocus={(e) => {
            setFocused(true);
            onFocus?.(e);
          }}
          onBlur={(e) => {
            setFocused(false);
            onBlur?.(e);
          }}
        />
      </View>
      {error ? <Text style={s.error}>{error}</Text> : null}
    </View>
  );
}

const s = StyleSheet.create({
  wrap: { gap: 6 },
  label: { fontSize: 14, fontWeight: "600", color: authColors.text },
  box: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    minHeight: 48,
    paddingHorizontal: 12,
    borderRadius: R,
    borderWidth: 1.5,
    borderColor: authColors.border,
    backgroundColor: authColors.surface,
  },
  boxFocused: { borderColor: authColors.primary },
  boxError: { borderColor: authColors.error },
  prefix: { fontSize: 16, fontWeight: "500", color: authColors.muted },
  input: {
    flex: 1,
    minWidth: 0,
    fontSize: 20,
    fontWeight: "700",
    letterSpacing: -0.3,
    color: authColors.text,
    paddingVertical: 0,
  },
  error: { fontSize: 12, color: authColors.error },
});
