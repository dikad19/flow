import { MaterialCommunityIcons } from "@expo/vector-icons";
import { router } from "expo-router";
import { useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { Button } from "../../components/Button";
import { InlineState } from "../../components/InlineState";
import {
  ErrorState,
  Loading,
  Screen,
  ScreenHeader,
  showMessage,
  SpaceEmoji,
} from "../../components/SpaceUI";
import { ApiError } from "../../lib/api";
import {
  daysLeft,
  invitationsApi,
  MyInvitation,
  ROLE_LABEL,
  TYPE_LABEL,
} from "../../lib/spaces";
import {
  space,
  useColors,
  useThemedStyles,
  type Colors,
} from "../../lib/theme";
import { useLoad } from "../../lib/useLoad";
import { formErrorMessage } from "../../lib/validation";

// Sama dengan layar lain
const R = 6;

export default function InvitationsScreen() {
  const colors = useColors();
  const styles = useThemedStyles(createStyles);
  const { data, error, loading, refreshing, refresh, reload, retry } = useLoad(
    invitationsApi.inbox,
  );
  const [busy, setBusy] = useState<{
    id: string;
    action: "accept" | "decline";
  } | null>(null);

  async function respond(inv: MyInvitation, action: "accept" | "decline") {
    if (busy) return;
    setBusy({ id: inv.id, action });
    try {
      if (action === "accept") {
        const res = await invitationsApi.accept(inv.id);
        router.replace({
          pathname: "/spaces/[spaceId]",
          params: { spaceId: res.space.id },
        });
        return;
      }
      await invitationsApi.decline(inv.id);
      reload();
    } catch (e) {
      // 404/409/410: undangan dibatalkan, sudah dijawab, atau kedaluwarsa
      if (e instanceof ApiError && [404, 409, 410].includes(e.status)) {
        showMessage("Undangan tidak berlaku", e.message);
        reload();
      } else {
        showMessage("Gagal menjawab undangan", formErrorMessage(e));
      }
    } finally {
      setBusy(null);
    }
  }

  return (
    <Screen padH={15} refreshing={refreshing} onRefresh={refresh}>
      <ScreenHeader
        title="Undangan saya"
        subtitle="Undangan untuk bergabung ke space lain."
      />

      {loading ? (
        <Loading />
      ) : error && !data ? (
        <ErrorState message={error.message} onRetry={retry} />
      ) : data && data.length === 0 ? (
        <InlineState
          icon="email-outline"
          title="Tidak ada undangan"
          body="Bagikan username Anda ke pasangan atau keluarga agar mereka bisa mengundang Anda."
        />
      ) : (
        <View style={styles.list}>
          {data?.map((inv) => {
            const who = inv.inviter.name ?? `@${inv.inviter.username}`;
            const accepting = busy?.id === inv.id && busy.action === "accept";
            const declining = busy?.id === inv.id && busy.action === "decline";
            return (
              <View key={inv.id} style={styles.card}>
                <View style={styles.row}>
                  <SpaceEmoji type={inv.space.type} size={40} />
                  <View style={{ flex: 1, gap: 2 }}>
                    <Text style={styles.name} numberOfLines={1}>
                      {inv.space.name}
                    </Text>
                    <Text style={styles.meta} numberOfLines={1}>
                      {TYPE_LABEL[inv.space.type]} · sebagai{" "}
                      {ROLE_LABEL[inv.role]}
                    </Text>
                  </View>
                </View>

                <View style={styles.from}>
                  <MaterialCommunityIcons
                    name="account-outline"
                    size={13}
                    color={colors.muted}
                  />
                  <Text style={styles.meta} numberOfLines={2}>
                    Dari {who} (@{inv.inviter.username}) · sisa{" "}
                    {daysLeft(inv.expiresAt)} hari
                  </Text>
                </View>

                {inv.message ? (
                  <View style={styles.messageBox}>
                    <Text style={styles.message}>“{inv.message}”</Text>
                  </View>
                ) : null}

                <View style={styles.actions}>
                  <View style={{ flex: 1 }}>
                    <Button
                      title="Terima"
                      onPress={() => respond(inv, "accept")}
                      loading={accepting}
                      disabled={!!busy}
                    />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Button
                      title="Tolak"
                      variant="secondary"
                      onPress={() => respond(inv, "decline")}
                      loading={declining}
                      disabled={!!busy}
                    />
                  </View>
                </View>
              </View>
            );
          })}
        </View>
      )}
    </Screen>
  );
}

const createStyles = (c: Colors) =>
  StyleSheet.create({
    list: { gap: 8 },
    card: {
      gap: 10,
      padding: 14,
      borderRadius: R,
      backgroundColor: c.paper,
    },
    row: { flexDirection: "row", alignItems: "center", gap: space.md },
    name: { fontSize: 15, fontWeight: "600", color: c.ink },
    meta: { flexShrink: 1, fontSize: 12, lineHeight: 17, color: c.muted },
    from: { flexDirection: "row", alignItems: "center", gap: 6 },
    messageBox: {
      padding: 10,
      borderRadius: R - 2,
      backgroundColor: c.surface,
    },
    message: { fontSize: 13, lineHeight: 19, color: c.ink },
    actions: { flexDirection: "row", gap: space.sm },
  });
