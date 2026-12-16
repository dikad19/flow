import { StyleSheet, Text, View } from "react-native";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { AuthButton } from "./AuthButton";
import { authColors } from "./authTheme";

type Props = {
  icon: keyof typeof MaterialCommunityIcons.glyphMap;
  title: string;
  body?: string;
  action?: {
    label: string;
    onPress: () => void;
    variant?: "primary" | "ghost";
  };
};

/** Tampilan untuk daftar kosong atau gagal memuat: ikon, penjelasan, dan satu aksi jelas. */
export function StateMessage({ icon, title, body, action }: Props) {
  return (
    <View style={s.wrap}>
      <View style={s.iconWrap}>
        <MaterialCommunityIcons name={icon} size={32} color={authColors.primary} />
      </View>
      <Text style={s.title}>{title}</Text>
      {body ? <Text style={s.body}>{body}</Text> : null}
      {action ? (
        <View style={s.action}>
          <AuthButton
            title={action.label}
            onPress={action.onPress}
            variant={action.variant}
          />
        </View>
      ) : null}
    </View>
  );
}

const s = StyleSheet.create({
  wrap: {
    alignItems: "center",
    paddingVertical: 40,
    paddingHorizontal: 16,
  },
  iconWrap: {
    width: 72,
    height: 72,
    borderRadius: 24,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: authColors.primarySoft,
    marginBottom: 20,
  },
  title: {
    fontSize: 18,
    fontWeight: "700",
    color: authColors.text,
    textAlign: "center",
  },
  body: {
    marginTop: 8,
    maxWidth: 280,
    fontSize: 14,
    lineHeight: 20,
    color: authColors.muted,
    textAlign: "center",
  },
  action: { width: "100%", maxWidth: 260, marginTop: 24 },
});
