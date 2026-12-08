import { Pressable, StyleSheet, Text, View } from "react-native";
import { useTranslation } from "react-i18next";
import {
  Card,
  confirmAction,
  ErrorState,
  Loading,
  Screen,
  ScreenHeader,
  SectionTitle,
  showMessage,
} from "../../components/SpaceUI";
import { settlementsApi } from "../../lib/finance";
import { groupThousands } from "../../lib/format";
import { useSpaces } from "../../lib/SpaceContext";
import { useThemedStyles, type Colors } from "../../lib/theme";
import { useLoad } from "../../lib/useLoad";
import { formErrorMessage } from "../../lib/validation";

const rp = (n: number) => "Rp" + groupThousands(String(Math.round(n)));

export default function SettlementsScreen() {
  const { t } = useTranslation();
  const { active, loading } = useSpaces();

  if (loading || !active) {
    return (
      <Screen>
        <ScreenHeader title={t("settlements.title")} />
        <Loading />
      </Screen>
    );
  }
  // key: ganti space = layar baru
  return <Overview key={active.id} spaceId={active.id} />;
}

function Overview({ spaceId }: { spaceId: string }) {
  const { t } = useTranslation();
  const styles = useThemedStyles(makeStyles);
  const data = useLoad(() => settlementsApi.overview(spaceId));

  if (data.loading) {
    return (
      <Screen>
        <ScreenHeader title={t("settlements.title")} />
        <Loading />
      </Screen>
    );
  }
  if (!data.data) {
    return (
      <Screen>
        <ScreenHeader title={t("settlements.title")} />
        <ErrorState
          message={data.error?.message ?? t("common.loadError")}
          onRetry={data.retry}
        />
      </Screen>
    );
  }

  const { youOwe, owedToYou, pending } = data.data;

  async function run(fn: () => Promise<unknown>) {
    try {
      await fn();
      data.reload();
    } catch (e) {
      showMessage(t("settlements.failTitle"), formErrorMessage(e));
    }
  }

  async function settle(userId: string, name: string, amount: number) {
    const ok = await confirmAction(
      t("settlements.payTitle"),
      t("settlements.payBody", {
        name,
        amount: rp(amount),
        interpolation: { escapeValue: false },
      }),
      t("settlements.payAction"),
    );
    if (ok) run(() => settlementsApi.request(spaceId, userId));
  }

  return (
    <Screen refreshing={data.refreshing} onRefresh={data.refresh}>
      <ScreenHeader title={t("settlements.title")} />

      {pending.length > 0 ? (
        <View style={styles.section}>
          <SectionTitle>{t("settlements.pending")}</SectionTitle>
          {pending.map((p) => (
            <Card key={p.id} style={styles.row}>
              <View style={{ flex: 1 }}>
                <Text style={styles.name}>{p.user.name}</Text>
                <Text style={styles.sub}>
                  {p.direction === "IN"
                    ? t("settlements.waitingYou")
                    : t("settlements.waitingThem")}
                  {" · "}
                  {rp(p.amount)}
                </Text>
              </View>
              {p.direction === "IN" ? (
                <View style={styles.actions}>
                  <Pressable
                    accessibilityRole="button"
                    onPress={() =>
                      run(() => settlementsApi.reject(spaceId, p.id))
                    }
                  >
                    <Text style={styles.reject}>{t("settlements.reject")}</Text>
                  </Pressable>
                  <Pressable
                    accessibilityRole="button"
                    onPress={() =>
                      run(() => settlementsApi.confirm(spaceId, p.id))
                    }
                  >
                    <Text style={styles.confirm}>
                      {t("settlements.confirm")}
                    </Text>
                  </Pressable>
                </View>
              ) : null}
            </Card>
          ))}
        </View>
      ) : null}

      <View style={styles.section}>
        <SectionTitle>{t("settlements.youOwe")}</SectionTitle>
        {youOwe.length === 0 ? (
          <Text style={styles.sub}>{t("settlements.none")}</Text>
        ) : null}
        {youOwe.map((d) => (
          <Card key={d.user.id} style={styles.row}>
            <View style={{ flex: 1 }}>
              <Text style={styles.name}>{d.user.name}</Text>
              <Text style={styles.sub}>{rp(d.amount)}</Text>
            </View>
            <Pressable
              accessibilityRole="button"
              onPress={() => settle(d.user.id, d.user.name, d.amount)}
            >
              <Text style={styles.confirm}>{t("settlements.settle")}</Text>
            </Pressable>
          </Card>
        ))}
      </View>

      <View style={styles.section}>
        <SectionTitle>{t("settlements.owedToYou")}</SectionTitle>
        {owedToYou.length === 0 ? (
          <Text style={styles.sub}>{t("settlements.none")}</Text>
        ) : null}
        {owedToYou.map((d) => (
          <Card key={d.user.id} style={styles.row}>
            <View style={{ flex: 1 }}>
              <Text style={styles.name}>{d.user.name}</Text>
              <Text style={styles.sub}>{rp(d.amount)}</Text>
            </View>
          </Card>
        ))}
      </View>
    </Screen>
  );
}

const makeStyles = (c: Colors) =>
  StyleSheet.create({
    section: { gap: 8 },
    row: { flexDirection: "row", alignItems: "center", gap: 12 },
    name: { fontSize: 14, fontWeight: "600", color: c.ink },
    sub: { fontSize: 12, color: c.muted },
    actions: { flexDirection: "row", gap: 16 },
    confirm: { fontSize: 13, fontWeight: "600", color: c.primary },
    reject: { fontSize: 13, fontWeight: "600", color: c.muted },
  });
