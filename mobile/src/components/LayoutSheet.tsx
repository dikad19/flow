import { MaterialCommunityIcons } from "@expo/vector-icons";
import {
  Pressable,
  ScrollView,
  Switch,
  Text,
  useWindowDimensions,
  View,
} from "react-native";
import { useTranslation } from "react-i18next";
import { useColors } from "../lib/theme";
import type { ToggleId, useDashboardLayout } from "../lib/useDashboardLayout";
import { BottomSheet } from "./BottomSheet";

export function LayoutSheet({
  visible,
  onClose,
  layout,
}: {
  visible: boolean;
  onClose: () => void;
  layout: ReturnType<typeof useDashboardLayout>;
}) {
  const { t } = useTranslation();
  const c = useColors();
  const { height } = useWindowDimensions();
  const ids: ToggleId[] = ["spaces", ...layout.order];

  return (
    <BottomSheet visible={visible} onClose={onClose} title={t("layout.title")}>
      <ScrollView style={{ maxHeight: height * 0.55 }}>
        {ids.map((id) => (
          <View
            key={id}
            style={{
              flexDirection: "row",
              alignItems: "center",
              gap: 8,
              minHeight: 44,
            }}
          >
            <Text style={{ flex: 1, fontSize: 13, color: c.ink }}>
              {t(`layout.${id}`)}
            </Text>
            {id !== "spaces"
              ? ([-1, 1] as const).map((step) => (
                  <Pressable
                    key={step}
                    hitSlop={6}
                    onPress={() => layout.move(id, step)}
                    accessibilityRole="button"
                    accessibilityLabel={t(
                      step < 0 ? "layout.up" : "layout.down",
                    )}
                  >
                    <MaterialCommunityIcons
                      name={step < 0 ? "chevron-up" : "chevron-down"}
                      size={22}
                      color={c.muted}
                    />
                  </Pressable>
                ))
              : null}
            <Switch
              value={layout.isOn(id)}
              onValueChange={() => layout.toggle(id)}
              trackColor={{ false: c.line, true: c.primary }}
              thumbColor="#FFFFFF"
              {...{ activeThumbColor: "#FFFFFF" }}
            />
          </View>
        ))}
      </ScrollView>
      <Pressable
        onPress={layout.reset}
        style={{ alignSelf: "center", padding: 10 }}
      >
        <Text style={{ fontSize: 12, color: c.primary }}>
          {t("layout.reset")}
        </Text>
      </Pressable>
    </BottomSheet>
  );
}
