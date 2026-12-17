import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { SaveButton } from "../../../components/FormKit";
import { InlineState } from "../../../components/InlineState";
import {
  confirmAction,
  Loading,
  Screen,
  ScreenHeader,
  showMessage,
} from "../../../components/SpaceUI";
import { financeApi, type ChallengeDay } from "../../../lib/finance";
import { useSpaces } from "../../../lib/SpaceContext";
import { hasRole } from "../../../lib/spaces";
import {
  space,
  useColors,
  useThemedStyles,
  type Colors,
} from "../../../lib/theme";
import { useLoad } from "../../../lib/useLoad";
import { formErrorMessage } from "../../../lib/validation";

const R = 6;

export default function ChallengesScreen() {
  const { t } = useTranslation();
  const c = useColors();
  const styles = useThemedStyles(createStyles);
  const { active: space_ } = useSpaces();
  const spaceId = space_?.id ?? null;
  const canAct = !!space_ && hasRole(space_.role, "MEMBER");

  const { data, error, loading, refreshing, refresh, reload, retry } = useLoad(
    () => (spaceId ? financeApi.challenges(spaceId) : Promise.resolve(null)),
    [spaceId],
  );
  const [days, setDays] = useState(7);
  const [busy, setBusy] = useState(false);

  const act = data?.active ?? null;
  const opt = data?.options.find((o) => o.durationDays === days);

  const dayColor = (s: ChallengeDay["state"]) =>
    s === "CLEAN"
      ? c.positive
      : s === "SPENT"
        ? c.error
        : s === "TODAY"
          ? c.primary
          : c.line;

  async function start() {
    if (!spaceId || busy) return;
    setBusy(true);
    try {
      await financeApi.startChallenge(spaceId, days);
      reload();
    } catch (e) {
      showMessage(t("challenge.failTitle"), formErrorMessage(e));
    } finally {
      setBusy(false);
    }
  }

  async function cancel() {
    if (!spaceId || !act) return;
    const ok = await confirmAction(
      t("challenge.cancelTitle"),
      t("challenge.cancelBody"),
      t("challenge.cancelAction"),
    );
    if (!ok) return;
    setBusy(true);
    try {
      await financeApi.cancelChallenge(spaceId, act.id);
      reload();
    } catch (e) {
      showMessage(t("challenge.failTitle"), formErrorMessage(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Screen
      refreshing={refreshing}
      onRefresh={refresh}
      footer={
        !act && canAct ? (
          <SaveButton
            title={t("challenge.start")}
            onPress={start}
            loading={busy}
          />
        ) : undefined
      }
    >
      <ScreenHeader
        title={t("challenge.title")}
        subtitle={t("challenge.subtitle")}
      />

      {loading ? (
        <Loading />
      ) : error && !data ? (
        <InlineState
          icon="cloud-off-outline"
          title={t("challenge.loadError")}
          body={error.message}
          action={{
            label: t("common.retry"),
            onPress: retry,
            variant: "ghost",
          }}
        />
      ) : act ? (
        <View style={styles.card}>
          <Text style={styles.big}>
            {t("challenge.progress", {
              done: act.successDays,
              target: act.targetDays,
            })}
          </Text>
          <Text style={styles.sub}>
            {t("challenge.daysLeft", {
              count: act.daysLeft,
              total: act.durationDays,
            })}
          </Text>

          <View style={styles.track}>
            <View
              style={[
                styles.fill,
                {
                  width: `${Math.min(1, act.successDays / act.targetDays) * 100}%`,
                },
              ]}
            />
          </View>

          <View style={styles.strip} accessibilityRole="progressbar">
            {act.days.map((d) => (
              <View
                key={d.key}
                style={[
                  styles.dot,
                  { backgroundColor: dayColor(d.state) },
                  d.state === "TODAY" && styles.dotToday,
                ]}
              />
            ))}
          </View>

          <Text style={[styles.status, act.todaySpent && { color: c.error }]}>
            {act.todaySpent
              ? t("challenge.todaySpent")
              : t("challenge.todayClean")}
          </Text>
          <Text style={styles.sub}>
            {t("challenge.streak", { count: act.streak })}
          </Text>

          {canAct ? (
            <Pressable
              onPress={cancel}
              disabled={busy}
              accessibilityRole="button"
              style={({ pressed }) => [styles.btn, pressed && { opacity: 0.7 }]}
            >
              <Text style={styles.btnText}>{t("challenge.cancel")}</Text>
            </Pressable>
          ) : null}
        </View>
      ) : (
        <View style={{ gap: space.md }}>
          <View style={{ gap: space.sm }}>
            <Text style={styles.label}>{t("challenge.duration")}</Text>
            <View style={styles.chips} accessibilityRole="radiogroup">
              {(data?.options ?? []).map((o) => {
                const sel = o.durationDays === days;
                return (
                  <Pressable
                    key={o.durationDays}
                    hitSlop={{ top: 8, bottom: 8 }}
                    onPress={() => setDays(o.durationDays)}
                    accessibilityRole="radio"
                    accessibilityState={{ selected: sel }}
                    style={({ pressed }) => [
                      styles.chip,
                      sel && styles.chipActive,
                      pressed && { opacity: 0.7 },
                    ]}
                  >
                    <Text
                      style={[styles.chipText, sel && { color: c.onPrimary }]}
                    >
                      {t("challenge.days", { count: o.durationDays })}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>

          <View style={styles.card}>
            {opt ? (
              <View style={styles.preview}>
                <View
                  style={styles.previewStrip}
                  importantForAccessibility="no-hide-descendants"
                  accessibilityElementsHidden
                >
                  {Array.from({ length: opt.durationDays }, (_, i) => (
                    <View
                      key={i}
                      style={[
                        styles.previewDot,
                        {
                          backgroundColor:
                            i < opt.targetDays ? c.positive : c.track,
                        },
                      ]}
                    />
                  ))}
                </View>
                <Text style={styles.rule}>
                  {t("challenge.rule", {
                    target: opt.targetDays,
                    total: opt.durationDays,
                    exp: opt.exp,
                  })}
                </Text>
              </View>
            ) : null}

            <View style={styles.note}>
              <Text style={styles.sub}>{t("challenge.what")}</Text>
            </View>
          </View>
        </View>
      )}

      {(data?.past.length ?? 0) > 0 ? (
        <View style={{ gap: space.sm }}>
          <Text style={styles.label}>{t("challenge.history")}</Text>
          {data!.past.map((p) => (
            <View key={p.id} style={styles.pastRow}>
              <View style={{ flex: 1 }}>
                <Text style={styles.pastTitle}>
                  {t("challenge.days", { count: p.durationDays })}
                </Text>
                <Text style={styles.sub}>
                  {t("challenge.progress", {
                    done: p.successDays,
                    target: p.targetDays,
                  })}
                </Text>
              </View>
              <Text
                style={[
                  styles.pastStatus,
                  { color: p.status === "COMPLETED" ? c.positive : c.muted },
                ]}
              >
                {t(`challenge.status.${p.status}`)}
              </Text>
            </View>
          ))}
        </View>
      ) : null}
    </Screen>
  );
}

const createStyles = (c: Colors) =>
  StyleSheet.create({
    card: {
      gap: space.sm,
      padding: space.md,
      borderRadius: R,
      borderWidth: 1,
      borderColor: c.line,
      backgroundColor: c.surface,
    },
    big: { fontSize: 20, fontWeight: "700", letterSpacing: -0.3, color: c.ink },
    sub: { fontSize: 12, lineHeight: 17, color: c.muted },
    label: { fontSize: 14, fontWeight: "600", color: c.ink },
    status: { fontSize: 13, fontWeight: "600", color: c.positive },
    track: {
      height: 6,
      borderRadius: 3,
      backgroundColor: c.track,
      overflow: "hidden",
    },
    fill: { height: 6, borderRadius: 3, backgroundColor: c.positive },
    strip: { flexDirection: "row", flexWrap: "wrap", gap: 6 },
    dot: { width: 18, height: 18, borderRadius: 4 },
    dotToday: { borderWidth: 2, borderColor: c.ink },
    chips: { flexDirection: "row", gap: space.sm },
    chip: {
      paddingHorizontal: space.md,
      paddingVertical: 5,
      borderRadius: 999,
      borderWidth: 1,
      borderColor: c.line,
      backgroundColor: c.surface,
    },
    chipActive: { backgroundColor: c.primary, borderColor: c.primary },
    chipText: { fontSize: 13, fontWeight: "600", color: c.ink },
    preview: { gap: space.sm, paddingVertical: space.sm },
    previewStrip: { flexDirection: "row", flexWrap: "wrap", gap: 4 },
    previewDot: { width: 14, height: 14, borderRadius: 3 },
    rule: { fontSize: 13, lineHeight: 19, fontWeight: "600", color: c.ink },
    note: { padding: space.sm, borderRadius: R, backgroundColor: c.paper },
    btn: {
      minHeight: 36,
      alignItems: "center",
      justifyContent: "center",
      borderRadius: R,
      borderWidth: 1,
      borderColor: c.line,
      backgroundColor: c.surface,
    },
    btnText: { fontSize: 13, fontWeight: "500", color: c.ink },
    pastRow: {
      flexDirection: "row",
      alignItems: "center",
      gap: space.md,
      padding: space.md,
      borderRadius: R,
      backgroundColor: c.paper,
    },
    pastTitle: { fontSize: 14, fontWeight: "600", color: c.ink },
    pastStatus: { fontSize: 12, fontWeight: "600" },
  });
