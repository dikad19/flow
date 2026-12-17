import { MaterialCommunityIcons } from "@expo/vector-icons";
import { router } from "expo-router";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { ChartCard } from "./Charts";
import { financeApi, type AiInsight, type AiTipAction } from "../lib/finance";
import { MASK, usePrivacy } from "../lib/privacy";
import { formErrorMessage } from "../lib/validation";
import { useLoad } from "../lib/useLoad";
import { space, useColors, useThemedStyles, type Colors } from "../lib/theme";

const R = 6;

// Jaga-jaga kalau model tetap menulis nominal: disamarkan saat mode privasi aktif
const AMOUNT =
  /(?:Rp\.?\s?|IDR\s?|USD\s?|\$|€)\s?\d[\d.,]*(?:\s?(?:rb|ribu|jt|juta|miliar|k))?|\b\d[\d.,]*\s?(?:rb|ribu|jt|juta|miliar)\b/gi;

const ROUTE: Record<Exclude<AiTipAction, "NONE">, string> = {
  BUDGET_NONESSENTIAL: "/budgets/new",
  START_CHALLENGE: "/challenges",
  WISHLIST: "/wishlist",
  GOAL: "/goals",
};

export function AiInsightCard({ spaceId }: { spaceId: string }) {
  const { t, i18n } = useTranslation();
  const c = useColors();
  const styles = useThemedStyles(createStyles);
  const { hidden } = usePrivacy();
  const lang = i18n.language?.startsWith("en") ? "en" : "id";

  const saved = useLoad(
    () => financeApi.insight(spaceId, lang).catch(() => null),
    [spaceId, lang],
  );
  const [fresh, setFresh] = useState<AiInsight | null>(null);

  const savedData = saved.data?.lang === lang ? saved.data : null;
  const data = fresh?.lang === lang ? fresh : savedData;

  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const show = (text: string) => (hidden ? text.replace(AMOUNT, MASK) : text);

  async function generate() {
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      setFresh(await financeApi.generateInsight(spaceId, lang));
    } catch (e) {
      setError(formErrorMessage(e));
    } finally {
      setBusy(false);
    }
  }

  const toneColor = (tone: string) =>
    tone === "good" ? c.positive : tone === "warn" ? c.warning : c.muted;
  const toneIcon = (tone: string) =>
    tone === "good"
      ? "check-circle-outline"
      : tone === "warn"
        ? "alert-circle-outline"
        : "information-outline";

  return (
    <ChartCard title={t("ai.title")} subtitle={t("ai.subtitle")}>
      {saved.loading && !data ? (
        <ActivityIndicator color={c.primary} />
      ) : data ? (
        <>
          <Text style={styles.summary}>{show(data.summary)}</Text>

          <View style={{ gap: space.sm }}>
            {data.highlights.map((h, i) => (
              <View key={i} style={styles.hl}>
                <MaterialCommunityIcons
                  name={toneIcon(h.tone) as any}
                  size={16}
                  color={toneColor(h.tone)}
                />
                <Text style={styles.hlText}>{show(h.text)}</Text>
              </View>
            ))}
          </View>

          {data.tips.length > 0 ? (
            <View style={{ gap: space.sm }}>
              <Text style={styles.label}>{t("ai.next")}</Text>
              {data.tips.map((tip, i) => (
                <Pressable
                  key={i}
                  disabled={tip.action === "NONE"}
                  onPress={() =>
                    tip.action !== "NONE" &&
                    router.push(ROUTE[tip.action] as any)
                  }
                  accessibilityRole={tip.action === "NONE" ? "text" : "button"}
                  style={({ pressed }) => [
                    styles.tip,
                    pressed && { opacity: 0.8 },
                  ]}
                >
                  <View style={{ flex: 1, gap: 2 }}>
                    <Text style={styles.tipTitle}>{show(tip.title)}</Text>
                    <Text style={styles.hlText}>{show(tip.body)}</Text>
                  </View>
                  {tip.action !== "NONE" ? (
                    <MaterialCommunityIcons
                      name="chevron-right"
                      size={16}
                      color={c.placeholder}
                    />
                  ) : null}
                </Pressable>
              ))}
            </View>
          ) : null}

          <View style={styles.foot}>
            <Text style={styles.note}>
              {t("ai.updated", {
                date: new Date(data.createdAt).toLocaleDateString(
                  lang === "id" ? "id-ID" : "en-US",
                  { day: "numeric", month: "short" },
                ),
              })}
            </Text>
            <Pressable
              onPress={generate}
              disabled={busy}
              accessibilityRole="button"
              hitSlop={8}
            >
              {busy ? (
                <ActivityIndicator size="small" color={c.primary} />
              ) : (
                <Text style={styles.link}>{t("ai.refresh")}</Text>
              )}
            </Pressable>
          </View>
        </>
      ) : (
        <>
          <Text style={styles.hlText}>{t("ai.empty")}</Text>
          <Pressable
            onPress={generate}
            disabled={busy}
            accessibilityRole="button"
            style={({ pressed }) => [
              styles.btn,
              (pressed || busy) && { opacity: 0.7 },
            ]}
          >
            {busy ? (
              <ActivityIndicator color={c.onPrimary} />
            ) : (
              <>
                <MaterialCommunityIcons
                  name="creation"
                  size={16}
                  color={c.onPrimary}
                />
                <Text style={styles.btnText}>{t("ai.generate")}</Text>
              </>
            )}
          </Pressable>
        </>
      )}

      {error ? <Text style={styles.err}>{error}</Text> : null}
      <Text style={styles.note}>{t("ai.disclaimer")}</Text>
    </ChartCard>
  );
}

const createStyles = (c: Colors) =>
  StyleSheet.create({
    summary: { fontSize: 14, lineHeight: 20, color: c.ink },
    label: { fontSize: 12, fontWeight: "600", color: c.muted },
    hl: { flexDirection: "row", gap: space.sm, alignItems: "flex-start" },
    hlText: { flex: 1, fontSize: 13, lineHeight: 18, color: c.muted },
    tip: {
      flexDirection: "row",
      alignItems: "center",
      gap: space.sm,
      padding: space.sm + 2,
      borderRadius: R,
      backgroundColor: c.paper,
    },
    tipTitle: { fontSize: 13, fontWeight: "600", color: c.ink },
    foot: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
    },
    note: { fontSize: 11, lineHeight: 15, color: c.placeholder },
    link: { fontSize: 12, fontWeight: "600", color: c.primary },
    err: { fontSize: 12, color: c.error },
    btn: {
      minHeight: 36,
      flexDirection: "row",
      gap: 6,
      alignItems: "center",
      justifyContent: "center",
      borderRadius: 5,
      backgroundColor: c.primary,
    },
    btnText: {
      fontSize: 13,
      fontWeight: "500",
      color: c.onPrimary,
      textTransform: "capitalize",
    },
  });
