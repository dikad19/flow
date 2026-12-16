import { MaterialCommunityIcons } from "@expo/vector-icons";
import { router } from "expo-router";
import { useEffect, useState } from "react";
import Animated, {
  cancelAnimation,
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withSequence,
  withTiming,
} from "react-native-reanimated";
import { useTranslation } from "react-i18next";
import { useSpaces } from "../lib/SpaceContext";
import { Tx } from "../lib/finance";
import { formatMoney } from "../lib/format";
import { TYPE_LABEL } from "../lib/spaces";
import {
  colors,
  space,
  useColors,
  useThemedStyles,
  type Colors,
} from "../lib/theme";
import { categoryLabel, CategoryIconName, Glyph } from "./CategoryGlyph";
import {
  AccessibilityInfo,
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  useColorScheme,
  useWindowDimensions,
  View,
} from "react-native";
import { BottomSheet } from "./BottomSheet";
import { BADGE_IMAGES, levelColor } from "../lib/levelAssets";
import { usePrivacy } from "../lib/privacy";
import { useResolvedScheme } from "../lib/themeMode";
/** @deprecated Statis (selalu light). Di komponen pakai `useColors().positive`. */
export const POSITIVE = colors.positive;

const LOGO = require("../../assets/logo.png");
const LOGO_SIZE = 28;
const FLAP_EVERY_MS = 15 * 1000;
const PIVOT_X = LOGO_SIZE * 0.42;
const REST_DEG = -2;
const UP_DEG = 9;
const DOWN_DEG = -6;
const ease = Easing.inOut(Easing.sin);
const R = 6;
const STEP_H = 40;
const PILL_H = 30;
const LOGO_DARK_TINT = "#B8C7E8"; // biru-navy terang, kontras di latar gelap

type IconName = keyof typeof MaterialCommunityIcons.glyphMap;

// Satu orang untuk space pribadi, banyak orang untuk space bersama.
// Dipakai di SpaceGlyph (daftar space) dan tombol SpaceSwitcher.
const spaceIcon = (type?: string): IconName =>
  type === "PERSONAL" ? "account-outline" : "account-group-outline";

function SpaceGlyph({ type, size }: { type?: string; size: number }) {
  const c = useColors();
  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: R - 2,
        alignItems: "center",
        justifyContent: "center",
        backgroundColor: c.paper,
      }}
    >
      <MaterialCommunityIcons
        name={spaceIcon(type)}
        size={Math.round(size * 0.55)}
        color={c.primary}
      />
    </View>
  );
}

export function TxRow({
  tx,
  currency,
  showAuthor,
  onPress,
}: {
  tx: Tx;
  currency: string;
  showAuthor?: boolean;
  onPress?: () => void;
}) {
  const { t } = useTranslation();
  const c = useColors();
  const styles = useThemedStyles(createStyles);
  const { money } = usePrivacy();

  const sign = tx.type === "EXPENSE" ? "-" : tx.type === "INCOME" ? "+" : "";
  const color =
    tx.type === "INCOME" ? c.positive : tx.type === "EXPENSE" ? c.ink : c.muted;

  const author = showAuthor
    ? (tx.createdBy.name ?? `@${tx.createdBy.username}`)
    : null;

  const parts: string[] = [
    tx.category ? categoryLabel(tx.category.name) : t("ui.noCategory"),
    tx.wallet.name,
  ];
  if (author) parts.push(author);

  return (
    <Pressable
      onPress={onPress}
      disabled={!onPress}
      accessibilityRole="button"
      style={({ pressed }) => [styles.row, pressed && { opacity: 0.7 }]}
    >
      <View style={styles.txIcon}>
        <Glyph
          name={
            tx.type === "TRANSFER"
              ? "swap-horizontal"
              : CategoryIconName(tx.category?.icon ?? "")
          }
          size={25}
          tint={c.primary}
          bg="transparent"
        />
      </View>
      <View style={styles.rowText}>
        <View style={styles.rowTitleLine}>
          <Text style={styles.rowTitle} numberOfLines={1}>
            {tx.title}
          </Text>
          {tx.visibility === "PRIVATE" ? (
            <MaterialCommunityIcons
              name="lock-outline"
              size={13}
              color={c.placeholder}
              accessibilityLabel={t("ui.private")}
            />
          ) : null}
        </View>

        {tx.type === "TRANSFER" ? (
          <View style={styles.metaLine}>
            <Text style={[styles.rowMeta, styles.metaShrink]} numberOfLines={1}>
              {tx.wallet.name}
            </Text>
            <MaterialCommunityIcons
              name="arrow-right"
              size={12}
              color={c.muted}
            />
            <Text style={[styles.rowMeta, styles.metaShrink]} numberOfLines={1}>
              {tx.toWallet?.name ?? "?"}
            </Text>
            {author ? (
              <Text
                style={[styles.rowMeta, styles.metaShrink]}
                numberOfLines={1}
              >
                {" - "}
                {author}
              </Text>
            ) : null}
          </View>
        ) : (
          <Text style={styles.rowMeta} numberOfLines={1}>
            {parts.join(" - ")}
          </Text>
        )}
      </View>
      <Text style={[styles.rowAmount, { color }]}>
        {sign}
        {money(tx.amount, currency)}
      </Text>
    </Pressable>
  );
}

export function Divider() {
  const styles = useThemedStyles(createStyles);
  return <View style={styles.divider} />;
}

export function MonthStepper({
  from,
  offset,
  onChange,
  onDark,
}: {
  from: Date;
  offset: number;
  onChange: (offset: number) => void;
  onDark?: boolean;
}) {
  const { t } = useTranslation();
  const c = useColors();
  const styles = useThemedStyles(createStyles);

  // Pengganti monthLabel dari lib/format supaya ikut bahasa aktif
  const monthsLong = t("month.long", { returnObjects: true }) as string[];
  const label = `${monthsLong[from.getMonth()]} ${from.getFullYear()}`;

  const iconColor = onDark ? "#FFFFFF" : c.ink;
  const atLatest = offset >= 0;
  return (
    <View style={[styles.stepper, onDark && styles.stepperDark]}>
      <Pressable
        onPress={() => onChange(offset - 1)}
        accessibilityRole="button"
        accessibilityLabel={t("ui.prevMonth")}
        style={({ pressed }) => [styles.stepBtn, pressed && { opacity: 0.6 }]}
      >
        <MaterialCommunityIcons
          name="chevron-left"
          size={18}
          color={iconColor}
        />
      </Pressable>
      <Text
        style={[styles.stepLabel, onDark && { color: "#FFFFFF" }]}
        accessibilityRole="header"
      >
        {label}
      </Text>
      <Pressable
        onPress={() => onChange(offset + 1)}
        disabled={atLatest}
        accessibilityRole="button"
        accessibilityLabel={t("ui.nextMonth")}
        accessibilityState={{ disabled: atLatest }}
        style={({ pressed }) => [
          styles.stepBtn,
          atLatest && { opacity: 0.3 },
          pressed && !atLatest && { opacity: 0.6 },
        ]}
      >
        <MaterialCommunityIcons
          name="chevron-right"
          size={18}
          color={iconColor}
        />
      </Pressable>
    </View>
  );
}

function BrandMark() {
  const styles = useThemedStyles(createStyles);
  const isDark = useResolvedScheme() === "dark";
  const angle = useSharedValue(REST_DEG);

  useEffect(() => {
    let alive = true;
    let reduceMotion = false;
    AccessibilityInfo.isReduceMotionEnabled().then((v) => {
      reduceMotion = v;
    });

    const up = () => withTiming(UP_DEG, { duration: 320, easing: ease });
    const down = () => withTiming(DOWN_DEG, { duration: 215, easing: ease });

    const play = () => {
      if (!alive || reduceMotion) return;
      angle.value = withSequence(
        up(),
        down(),
        up(),
        down(),
        withTiming(REST_DEG, { duration: 350, easing: ease }),
      );
    };

    const first = setTimeout(play, 800);
    const timer = setInterval(play, FLAP_EVERY_MS);
    return () => {
      alive = false;
      clearTimeout(first);
      clearInterval(timer);
      cancelAnimation(angle);
    };
  }, [angle]);

  const wingStyle = useAnimatedStyle(() => ({
    transform: [
      { translateX: PIVOT_X },
      { rotate: `${angle.value}deg` },
      { translateX: -PIVOT_X },
    ],
  }));

  return (
    <View style={styles.brand} accessible accessibilityLabel="Flow">
      <Animated.View style={wingStyle}>
        <Image
          source={LOGO}
          style={[styles.logo, isDark ? { tintColor: LOGO_DARK_TINT } : null]}
          resizeMode="contain"
        />
      </Animated.View>
      <Text style={styles.brandText}>Flow</Text>
    </View>
  );
}

function IconButton({
  icon,
  label,
  onPress,
  badge,
}: {
  icon: IconName;
  label: string;
  onPress?: () => void;
  badge?: number;
}) {
  const { t } = useTranslation();
  const c = useColors();
  const styles = useThemedStyles(createStyles);
  return (
    <Pressable
      onPress={onPress}
      hitSlop={8}
      accessibilityRole="button"
      accessibilityLabel={badge ? t("ui.hasNew", { label }) : label}
      style={({ pressed }) => [styles.iconBtn, pressed && { opacity: 0.7 }]}
    >
      <MaterialCommunityIcons name={icon} size={20} color={c.primaryLight} />
      {badge ? <View style={styles.dot} /> : null}
    </Pressable>
  );
}

export function LevelPill({
  level,
  name,
  onPress,
}: {
  level: number;
  name?: string;
  onPress?: () => void;
}) {
  const { t } = useTranslation();
  const styles = useThemedStyles(createStyles);
  const image = BADGE_IMAGES[level];
  return (
    <Pressable
      onPress={onPress}
      disabled={!onPress}
      hitSlop={6}
      accessibilityRole={onPress ? "button" : "text"}
      accessibilityLabel={
        name
          ? t("ui.level.a11yNamed", { level, name })
          : t("ui.level.a11y", { level })
      }
      style={({ pressed }) => [styles.levelPill, pressed && { opacity: 0.7 }]}
    >
      {image ? (
        <Image source={image} style={styles.levelImg} resizeMode="contain" />
      ) : (
        <MaterialCommunityIcons
          name="shield-star-outline"
          size={16}
          color={levelColor(level)}
        />
      )}
      <Text style={styles.levelText}>{t("ui.level.short", { level })}</Text>
    </Pressable>
  );
}

export function HeroTopBar({
  notificationCount = 0,
  onNotifications,
  level,
  levelName,
  onLevelPress,
}: {
  notificationCount?: number;
  onNotifications?: () => void;
  level?: number;
  levelName?: string;
  onLevelPress?: () => void;
}) {
  const { t } = useTranslation();
  const styles = useThemedStyles(createStyles);
  return (
    <View style={styles.topBar}>
      <BrandMark />

      <View style={styles.topActions}>
        {level ? (
          <LevelPill level={level} name={levelName} onPress={onLevelPress} />
        ) : null}
        <SpaceSwitcher />
        <IconButton
          icon="bell-outline"
          label={t("ui.notifications")}
          onPress={onNotifications}
          badge={notificationCount}
        />
      </View>
    </View>
  );
}

export function SpaceSwitcher({
  variant = "icon",
}: {
  variant?: "icon" | "pill";
}) {
  const { t } = useTranslation();
  const c = useColors();
  const styles = useThemedStyles(createStyles);
  const { spaces, active, setActiveId } = useSpaces();
  const [open, setOpen] = useState(false);
  const { height } = useWindowDimensions();

  if (!active) return null;

  const typeLabel = (type: keyof typeof TYPE_LABEL) =>
    t(`spaces.types.${type}`, { defaultValue: TYPE_LABEL[type] });

  const a11yLabel = t("ui.space.activeA11y", {
    name: active.name,
    interpolation: { escapeValue: false },
  });

  return (
    <>
      {variant === "pill" ? (
        <Pressable
          onPress={() => setOpen(true)}
          accessibilityRole="button"
          accessibilityLabel={a11yLabel}
          style={({ pressed }) => [styles.pill, pressed && { opacity: 0.7 }]}
        >
          <SpaceGlyph type={active.type} size={20} />
          <Text style={styles.pillText} numberOfLines={1}>
            {active.name}
          </Text>
          <MaterialCommunityIcons
            name="chevron-down"
            size={16}
            color={c.muted}
          />
        </Pressable>
      ) : (
        <Pressable
          onPress={() => setOpen(true)}
          hitSlop={8}
          accessibilityRole="button"
          accessibilityLabel={a11yLabel}
          style={({ pressed }) => [styles.iconBtn, pressed && { opacity: 0.7 }]}
        >
          {/* personal: satu orang, space bersama: banyak orang */}
          <MaterialCommunityIcons
            name={spaceIcon(active.type)}
            size={20}
            color={c.primaryLight}
          />
        </Pressable>
      )}

      <BottomSheet
        visible={open}
        onClose={() => setOpen(false)}
        title={t("ui.space.pickTitle")}
        subtitle={t("ui.space.pickSubtitle")}
      >
        <ScrollView
          style={{ maxHeight: height * 0.42, marginTop: 15 }}
          contentContainerStyle={{ gap: space.sm }}
          showsVerticalScrollIndicator={false}
        >
          {spaces.map((s) => {
            const selected = s.id === active.id;
            return (
              <Pressable
                key={s.id}
                onPress={() => {
                  setActiveId(s.id);
                  setOpen(false);
                }}
                accessibilityRole="radio"
                accessibilityState={{ selected }}
                style={({ pressed }) => [
                  styles.option,
                  selected && styles.optionActive,
                  pressed && { opacity: 0.75 },
                ]}
              >
                <SpaceGlyph type={s.type} size={30} />
                <View style={{ flex: 1, gap: 2 }}>
                  <Text style={styles.optionName} numberOfLines={1}>
                    {s.name}
                  </Text>
                  <Text style={styles.rowMeta} numberOfLines={1}>
                    {s.type === "PERSONAL"
                      ? typeLabel(s.type)
                      : t("ui.space.members", {
                          type: typeLabel(s.type),
                          count: s.memberCount,
                        })}
                  </Text>
                </View>
                <MaterialCommunityIcons
                  name={selected ? "check-circle" : "circle-outline"}
                  size={22}
                  color={selected ? c.primary : c.line}
                />
              </Pressable>
            );
          })}
        </ScrollView>

        <Pressable
          onPress={() => {
            setOpen(false);
            router.push("/spaces/new");
          }}
          accessibilityRole="button"
          style={({ pressed }) => [styles.addRow, pressed && { opacity: 0.7 }]}
        >
          <View style={styles.addIcon}>
            <MaterialCommunityIcons name="plus" size={20} color={c.primary} />
          </View>
          <Text style={styles.addText}>{t("ui.space.create")}</Text>
        </Pressable>
      </BottomSheet>
    </>
  );
}

const createStyles = (c: Colors) =>
  StyleSheet.create({
    row: {
      flexDirection: "row",
      alignItems: "center",
      gap: 12,
      paddingVertical: 8,
    },
    rowText: { flex: 1, gap: 2 },
    rowTitleLine: { flexDirection: "row", alignItems: "center", gap: 6 },
    rowTitle: {
      flexShrink: 1,
      fontSize: 14,
      fontWeight: "600",
      color: c.ink,
    },
    rowMeta: { fontSize: 12, color: c.muted },
    metaLine: { flexDirection: "row", alignItems: "center", gap: 4 },
    metaShrink: { flexShrink: 1 },
    rowAmount: { fontSize: 14, fontWeight: "600" },
    divider: { height: StyleSheet.hairlineWidth, backgroundColor: c.line },

    stepper: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      height: STEP_H,
      borderRadius: R,
      borderWidth: 1,
      borderColor: c.line,
      backgroundColor: c.surface,
    },
    stepperDark: {
      backgroundColor: "rgba(255,255,255,0.14)",
      borderColor: "rgba(255,255,255,0.24)",
    },
    stepBtn: {
      width: STEP_H + 4,
      height: STEP_H,
      alignItems: "center",
      justifyContent: "center",
    },
    stepLabel: { fontSize: 13, fontWeight: "600", color: c.ink },
    dot: {
      position: "absolute",
      top: -2,
      right: -2,
      width: 8,
      height: 8,
      borderRadius: 4,
      backgroundColor: c.error,
      borderWidth: 1.5,
      borderColor: c.paper,
    },
    topBar: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
    },
    topActions: { flexDirection: "row", alignItems: "center", gap: 12 },
    brand: { flexDirection: "row", alignItems: "center", gap: 6 },
    logo: { width: 28, height: 28 },
    brandText: {
      fontSize: 14,
      fontWeight: "500",
      letterSpacing: -0.3,
      color: c.ink,
    },
    iconBtn: {
      width: 17,
      height: 17,
      alignItems: "center",
      justifyContent: "center",
    },

    levelPill: {
      flexDirection: "row",
      alignItems: "center",
      gap: 4,
      height: 28,
      paddingLeft: 4,
      paddingRight: 8,
      borderRadius: 4,
      borderWidth: 1,
      borderColor: c.line,
      backgroundColor: c.paper,
    },
    levelImg: { width: 22, height: 22, marginBottom: 4 },
    levelText: { fontSize: 12, fontWeight: "600", color: c.ink },

    pill: {
      flexDirection: "row",
      alignItems: "center",
      gap: 6,
      maxWidth: 170,
      height: PILL_H,
      paddingLeft: 5,
      paddingRight: 5,
      borderRadius: 4,
      borderWidth: 1,
      borderColor: c.line,
      backgroundColor: c.surface,
    },
    pillText: {
      flexShrink: 1,
      fontSize: 14,
      fontWeight: "600",
      color: c.primary,
    },

    option: {
      flexDirection: "row",
      alignItems: "center",
      gap: space.sm + 4,
      padding: space.sm,
      borderRadius: R,
      borderWidth: 1,
      borderColor: c.line,
      backgroundColor: c.surface,
    },
    optionActive: {
      borderColor: c.primary,
      backgroundColor: c.primarySoft,
    },
    txIcon: {
      width: 32,
      height: 32,
      borderRadius: R - 2,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: c.primarySoft,
    },
    optionName: {
      fontSize: 14,
      fontWeight: "500",
      color: c.ink,
    },
    addRow: {
      flexDirection: "row",
      alignItems: "center",
      gap: space.sm + 4,
      padding: space.sm,
      marginTop: space.sm, // sama dengan gap antar card
      borderRadius: R,
      borderWidth: 1,
      borderStyle: "dashed",
      borderColor: c.line,
    },
    addIcon: {
      width: 30,
      height: 30,
      borderRadius: R - 2,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: c.paper,
    },
    addText: { fontSize: 14, fontWeight: "500", color: c.primary },
  });
