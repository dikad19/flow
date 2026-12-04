import { useEffect, useRef } from "react";
import { Animated, Pressable, StyleSheet, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import {
  AVATAR_KEYS,
  AVATARS_BY_GENDER,
  SECRET_AVATARS,
  type Gender,
} from "../lib/avatars";
import { Avatar } from "./Avatar";
import { authColors } from "./authTheme";

type Props = {
  value: string;
  onChange: (key: string) => void;
  /** nama/username untuk inisial pada preview */
  name?: string;
  /** kalau diisi, hanya avatar untuk gender ini yang ditampilkan */
  gender?: Gender | null;
  /** level user saat ini; menentukan avatar secret mana yang terbuka (default 1) */
  level?: number;
};

/** Preview avatar besar di atas, grid pilihan di bawahnya. */
export function AvatarChooser({
  value,
  onChange,
  name,
  gender,
  level = 1,
}: Props) {
  const keys = gender ? AVATARS_BY_GENDER[gender] : AVATAR_KEYS;

  const pop = useRef(new Animated.Value(1)).current;
  const first = useRef(true);

  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    pop.setValue(0.9);
    Animated.spring(pop, {
      toValue: 1,
      friction: 5,
      tension: 120,
      useNativeDriver: true,
    }).start();
  }, [value, pop]);

  return (
    <View>
      <View style={s.preview}>
        <Animated.View style={{ transform: [{ scale: pop }] }}>
          <Avatar avatarKey={value} name={name} size={140} />
        </Animated.View>
      </View>

      <View style={s.grid} accessibilityRole="radiogroup">
        {keys.map((key) => (
          <Option
            key={key}
            avatarKey={key}
            selected={key === value}
            onPress={() => onChange(key)}
          />
        ))}

        {SECRET_AVATARS.map(({ key, level: need }) => (
          <Option
            key={key}
            avatarKey={key}
            selected={key === value}
            lockedLevel={level < need ? need : undefined}
            onPress={() => onChange(key)}
          />
        ))}
      </View>
    </View>
  );
}

function Option({
  avatarKey,
  selected,
  lockedLevel,
  onPress,
}: {
  avatarKey: string;
  selected: boolean;
  lockedLevel?: number;
  onPress: () => void;
}) {
  const locked = lockedLevel !== undefined;
  return (
    <Pressable
      onPress={locked ? undefined : onPress}
      hitSlop={4}
      accessibilityRole="radio"
      accessibilityState={{ selected, disabled: locked }}
      accessibilityLabel={
        locked ? `Terbuka di level ${lockedLevel}` : undefined
      }
    >
      <View style={[s.option, selected && s.optionOn]}>
        <View style={locked && s.lockedImg}>
          <Avatar avatarKey={avatarKey} size={56} />
        </View>

        {locked && (
          <View style={s.lockOverlay} pointerEvents="none">
            <Ionicons name="lock-closed" size={16} color="#FFFFFF" />
            <Text style={s.lockText}>Lv {lockedLevel}</Text>
          </View>
        )}

        {selected && !locked && (
          <View style={s.check}>
            <Ionicons name="checkmark" size={12} color="#FFFFFF" />
          </View>
        )}
      </View>
    </Pressable>
  );
}

const s = StyleSheet.create({
  preview: { alignItems: "center", marginBottom: 25 },
  grid: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "center",
    gap: 12,
  },
  option: {
    padding: 3,
    borderRadius: 999,
    borderWidth: 2,
    borderColor: "transparent",
  },
  optionOn: { borderColor: authColors.primary },
  lockedImg: { opacity: 0.35 },
  lockOverlay: {
    position: "absolute",
    top: 3,
    left: 3,
    width: 56,
    height: 56,
    borderRadius: 28,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(26,8,14,0.55)",
  },
  lockText: { color: "#FFFFFF", fontSize: 10, fontWeight: "700", marginTop: 1 },
  check: {
    position: "absolute",
    right: -2,
    bottom: -2,
    width: 20,
    height: 20,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: authColors.primary,
    borderWidth: 2,
    borderColor: authColors.surface,
  },
});
