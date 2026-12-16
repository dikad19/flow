import { useEffect, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { router } from "expo-router";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { useTranslation } from "react-i18next";
import { useAuth } from "../lib/auth";
import { useColors, useThemedStyles, type Colors } from "../lib/theme";
import {
  dismissChecklist,
  getChecklistState,
  type ChecklistState,
} from "../lib/welcome";

type IconName = React.ComponentProps<typeof MaterialCommunityIcons>["name"];

const R = 6;

type Props = {
  walletCount: number;
  hasTx: boolean;
  hasBudget: boolean;
  /** viewer tidak bisa menambah data, jadi checklist disembunyikan */
  canAdd: boolean;
};

type Step = {
  key: "wallet" | "tx" | "budget";
  icon: IconName;
  done: boolean;
  disabled?: boolean;
  onPress: () => void;
};

export function GettingStarted({
  walletCount,
  hasTx,
  hasBudget,
  canAdd,
}: Props) {
  const { t } = useTranslation();
  const colors = useColors();
  const styles = useThemedStyles(createStyles);
  const { user } = useAuth();
  const [state, setState] = useState<ChecklistState | "loading">("loading");

  useEffect(() => {
    let off = false;
    if (!user) {
      setState(null);
      return;
    }
    getChecklistState(user.id).then((s) => {
      if (!off) setState(s);
    });
    return () => {
      off = true;
    };
  }, [user?.id]);

  if (state !== "active" || !canAdd || !user) return null;

  const steps: Step[] = [
    {
      key: "wallet",
      icon: "wallet-outline",
      done: walletCount > 0,
      onPress: () => router.push("/wallets/new"),
    },
    {
      key: "tx",
      icon: "receipt-text-outline",
      done: hasTx,
      // transaksi dicatat ke dompet, jadi dompet harus ada dulu
      disabled: walletCount === 0,
      onPress: () => router.push("/add"),
    },
    {
      key: "budget",
      icon: "chart-pie",
      done: hasBudget,
      onPress: () => router.push("/budgets/new"),
    },
  ];

  const doneCount = steps.filter((s) => s.done).length;
  const allDone = doneCount === steps.length;

  const close = () => {
    dismissChecklist(user.id);
    setState("dismissed");
  };

  if (allDone) {
    return (
      <View style={styles.card}>
        <View style={styles.headRow}>
          <View style={[styles.iconWrap, styles.iconDone]}>
            <MaterialCommunityIcons
              name="check"
              size={18}
              color={colors.positive}
            />
          </View>
          <View style={styles.texts}>
            <Text style={styles.title}>
              {t("gettingStarted.allDone.title")}
            </Text>
            <Text style={styles.desc}>{t("gettingStarted.allDone.body")}</Text>
          </View>
        </View>
        <Pressable
          onPress={close}
          accessibilityRole="button"
          style={({ pressed }) => [
            styles.closeBtn,
            pressed && { opacity: 0.7 },
          ]}
        >
          <Text style={styles.closeText}>
            {t("gettingStarted.allDone.close")}
          </Text>
        </Pressable>
      </View>
    );
  }

  return (
    <View style={styles.card}>
      <View style={styles.headRow}>
        <View style={styles.texts}>
          <Text style={styles.title} accessibilityRole="header">
            {t("gettingStarted.title")}
          </Text>
          <Text style={styles.desc}>
            {t("gettingStarted.progress", {
              done: doneCount,
              total: steps.length,
            })}
          </Text>
        </View>
        <Pressable
          onPress={close}
          hitSlop={10}
          accessibilityRole="button"
          accessibilityLabel={t("gettingStarted.dismiss")}
        >
          <MaterialCommunityIcons name="close" size={18} color={colors.muted} />
        </Pressable>
      </View>

      <View
        style={styles.track}
        accessibilityRole="progressbar"
        accessibilityValue={{ min: 0, max: steps.length, now: doneCount }}
      >
        <View
          style={[
            styles.fill,
            { width: `${(doneCount / steps.length) * 100}%` },
          ]}
        />
      </View>

      <View style={styles.list}>
        {steps.map((s) => {
          const inactive = s.done || s.disabled;
          return (
            <Pressable
              key={s.key}
              onPress={s.onPress}
              disabled={inactive}
              accessibilityRole="button"
              accessibilityState={{ disabled: !!inactive, checked: s.done }}
              style={({ pressed }) => [
                styles.row,
                s.disabled && !s.done && { opacity: 0.5 },
                pressed && { opacity: 0.8 },
              ]}
            >
              <View style={[styles.iconWrap, s.done && styles.iconDone]}>
                <MaterialCommunityIcons
                  name={s.done ? "check" : s.icon}
                  size={18}
                  color={s.done ? colors.positive : colors.primary}
                />
              </View>
              <View style={styles.texts}>
                <Text style={[styles.rowTitle, s.done && styles.rowTitleDone]}>
                  {t(`gettingStarted.${s.key}.title`)}
                </Text>
                {!s.done && (
                  <Text style={styles.desc}>
                    {t(`gettingStarted.${s.key}.body`)}
                  </Text>
                )}
              </View>
              {!inactive && (
                <MaterialCommunityIcons
                  name="chevron-right"
                  size={16}
                  color={colors.muted}
                />
              )}
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const createStyles = (c: Colors) =>
  StyleSheet.create({
    card: {
      gap: 12,
      padding: 14,
      borderRadius: R,
      borderWidth: 1,
      borderColor: c.line,
      backgroundColor: c.surface,
    },
    headRow: { flexDirection: "row", alignItems: "flex-start", gap: 10 },
    texts: { flex: 1, gap: 2 },
    title: { fontSize: 14, fontWeight: "600", color: c.ink },
    desc: { fontSize: 12, lineHeight: 18, color: c.muted },

    track: {
      height: 4,
      borderRadius: 2,
      overflow: "hidden",
      backgroundColor: c.track,
    },
    fill: { height: "100%", backgroundColor: c.primary },

    list: { gap: 6 },
    row: {
      flexDirection: "row",
      alignItems: "center",
      gap: 10,
      minHeight: 48,
      paddingHorizontal: 10,
      paddingVertical: 8,
      borderRadius: R,
      backgroundColor: c.paper,
    },
    iconWrap: {
      width: 28,
      height: 28,
      alignItems: "center",
      justifyContent: "center",
    },
    iconDone: {},
    rowTitle: { fontSize: 13, fontWeight: "500", color: c.ink },
    rowTitleDone: { color: c.muted, textDecorationLine: "line-through" },

    closeBtn: {
      alignSelf: "flex-start",
      paddingVertical: 4,
    },
    closeText: { fontSize: 13, fontWeight: "500", color: c.primary },
  });
