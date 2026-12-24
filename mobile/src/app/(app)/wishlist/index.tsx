import { MaterialCommunityIcons } from "@expo/vector-icons";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { BottomSheet } from "../../../components/BottomSheet";
import { InputField, SaveButton } from "../../../components/FormKit";
import { InlineState } from "../../../components/InlineState";
import { PrivacyToggle } from "../../../components/PrivacyToggle";
import {
  confirmAction,
  Loading,
  Screen,
  ScreenHeader,
  showMessage,
} from "../../../components/SpaceUI";
import { financeApi, type WishItem } from "../../../lib/finance";
import { digitsOnly, groupThousands } from "../../../lib/format";
import { usePrivacy } from "../../../lib/privacy";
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
const DAYS = [1, 3, 7, 14, 30];
const DAY_MS = 86_400_000;

const daysLeft = (iso: string) =>
  Math.max(0, Math.ceil((new Date(iso).getTime() - Date.now()) / DAY_MS));

function DayChips({
  value,
  onChange,
}: {
  value: number;
  onChange: (d: number) => void;
}) {
  const { t } = useTranslation();
  const styles = useThemedStyles(createStyles);
  return (
    <View style={styles.chips} accessibilityRole="radiogroup">
      {DAYS.map((d) => {
        const sel = d === value;
        return (
          <Pressable
            key={d}
            onPress={() => onChange(d)}
            accessibilityRole="radio"
            accessibilityState={{ selected: sel }}
            style={[styles.chip, sel && styles.chipActive]}
          >
            <Text style={[styles.chipText, sel && styles.chipTextActive]}>
              {t("wishlist.days", { count: d, defaultValue: `${d} hari` })}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

function WishCard({
  item,
  busy,
  canBuy,
  onBuy,
  onExtend,
  onCancel,
  onDelete,
}: {
  item: WishItem;
  busy: boolean;
  canBuy: boolean;
  onBuy: () => void;
  onExtend: () => void;
  onCancel: () => void;
  onDelete: () => void;
}) {
  const { t } = useTranslation();
  const c = useColors();
  const styles = useThemedStyles(createStyles);
  const { money } = usePrivacy();

  const open = item.status === "WAITING" || item.status === "READY";
  const ready = item.status === "READY";
  const left = daysLeft(item.remindAt);

  const tone =
    item.status === "READY"
      ? c.primary
      : item.status === "PURCHASED"
        ? c.positive
        : c.muted;
  const statusText =
    item.status === "WAITING"
      ? t("wishlist.status.waiting", {
          count: left,
          defaultValue: `Tunggu ${left} hari lagi`,
        })
      : t(`wishlist.status.${item.status.toLowerCase()}`, {
          defaultValue: item.status,
        });

  return (
    <View style={[styles.card, !open && { opacity: 0.7 }]}>
      <View style={styles.top}>
        <View style={{ flex: 1, gap: 2, minWidth: 0 }}>
          <Text style={styles.name} numberOfLines={1}>
            {item.name}
          </Text>
          <Text style={[styles.status, { color: tone }]} numberOfLines={1}>
            {statusText}
          </Text>
        </View>
        <Text style={styles.price} numberOfLines={1}>
          {money(item.estimatedPrice)}
        </Text>
      </View>

      {item.reason ? (
        <Text style={styles.reason} numberOfLines={2}>
          {item.reason}
        </Text>
      ) : null}

      {open ? (
        <View style={styles.actions}>
          {ready && canBuy ? (
            <Pressable
              disabled={busy}
              onPress={onBuy}
              accessibilityRole="button"
              style={({ pressed }) => [
                styles.btn,
                styles.btnPrimary,
                pressed && { opacity: 0.7 },
              ]}
            >
              <Text style={[styles.btnText, { color: c.onPrimary }]}>
                {t("wishlist.buy", { defaultValue: "Beli" })}
              </Text>
            </Pressable>
          ) : null}
          <Pressable
            disabled={busy}
            onPress={onExtend}
            accessibilityRole="button"
            style={({ pressed }) => [styles.btn, pressed && { opacity: 0.7 }]}
          >
            <Text style={styles.btnText}>
              {t("wishlist.extend", { defaultValue: "Perpanjang" })}
            </Text>
          </Pressable>
          <Pressable
            disabled={busy}
            onPress={onCancel}
            accessibilityRole="button"
            style={({ pressed }) => [styles.btn, pressed && { opacity: 0.7 }]}
          >
            <Text style={styles.btnText}>
              {t("wishlist.cancel", { defaultValue: "Batal beli" })}
            </Text>
          </Pressable>
        </View>
      ) : item.status === "CANCELLED" ? (
        <Text style={styles.reason}>
          {t("wishlist.heldBack", {
            defaultValue: "Berhasil ditahan",
          })}
        </Text>
      ) : null}

      {item.status !== "PURCHASED" &&
      item.status !== "CANCELLED" ? null : item.status === "CANCELLED" ? (
        <Pressable
          onPress={onDelete}
          hitSlop={8}
          accessibilityRole="button"
          accessibilityLabel={t("wishlist.deleteA11y", {
            name: item.name,
            defaultValue: `Hapus ${item.name}`,
          })}
          style={styles.trash}
        >
          <MaterialCommunityIcons
            name="trash-can-outline"
            size={16}
            color={c.muted}
          />
        </Pressable>
      ) : null}
    </View>
  );
}

export default function WishlistScreen() {
  const { t } = useTranslation();
  const c = useColors();
  const styles = useThemedStyles(createStyles);
  const { money } = usePrivacy();
  const { active } = useSpaces();
  const spaceId = active?.id ?? null;
  const canBuy = !!active && hasRole(active.role, "MEMBER");

  const { data, error, loading, refreshing, refresh, reload, retry } = useLoad(
    () => (spaceId ? financeApi.wishlist(spaceId) : Promise.resolve(null)),
    [spaceId],
  );
  const wallets = useLoad(
    () => (spaceId ? financeApi.wallets(spaceId) : Promise.resolve([])),
    [spaceId],
  );

  const [busy, setBusy] = useState<string | null>(null);

  // form tambah
  const [addOpen, setAddOpen] = useState(false);
  const [name, setName] = useState("");
  const [priceText, setPriceText] = useState("");
  const [reason, setReason] = useState("");
  const [days, setDays] = useState(7);
  const [formErr, setFormErr] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  // perpanjang
  const [extendItem, setExtendItem] = useState<WishItem | null>(null);
  const [extendDays, setExtendDays] = useState(7);

  // beli
  const [buyItem, setBuyItem] = useState<WishItem | null>(null);
  const [walletId, setWalletId] = useState<string | null>(null);

  const items = data?.items ?? [];
  const summary = data?.summary;

  function resetForm() {
    setName("");
    setPriceText("");
    setReason("");
    setDays(7);
    setFormErr(null);
  }

  async function submitAdd() {
    if (!spaceId || saving) return;
    const price = Number(digitsOnly(priceText));
    if (!name.trim())
      return setFormErr(
        t("wishlist.errName", { defaultValue: "Isi nama barang" }),
      );
    if (!price)
      return setFormErr(
        t("wishlist.errPrice", { defaultValue: "Masukkan perkiraan harga" }),
      );
    setSaving(true);
    setFormErr(null);
    try {
      await financeApi.createWish(spaceId, {
        name: name.trim(),
        estimatedPrice: price,
        reason: reason.trim() || undefined,
        coolingDays: days,
      });
      setAddOpen(false);
      resetForm();
      reload();
    } catch (e) {
      setFormErr(formErrorMessage(e));
    } finally {
      setSaving(false);
    }
  }

  async function cancel(item: WishItem) {
    if (!spaceId) return;
    const ok = await confirmAction(
      t("wishlist.cancelTitle", { defaultValue: "Batal beli?" }),
      t("wishlist.cancelBody", {
        name: item.name,
        defaultValue: `${item.name} dihitung sebagai uang yang berhasil kamu tahan.`,
        interpolation: { escapeValue: false },
      }),
      t("wishlist.cancelAction", { defaultValue: "Ya, batal" }),
    );
    if (!ok) return;
    setBusy(item.id);
    try {
      await financeApi.cancelWish(spaceId, item.id);
      reload();
    } catch (e) {
      showMessage(
        t("wishlist.failTitle", { defaultValue: "Gagal" }),
        formErrorMessage(e),
      );
    } finally {
      setBusy(null);
    }
  }

  async function remove(item: WishItem) {
    if (!spaceId) return;
    const ok = await confirmAction(
      t("wishlist.deleteTitle", { defaultValue: "Hapus dari daftar?" }),
      t("wishlist.deleteBody", {
        defaultValue: "Jumlah uang yang ditahan akan berkurang.",
      }),
      t("wishlist.deleteAction", { defaultValue: "Hapus" }),
    );
    if (!ok) return;
    setBusy(item.id);
    try {
      await financeApi.deleteWish(spaceId, item.id);
      reload();
    } catch (e) {
      showMessage(
        t("wishlist.failTitle", { defaultValue: "Gagal" }),
        formErrorMessage(e),
      );
    } finally {
      setBusy(null);
    }
  }

  async function confirmExtend() {
    if (!spaceId || !extendItem) return;
    setBusy(extendItem.id);
    try {
      await financeApi.extendWish(spaceId, extendItem.id, extendDays);
      setExtendItem(null);
      reload();
    } catch (e) {
      showMessage(
        t("wishlist.failTitle", { defaultValue: "Gagal" }),
        formErrorMessage(e),
      );
    } finally {
      setBusy(null);
    }
  }

  async function confirmBuy() {
    if (!spaceId || !buyItem) return;
    const wid = walletId ?? wallets.data?.[0]?.id;
    if (!wid) {
      showMessage(
        t("wishlist.failTitle", { defaultValue: "Gagal" }),
        t("wishlist.errWallet", {
          defaultValue: "Buat dompet terlebih dahulu",
        }),
      );
      return;
    }
    setBusy(buyItem.id);
    try {
      await financeApi.purchaseWish(spaceId, buyItem.id, { walletId: wid });
      setBuyItem(null);
      reload();
    } catch (e) {
      showMessage(
        t("wishlist.failTitle", { defaultValue: "Gagal" }),
        formErrorMessage(e),
      );
    } finally {
      setBusy(null);
    }
  }

  const hasOpen = items.some(
    (i) => i.status === "WAITING" || i.status === "READY",
  );

  return (
    <Screen
      refreshing={refreshing}
      onRefresh={() => {
        refresh();
        wallets.reload();
      }}
      footer={
        canBuy ? (
          <SaveButton
            title={t("wishlist.add", { defaultValue: "Tambah ke wishlist" })}
            onPress={() => {
              resetForm();
              setAddOpen(true);
            }}
          />
        ) : undefined
      }
    >
      <ScreenHeader
        title={t("wishlist.title", { defaultValue: "Wishlist" })}
        subtitle={t("wishlist.subtitle", {
          defaultValue: "Tunda dulu sebelum membeli",
        })}
      />

      {loading ? (
        <Loading />
      ) : error && !data ? (
        <InlineState
          icon="cloud-off-outline"
          title={t("wishlist.loadError", {
            defaultValue: "Gagal memuat wishlist",
          })}
          body={error.message}
          action={{
            label: t("common.retry"),
            onPress: retry,
            variant: "ghost",
          }}
        />
      ) : (
        <>
          <View style={styles.summary}>
            <View style={{ flex: 1, gap: 2 }}>
              <Text style={styles.sumLabel}>
                {t("wishlist.saved", {
                  defaultValue: "Uang yang berhasil ditahan",
                })}
              </Text>
              <Text
                style={styles.sumValue}
                numberOfLines={1}
                adjustsFontSizeToFit
              >
                {money(summary?.saved ?? 0)}
              </Text>
              <Text style={styles.sumLabel}>
                {t("wishlist.counts", {
                  waiting: summary?.waiting ?? 0,
                  ready: summary?.ready ?? 0,
                  defaultValue: `${summary?.waiting ?? 0} menunggu - ${summary?.ready ?? 0} siap diputuskan`,
                })}
              </Text>
            </View>
            <PrivacyToggle />
          </View>

          {items.length === 0 ? (
            <InlineState
              icon="heart-outline"
              title={t("wishlist.empty.title", {
                defaultValue: "Belum ada barang incaran",
              })}
              body={t("wishlist.empty.body", {
                defaultValue:
                  "Catat barang yang ingin dibeli, tunggu beberapa hari, lalu putuskan dengan kepala dingin.",
              })}
            />
          ) : (
            <View style={styles.stack}>
              {items.map((it) => (
                <WishCard
                  key={it.id}
                  item={it}
                  busy={busy === it.id}
                  canBuy={canBuy}
                  onBuy={() => {
                    setWalletId(null);
                    setBuyItem(it);
                  }}
                  onExtend={() => {
                    setExtendDays(7);
                    setExtendItem(it);
                  }}
                  onCancel={() => cancel(it)}
                  onDelete={() => remove(it)}
                />
              ))}
              {!hasOpen ? null : (
                <Text style={styles.note}>
                  {t("wishlist.note", {
                    defaultValue:
                      "Membeli setelah menunggu bukan kegagalan. Itu keputusan yang sudah dipikirkan.",
                  })}
                </Text>
              )}
            </View>
          )}
        </>
      )}

      {/* Tambah */}
      <BottomSheet
        visible={addOpen}
        onClose={() => setAddOpen(false)}
        title={t("wishlist.add", { defaultValue: "Tambah ke wishlist" })}
        subtitle={t("wishlist.addSubtitle", {
          defaultValue: "Cukup nama dan perkiraan harga",
        })}
      >
        <View style={{ gap: space.md }}>
          {formErr ? <Text style={styles.err}>{formErr}</Text> : null}
          <InputField
            label={t("wishlist.name", { defaultValue: "Nama barang" })}
            value={name}
            onChangeText={setName}
            maxLength={80}
            placeholder={t("wishlist.namePh", {
              defaultValue: "mis. Sepatu lari",
            })}
          />
          <InputField
            label={t("wishlist.price", { defaultValue: "Perkiraan harga" })}
            prefix="Rp"
            value={groupThousands(digitsOnly(priceText))}
            onChangeText={(v) => setPriceText(digitsOnly(v))}
            keyboardType="number-pad"
            inputMode="numeric"
            maxLength={18}
            placeholder="0"
          />
          <InputField
            label={t("wishlist.reason", { defaultValue: "Alasan (opsional)" })}
            value={reason}
            onChangeText={setReason}
            maxLength={300}
          />
          <View style={{ gap: 6 }}>
            <Text style={styles.label}>
              {t("wishlist.wait", { defaultValue: "Masa tunggu" })}
            </Text>
            <DayChips value={days} onChange={setDays} />
          </View>
          <SaveButton
            title={t("common.save")}
            onPress={submitAdd}
            loading={saving}
          />
        </View>
      </BottomSheet>

      {/* Perpanjang */}
      <BottomSheet
        visible={!!extendItem}
        onClose={() => setExtendItem(null)}
        title={t("wishlist.extend", { defaultValue: "Perpanjang" })}
        subtitle={extendItem?.name}
      >
        <View style={{ gap: space.md }}>
          <DayChips value={extendDays} onChange={setExtendDays} />
          <SaveButton
            title={t("common.save")}
            onPress={confirmExtend}
            loading={!!extendItem && busy === extendItem.id}
          />
        </View>
      </BottomSheet>

      {/* Beli */}
      <BottomSheet
        visible={!!buyItem}
        onClose={() => setBuyItem(null)}
        title={t("wishlist.buy", { defaultValue: "Beli" })}
        subtitle={
          buyItem
            ? `${buyItem.name} - ${money(buyItem.estimatedPrice)}`
            : undefined
        }
      >
        <View style={{ gap: space.md }}>
          <Text style={styles.label}>{t("billCal.form.paidFrom")}</Text>
          <View style={styles.chips} accessibilityRole="radiogroup">
            {(wallets.data ?? []).map((w) => {
              const sel = (walletId ?? wallets.data?.[0]?.id) === w.id;
              return (
                <Pressable
                  key={w.id}
                  onPress={() => setWalletId(w.id)}
                  accessibilityRole="radio"
                  accessibilityState={{ selected: sel }}
                  style={[styles.chip, sel && styles.chipActive]}
                >
                  <Text style={[styles.chipText, sel && styles.chipTextActive]}>
                    {w.name}
                  </Text>
                </Pressable>
              );
            })}
          </View>
          <Text style={styles.reason}>
            {t("wishlist.buyHint", {
              defaultValue:
                "Dicatat sebagai pengeluaran terencana dengan harga perkiraan.",
            })}
          </Text>
          <SaveButton
            title={t("wishlist.buyConfirm", {
              defaultValue: "Catat pembelian",
            })}
            onPress={confirmBuy}
            loading={!!buyItem && busy === buyItem.id}
          />
        </View>
      </BottomSheet>
    </Screen>
  );
}

const createStyles = (c: Colors) =>
  StyleSheet.create({
    stack: { gap: space.sm + 2 },
    summary: {
      flexDirection: "row",
      alignItems: "flex-start",
      gap: space.md,
      padding: space.md,
      borderRadius: R,
      borderWidth: 1,
      borderColor: c.line,
      backgroundColor: c.surface,
    },
    sumLabel: { fontSize: 12, color: c.muted },
    sumValue: {
      fontSize: 22,
      fontWeight: "700",
      letterSpacing: -0.3,
      color: c.ink,
    },
    card: {
      padding: space.md,
      gap: space.sm,
      borderRadius: R,
      borderWidth: 1,
      borderColor: c.line,
      backgroundColor: c.surface,
    },
    top: { flexDirection: "row", alignItems: "center", gap: space.sm },
    name: { fontSize: 15, fontWeight: "600", color: c.ink },
    status: { fontSize: 12, fontWeight: "500" },
    price: { maxWidth: "42%", fontSize: 14, fontWeight: "700", color: c.ink },
    reason: { fontSize: 12, color: c.muted },
    actions: { flexDirection: "row", gap: space.sm, flexWrap: "wrap" },
    btn: {
      minHeight: 32,
      paddingHorizontal: space.md,
      borderRadius: R,
      borderWidth: 1,
      borderColor: c.line,
      backgroundColor: c.surface,
      alignItems: "center",
      justifyContent: "center",
    },
    btnPrimary: { backgroundColor: c.primary, borderColor: c.primary },
    btnText: { fontSize: 13, fontWeight: "500", color: c.ink },
    trash: { position: "absolute", right: 10, bottom: 10 },
    note: { fontSize: 12, lineHeight: 17, color: c.muted, textAlign: "center" },
    label: { fontSize: 14, fontWeight: "600", color: c.ink },
    err: { fontSize: 12, color: c.error },
    chips: { flexDirection: "row", flexWrap: "wrap", gap: space.sm },
    chip: {
      paddingHorizontal: space.md,
      paddingVertical: 6,
      borderRadius: 999,
      borderWidth: 1,
      borderColor: c.line,
      backgroundColor: c.surface,
    },
    chipActive: { backgroundColor: c.primary, borderColor: c.primary },
    chipText: { fontSize: 13, fontWeight: "500", color: c.ink },
    chipTextActive: { color: c.onPrimary },
  });
