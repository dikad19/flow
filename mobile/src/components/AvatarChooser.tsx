import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Animated, Pressable, StyleSheet, Text, View } from "react-native";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { useTranslation } from "react-i18next";
import {
  AVATAR_KEYS,
  AVATARS_BY_GENDER,
  SECRET_AVATARS,
  type Gender,
} from "../lib/avatars";
import { useColors, useThemedStyles, type Colors } from "../lib/theme";
import { Avatar } from "./Avatar";
import { useToast } from "./Toast";
import { AvatarFrame } from "./AvatarFrame";

type Props = {
  value: string;
  onChange: (key: string) => void;
  name?: string;
  gender?: Gender | null;
  level?: number;
};

type Tab = "regular" | "secret";

const COLUMNS = 4;
const OPTION_SIZE = 60;

export function AvatarChooser({
  value,
  onChange,
  name,
  gender,
  level = 1,
}: Props) {
  const { t } = useTranslation();
  const s = useThemedStyles(makeStyles);
  const { show, hide } = useToast();
  const keys = gender ? AVATARS_BY_GENDER[gender] : AVATAR_KEYS;

  const secret = useMemo(
    () => SECRET_AVATARS.map(({ key, level: need }) => ({ key, need })),
    [],
  );
  const unlocked = secret.filter((i) => level >= i.need).length;
  const hasSecret = secret.length > 0;

  // Buka tab yang berisi avatar terpilih saat ini
  const [tab, setTab] = useState<Tab>(() =>
    SECRET_AVATARS.some((a) => a.key === value) ? "secret" : "regular",
  );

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

  const showToast = useCallback(
    (need: number) =>
      show(t("onboardingAvatar.lockedToast", { need, level }), {
        icon: "lock",
      }),
    [show, level, t],
  );

  const changeTab = (next: Tab) => {
    hide();
    setTab(next);
  };

  const items =
    tab === "secret"
      ? secret
      : keys.map((key) => ({ key, need: undefined as number | undefined }));

  return (
    <View>
      <View style={s.preview}>
        <Animated.View style={{ transform: [{ scale: pop }] }}>
          <AvatarFrame size={140}>
            <Avatar circle avatarKey={value} name={name} size={140} />
          </AvatarFrame>
        </Animated.View>
      </View>

      {hasSecret ? (
        <View style={s.tabs} accessibilityRole="tablist">
          <TabButton
            label={t("onboardingAvatar.tabAvatar")}
            active={tab === "regular"}
            onPress={() => changeTab("regular")}
          />
          <TabButton
            label={t("onboardingAvatar.tabSecret", {
              unlocked,
              total: secret.length,
            })}
            icon="lock"
            active={tab === "secret"}
            onPress={() => changeTab("secret")}
          />
        </View>
      ) : null}

      <View style={s.grid} accessibilityRole="radiogroup">
        {items.map(({ key, need }) => (
          <View key={key} style={s.cell}>
            <Option
              avatarKey={key}
              selected={key === value}
              lockedLevel={
                need !== undefined && level < need ? need : undefined
              }
              onPress={() => {
                hide();
                onChange(key);
              }}
              onLockedPress={() => need !== undefined && showToast(need)}
            />
          </View>
        ))}
      </View>
    </View>
  );
}

function TabButton({
  label,
  icon,
  active,
  onPress,
}: {
  label: string;
  icon?: keyof typeof MaterialCommunityIcons.glyphMap;
  active: boolean;
  onPress: () => void;
}) {
  const c = useColors();
  const s = useThemedStyles(makeStyles);
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="tab"
      accessibilityState={{ selected: active }}
      style={[s.tab, active && s.tabOn]}
    >
      {icon ? (
        <MaterialCommunityIcons
          name={icon}
          size={13}
          color={active ? c.primary : c.muted}
        />
      ) : null}
      <Text style={[s.tabText, active && s.tabTextOn]}>{label}</Text>
    </Pressable>
  );
}

function Option({
  avatarKey,
  selected,
  lockedLevel,
  onPress,
  onLockedPress,
}: {
  avatarKey: string;
  selected: boolean;
  lockedLevel?: number;
  onPress: () => void;
  onLockedPress: () => void;
}) {
  const { t } = useTranslation();
  const c = useColors();
  const s = useThemedStyles(makeStyles);
  const locked = lockedLevel !== undefined;
  return (
    <Pressable
      onPress={locked ? onLockedPress : onPress}
      hitSlop={4}
      accessibilityRole="radio"
      accessibilityState={{ selected, disabled: locked }}
      accessibilityLabel={
        locked
          ? t("onboardingAvatar.lockedA11y", { level: lockedLevel })
          : t("onboardingAvatar.avatarA11y")
      }
      style={({ pressed }) => [
        s.option,
        selected && s.optionOn,
        pressed && s.optionPressed,
      ]}
    >
      <View style={locked && s.lockedImg}>
        <AvatarFrame size={OPTION_SIZE - 10} bordered={false}>
          <Avatar circle avatarKey={avatarKey} size={OPTION_SIZE - 10} />
        </AvatarFrame>
      </View>

      {locked && (
        <View style={s.lockOverlay} pointerEvents="none">
          <MaterialCommunityIcons name="lock" size={16} color="#FFFFFF" />
          <Text style={s.lockText}>
            {t("ui.level.short", { level: lockedLevel })}
          </Text>
        </View>
      )}

      {selected && !locked && (
        <View style={s.check}>
          <MaterialCommunityIcons name="check" size={12} color={c.onPrimary} />
        </View>
      )}
    </Pressable>
  );
}

// Di level module supaya useThemedStyles stabil
const makeStyles = (c: Colors) =>
  StyleSheet.create({
    preview: { alignItems: "center", marginBottom: 24 },

    tabs: {
      flexDirection: "row",
      alignSelf: "center",
      padding: 4,
      marginBottom: 16,
      borderRadius: 999,
      backgroundColor: c.track,
    },
    tab: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: 5,
      minHeight: 36,
      paddingHorizontal: 18,
      borderRadius: 999,
      borderWidth: 1,
      borderColor: "transparent",
    },
    tabOn: { backgroundColor: c.surface, borderColor: c.line },
    tabText: { fontSize: 13, fontWeight: "600", color: c.muted },
    tabTextOn: { color: c.primary },

    grid: { flexDirection: "row", flexWrap: "wrap" },
    cell: {
      width: `${100 / COLUMNS}%`,
      alignItems: "center",
      marginBottom: 12,
    },

    option: {
      width: OPTION_SIZE,
      height: OPTION_SIZE,
      borderRadius: OPTION_SIZE / 2,
      alignItems: "center",
      justifyContent: "center",
      borderWidth: 2,
      borderColor: "transparent",
      backgroundColor: c.track,
    },
    optionOn: { borderColor: c.primary, backgroundColor: c.surface },
    optionPressed: { transform: [{ scale: 0.92 }] },
    lockedImg: { opacity: 0.35 },
    lockOverlay: {
      ...StyleSheet.absoluteFillObject,
      borderRadius: OPTION_SIZE / 2,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: c.backdrop,
    },
    lockText: {
      color: "#FFFFFF",
      fontSize: 10,
      fontWeight: "700",
      marginTop: 1,
    },
    check: {
      position: "absolute",
      right: -2,
      bottom: -2,
      width: 20,
      height: 20,
      borderRadius: 10,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: c.primary,
      borderWidth: 2,
      borderColor: c.surface,
    },
  });
