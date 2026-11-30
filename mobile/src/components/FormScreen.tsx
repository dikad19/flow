import { ReactNode } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { KeyboardAwareScrollView } from "react-native-keyboard-controller";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { authColors } from "./authTheme";

type Props = {
  title: string;
  subtitle?: string;
  /** tampilkan tombol tutup (X) di kanan atas kalau ada */
  onClose?: () => void;
  children: ReactNode;
};

/** Layout standar untuk layar form/pengisian data. */
export function FormScreen({ title, subtitle, onClose, children }: Props) {
  const insets = useSafeAreaInsets();

  return (
    <View style={s.root}>
      <KeyboardAwareScrollView
        bottomOffset={24}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[
          s.content,
          { paddingTop: insets.top + 16, paddingBottom: insets.bottom + 32 },
        ]}
      >
        <View style={s.header}>
          <View style={s.titles}>
            <Text style={s.title}>{title}</Text>
            {subtitle ? <Text style={s.subtitle}>{subtitle}</Text> : null}
          </View>
          {onClose && (
            <Pressable
              onPress={onClose}
              style={s.close}
              hitSlop={8}
              accessibilityRole="button"
              accessibilityLabel="Tutup"
            >
              <Ionicons name="close" size={20} color={authColors.text} />
            </Pressable>
          )}
        </View>

        <View style={s.body}>{children}</View>
      </KeyboardAwareScrollView>
    </View>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: authColors.surface },
  content: { flexGrow: 1, paddingHorizontal: 24 },

  header: {
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
    gap: 16,
    marginBottom: 24,
  },
  titles: { flex: 1 },
  title: {
    fontSize: 28,
    lineHeight: 34,
    fontWeight: "800",
    letterSpacing: -0.5,
    color: authColors.text,
  },
  subtitle: {
    marginTop: 4,
    fontSize: 14,
    color: authColors.muted,
  },
  close: {
    width: 40,
    height: 40,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: authColors.border,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: authColors.surface,
  },

  body: { gap: 20 },
});
