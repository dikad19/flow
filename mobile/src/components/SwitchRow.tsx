import { StyleSheet, Switch, Text, View } from "react-native";
import { authColors } from "./authTheme";

// Sama dengan /wallets/new
const R = 6;

type Props = {
  title: string;
  description?: string;
  value: boolean;
  onValueChange: (value: boolean) => void;
};

export function SwitchRow({ title, description, value, onValueChange }: Props) {
  return (
    <View style={s.row}>
      <View style={s.texts}>
        <Text style={s.title}>{title}</Text>
        {description ? <Text style={s.desc}>{description}</Text> : null}
      </View>
      <Switch
        value={value}
        onValueChange={onValueChange}
        trackColor={{ false: authColors.border, true: authColors.primary }}
        thumbColor="#FFFFFF"
        ios_backgroundColor={authColors.border}
        accessibilityLabel={title}
      />
    </View>
  );
}

const s = StyleSheet.create({
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    padding: 12,
    borderRadius: R,
    borderWidth: 1,
    borderColor: authColors.border,
    backgroundColor: authColors.surface,
  },
  texts: { flex: 1 },
  title: { fontSize: 14, fontWeight: "600", color: authColors.text },
  desc: { marginTop: 2, fontSize: 12, lineHeight: 16, color: authColors.muted },
});
