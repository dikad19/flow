import { useState } from "react";
import {
  StyleSheet,
  Text,
  TextInput,
  TextInputProps,
  View,
} from "react-native";
import { authColors } from "./authTheme";

type Props = Omit<TextInputProps, "style"> & {
  label: string;
  error?: string;
  prefix?: string;
};

/** Input nominal besar. Format ribuan diatur oleh pemanggil lewat `value`. */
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
  wrap: { gap: 8 },
  label: { fontSize: 14, fontWeight: "500", color: authColors.text },
  box: {
    flexDirection: "row",
    alignItems: "center",
    height: 72,
    paddingHorizontal: 16,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: authColors.border,
    backgroundColor: authColors.surface,
  },
  boxFocused: { borderColor: authColors.primary },
  boxError: { borderColor: authColors.error },
  prefix: {
    marginRight: 10,
    fontSize: 18,
    fontWeight: "600",
    color: authColors.muted,
  },
  input: {
    flex: 1,
    fontSize: 32,
    fontWeight: "800",
    letterSpacing: -0.5,
    color: authColors.text,
    paddingVertical: 0,
  },
  error: { fontSize: 12, color: authColors.error },
});
