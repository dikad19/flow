import { useEffect, useRef } from "react";
import { Animated, Pressable, StyleSheet, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { AVATAR_KEYS, AVATARS_BY_GENDER, type Gender } from "../lib/avatars";
import { Avatar } from "./Avatar";
import { authColors } from "./authTheme";

type Props = {
  value: string;
  onChange: (key: string) => void;
  /** nama/username untuk inisial pada preview */
  name?: string;
  /** kalau diisi, hanya avatar untuk gender ini yang ditampilkan */
  gender?: Gender | null;
};

/** Preview avatar besar di atas, grid pilihan di bawahnya. */
export function AvatarChooser({ value, onChange, name, gender }: Props) {
  const keys = gender ? AVATARS_BY_GENDER[gender] : AVATAR_KEYS;

  // "pop" kecil pada preview setiap ganti avatar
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
        {keys.map((key) => {
          const selected = key === value;
          return (
            <Pressable
              key={key}
              onPress={() => onChange(key)}
              hitSlop={4}
              accessibilityRole="radio"
              accessibilityState={{ selected }}
            >
              <View style={[s.option, selected && s.optionOn]}>
                <Avatar avatarKey={key} size={56} />
                {selected && (
                  <View style={s.check}>
                    <Ionicons name="checkmark" size={12} color="#FFFFFF" />
                  </View>
                )}
              </View>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  preview: { alignItems: "center", marginBottom: 20 },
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
