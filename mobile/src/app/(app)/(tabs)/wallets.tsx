import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import { useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { WalletGlyph } from "../../../components/CategoryGlyph";
import { Divider, SpaceSwitcher } from "../../../components/FinanceUI";
import { InlineState } from "../../../components/InlineState";
import {
  confirmAction,
  Loading,
  Screen,
  showMessage,
} from "../../../components/SpaceUI";
import { useAuth } from "../../../lib/auth";
import { financeApi, WALLET_TYPE_LABEL } from "../../../lib/finance";
import { formatMoney } from "../../../lib/format";
import { useSpaces } from "../../../lib/SpaceContext";
import { hasRole } from "../../../lib/spaces";
import { colors, space } from "../../../lib/theme";
import { useLoad } from "../../../lib/useLoad";
import { formErrorMessage } from "../../../lib/validation";

// Sama dengan layar Transaksi dan /wallets/new
const R = 4;
const BTN_H = 28;

/* ---------- Tombol tambah (sama dengan layar Transaksi) ---------- */
function AddButton({ onPress }: { onPress: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel="Tambah dompet"
      hitSlop={6}
      style={({ pressed }) => [styles.addBtn, pressed && { opacity: 0.7 }]}
    >
      <Ionicons name="add" size={18} color="#FFFFFF" />
    </Pressable>
  );
}

/* ---------- Satu kolom ringkasan ---------- */
function Stat({
  label,
  value,
  sub,
  tone,
}: {
  label: string;
  value: string;
  sub: string;
  tone?: string;
}) {
  return (
    <View style={styles.stat}>
      <Text style={styles.statLabel} numberOfLines={1}>
        {label}
      </Text>
      <Text
        style={[styles.statValue, tone ? { color: tone } : null]}
        numberOfLines={1}
        adjustsFontSizeToFit
      >
        {value}
      </Text>
      <Text style={styles.statSub} numberOfLines={1}>
        {sub}
      </Text>
    </View>
  );
}

export default function WalletsScreen() {
  const { active } = useSpaces();
  const { user } = useAuth();
  const spaceId = active?.id ?? null;
  const [archiving, setArchiving] = useState<string | null>(null);

  const { data, error, loading, refreshing, refresh, reload, retry } = useLoad(
    () => (spaceId ? financeApi.wallets(spaceId) : Promise.resolve(null)),
    [spaceId],
  );

  const canCreate = !!active && hasRole(active.role, "MEMBER");
  const wallets = data ?? [];
  const counted = wallets.filter((w) => w.includeInTotal);
  const total = counted.reduce((sum, w) => sum + w.balance, 0);
  const biggest = counted.reduce<(typeof wallets)[number] | null>(
    (max, w) => (!max || w.balance > max.balance ? w : max),
    null,
  );

  async function archive(id: string, name: string) {
    if (!spaceId) return;
    const ok = await confirmAction(
      "Arsipkan dompet?",
      `${name} disembunyikan dari daftar. Riwayat transaksinya tetap tersimpan.`,
      "Arsipkan",
    );
    if (!ok) return;
    setArchiving(id);
    try {
      await financeApi.archiveWallet(spaceId, id);
      reload();
    } catch (e) {
      showMessage("Gagal mengarsipkan", formErrorMessage(e));
    } finally {
      setArchiving(null);
    }
  }

  return (
    <Screen
      edges={["top"]}
      refreshing={refreshing}
      onRefresh={refresh}
      stickyHeader={
        <View style={styles.headerRow}>
          <Text style={styles.title} accessibilityRole="header">
            Dompet
          </Text>
          <View style={styles.headerActions}>
            <SpaceSwitcher variant="pill" />
            {canCreate ? (
              <AddButton onPress={() => router.push("/wallets/new")} />
            ) : null}
          </View>
        </View>
      }
    >
      {loading ? (
        <Loading />
      ) : error && !data ? (
        <InlineState
          icon="cloud-offline-outline"
          title="Gagal memuat dompet"
          body={error.message}
          action={{ label: "Coba lagi", onPress: retry, variant: "ghost" }}
        />
      ) : wallets.length === 0 ? (
        <InlineState
          icon="wallet-outline"
          title="Belum ada dompet"
          body="Tambahkan tempat uang Anda: tunai, rekening bank, e-wallet, atau kartu kredit."
          action={
            canCreate
              ? {
                  label: "Tambah dompet",
                  onPress: () => router.push("/wallets/new"),
                }
              : undefined
          }
        />
      ) : (
        <>
          {/* Ringkasan 3 kolom */}
          <View style={styles.summary}>
            <Stat
              label="Total saldo"
              value={formatMoney(total)}
              sub={`${counted.length} dompet dihitung`}
              tone={total < 0 ? colors.error : undefined}
            />
            <View style={styles.statLine} />
            <Stat
              label="Dompet"
              value={String(wallets.length)}
              sub={
                wallets.length > counted.length
                  ? `${wallets.length - counted.length} di luar total`
                  : "Semua dihitung"
              }
            />
            <View style={styles.statLine} />
            <Stat
              label="Terbesar"
              value={biggest ? formatMoney(biggest.balance) : "-"}
              sub={biggest?.name ?? "-"}
            />
          </View>

          {/* Daftar dompet: satu kartu per dompet */}
          <View style={styles.stack}>
            {wallets.map((w) => {
              const canManage =
                w.ownerId === user?.id ||
                (!!active && hasRole(active.role, "ADMIN"));
              const isArchiving = archiving === w.id;
              const share =
                w.includeInTotal && w.balance > 0 && total > 0
                  ? Math.min(1, w.balance / total)
                  : 0;
              const negative = w.balance < 0;

              return (
                <View key={w.id} style={styles.wCard}>
                  {/* Atas: ikon, nama, aksi */}
                  <View style={styles.wTop}>
                    <WalletGlyph type={w.type} size={44} />
                    <View style={styles.body}>
                      <Text style={styles.name} numberOfLines={1}>
                        {w.name}
                      </Text>
                      <Text style={styles.meta} numberOfLines={1}>
                        {WALLET_TYPE_LABEL[w.type]}
                        {w.institution ? ` · ${w.institution}` : ""}
                      </Text>
                    </View>
                    {!w.includeInTotal ? (
                      <Text style={styles.tag}>Di luar total</Text>
                    ) : null}
                    {canManage ? (
                      <Pressable
                        hitSlop={8}
                        disabled={isArchiving}
                        onPress={() => archive(w.id, w.name)}
                        accessibilityRole="button"
                        accessibilityLabel={`Arsipkan ${w.name}`}
                        style={({ pressed }) => [
                          styles.iconBtn,
                          pressed && { opacity: 0.6 },
                        ]}
                      >
                        {isArchiving ? (
                          <ActivityIndicator
                            size="small"
                            color={colors.muted}
                          />
                        ) : (
                          <Ionicons
                            name="archive-outline"
                            size={18}
                            color={colors.muted}
                          />
                        )}
                      </Pressable>
                    ) : null}
                  </View>

                  {/* Saldo */}
                  <View>
                    <Text style={styles.balanceLabel}>Saldo</Text>
                    <Text
                      style={[
                        styles.balance,
                        negative && { color: colors.error },
                      ]}
                      numberOfLines={1}
                      adjustsFontSizeToFit
                    >
                      {formatMoney(w.balance)}
                    </Text>
                  </View>

                  {/* Porsi dari total */}
                  {w.includeInTotal && !negative ? (
                    <View style={styles.shareRow}>
                      <View style={styles.track}>
                        <View
                          style={[styles.fill, { width: `${share * 100}%` }]}
                        />
                      </View>
                      <Text style={styles.shareText}>
                        {Math.round(share * 100)}% dari total
                      </Text>
                    </View>
                  ) : null}
                </View>
              );
            })}
          </View>
        </>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  /* daftar dompet */
  stack: { gap: space.sm + 4 },
  wCard: {
    padding: space.md,
    gap: space.md,
    borderRadius: R,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.surface,
  },
  wTop: { flexDirection: "row", alignItems: "center", gap: space.md - 2 },
  body: { flex: 1, gap: 2, minWidth: 0 },
  name: { fontSize: 15, fontWeight: "600", color: colors.ink },
  meta: { fontSize: 12, color: colors.muted },
  tag: {
    fontSize: 10,
    fontWeight: "600",
    color: colors.muted,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: R - 2,
    overflow: "hidden",
    backgroundColor: colors.paper,
  },
  iconBtn: {
    width: 28,
    height: 28,
    marginRight: -6,
    alignItems: "center",
    justifyContent: "center",
  },
  balanceLabel: { fontSize: 11, color: colors.muted },
  balance: {
    fontSize: 17,
    lineHeight: 30,
    fontWeight: "600",
    letterSpacing: -0.3,
    color: colors.ink,
  },
  shareRow: { flexDirection: "row", alignItems: "center", gap: 10 },
  track: {
    flex: 1,
    height: 6,
    borderRadius: 3,
    backgroundColor: colors.track,
    overflow: "hidden",
  },
  fill: { height: 6, borderRadius: 3, backgroundColor: colors.primary },
  shareText: { fontSize: 11, color: colors.muted },
  /* header */
  headerRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: space.sm + 2,
  },
  headerActions: {
    flexDirection: "row",
    alignItems: "center",
    gap: space.sm,
  },
  title: {
    fontSize: 16,
    lineHeight: 28,
    fontWeight: "500",
    letterSpacing: -0.3,
    color: colors.ink,
  },
  addBtn: {
    width: BTN_H,
    height: BTN_H,
    borderRadius: R,
    backgroundColor: colors.primary,
    alignItems: "center",
    justifyContent: "center",
  },

  /* ringkasan */
  summary: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: space.md,
    paddingHorizontal: space.sm,
    borderRadius: R,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.surface,
  },
  stat: {
    flex: 1,
    alignItems: "center",
    marginBottom: -4,
    gap: 2,
    paddingHorizontal: 4,
  },
  statLabel: { fontSize: 11, color: colors.muted },
  statValue: { fontSize: 14, fontWeight: "700", color: colors.ink },
  statSub: { fontSize: 11, color: colors.muted, marginBottom: 10 },
  statLine: {
    width: StyleSheet.hairlineWidth,
    alignSelf: "stretch",
    backgroundColor: colors.line,
  },

  /* grup */
  group: { gap: space.sm },
  groupHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: space.sm,
    paddingHorizontal: 2,
  },
  groupTitleWrap: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  groupTitle: { fontSize: 14, fontWeight: "600", color: colors.ink },
  groupTotal: { fontSize: 12, fontWeight: "600", color: colors.muted },
  card: {
    paddingHorizontal: space.md,
    paddingVertical: 2,
    borderRadius: R,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.surface,
  },

  /* baris dompet */
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: space.md - 2,
    paddingVertical: 12,
  },
  metaRow: { flexDirection: "row", alignItems: "center", gap: 6 },
});
