import { Ionicons } from "@expo/vector-icons";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Pressable, StyleSheet, Switch, Text, View } from "react-native";
import { BottomSheet } from "../../../components/BottomSheet";
import {
  categoryLabel,
  CategoryIconName,
  Glyph,
} from "../../../components/CategoryGlyph";
import { InputField, SaveButton } from "../../../components/FormKit";
import { InlineState } from "../../../components/InlineState";
import {
  confirmAction,
  Loading,
  Screen,
  ScreenHeader,
  showMessage,
} from "../../../components/SpaceUI";
import { FormError } from "../../../components/TextField";
import { financeApi, type Category } from "../../../lib/finance";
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

const R = 4;
type CatType = "INCOME" | "EXPENSE";

export default function CategoriesScreen() {
  const { t } = useTranslation();
  const colors = useColors();
  const styles = useThemedStyles(createStyles);
  const { active } = useSpaces();
  const spaceId = active?.id ?? null;

  const [tab, setTab] = useState<CatType>("EXPENSE");
  const [sheetOpen, setSheetOpen] = useState(false);
  const [editing, setEditing] = useState<Category | null>(null);
  const [name, setName] = useState("");
  const [essential, setEssential] = useState(false);
  const [nameError, setNameError] = useState<string | undefined>();
  const [formError, setFormError] = useState<string | undefined>();
  const [submitting, setSubmitting] = useState(false);

  const { data, error, loading, refreshing, refresh, reload, retry } = useLoad(
    () => (spaceId ? financeApi.categories(spaceId) : Promise.resolve(null)),
    [spaceId],
  );

  const canAdd = !!active && hasRole(active.role, "MEMBER");
  const canManage = !!active && hasRole(active.role, "ADMIN");
  const items = (data ?? []).filter((c) => c.type === tab);

  const tr = (key: string, fallback: string) =>
    t(key, { defaultValue: fallback });

  function openAdd() {
    setEditing(null);
    setName("");
    setEssential(false);
    setNameError(undefined);
    setFormError(undefined);
    setSheetOpen(true);
  }

  function openEdit(c: Category) {
    if (!canManage) return;
    setEditing(c);
    setName(c.name);
    setEssential(c.isEssential);
    setNameError(undefined);
    setFormError(undefined);
    setSheetOpen(true);
  }

  async function onSubmit() {
    if (submitting || !spaceId) return;
    const trimmed = name.trim();
    if (!trimmed)
      return setNameError(tr("categories.errName", "Nama wajib diisi"));
    setNameError(undefined);
    setFormError(undefined);
    setSubmitting(true);
    try {
      if (editing) {
        await financeApi.updateCategory(spaceId, editing.id, {
          name: trimmed,
          isEssential: editing.type === "EXPENSE" ? essential : undefined,
        });
      } else {
        await financeApi.createCategory(spaceId, {
          name: trimmed,
          type: tab,
          isEssential: tab === "EXPENSE" ? essential : false,
        });
      }
      setSheetOpen(false);
      reload();
    } catch (e) {
      setFormError(formErrorMessage(e));
    } finally {
      setSubmitting(false);
    }
  }

  async function onArchive() {
    if (!editing || !spaceId) return;
    const ok = await confirmAction(
      tr("categories.confirmTitle", "Arsipkan kategori?"),
      tr(
        "categories.confirmBody",
        "Transaksi lama tetap memakai kategori ini, tapi kategori tidak muncul lagi di pilihan.",
      ),
      tr("categories.confirmAction", "Arsipkan"),
    );
    if (!ok) return;
    setSubmitting(true);
    try {
      await financeApi.archiveCategory(spaceId, editing.id);
      setSheetOpen(false);
      reload();
    } catch (e) {
      showMessage(
        tr("categories.failTitle", "Gagal mengarsipkan"),
        formErrorMessage(e),
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Screen
      refreshing={refreshing}
      onRefresh={refresh}
      footer={
        canAdd ? (
          <SaveButton
            title={tr("categories.add", "Tambah kategori")}
            onPress={openAdd}
          />
        ) : undefined
      }
    >
      <ScreenHeader
        title={tr("categories.title", "Kategori")}
        subtitle={active?.name}
      />

      <View style={styles.tabs} accessibilityRole="tablist">
        {(["EXPENSE", "INCOME"] as CatType[]).map((k) => {
          const on = tab === k;
          return (
            <Pressable
              key={k}
              onPress={() => setTab(k)}
              accessibilityRole="tab"
              accessibilityState={{ selected: on }}
              style={[styles.tab, on && styles.tabOn]}
            >
              <Text style={[styles.tabText, on && { color: colors.onPrimary }]}>
                {k === "EXPENSE"
                  ? tr("categories.expense", "Pengeluaran")
                  : tr("categories.income", "Pemasukan")}
              </Text>
            </Pressable>
          );
        })}
      </View>

      {loading ? (
        <Loading />
      ) : error && !data ? (
        <InlineState
          icon="cloud-offline-outline"
          title={tr("categories.loadError", "Gagal memuat kategori")}
          body={error.message}
          action={{
            label: t("common.retry"),
            onPress: retry,
            variant: "ghost",
          }}
        />
      ) : items.length === 0 ? (
        <InlineState
          icon="pricetags-outline"
          title={tr("categories.empty", "Belum ada kategori")}
          body={
            canAdd
              ? tr(
                  "categories.emptyBody",
                  "Tambah kategori lewat tombol di bawah.",
                )
              : ""
          }
        />
      ) : (
        <View style={styles.stack}>
          {items.map((c) => (
            <Pressable
              key={c.id}
              onPress={() => openEdit(c)}
              disabled={!canManage}
              accessibilityRole="button"
              style={({ pressed }) => [styles.row, pressed && { opacity: 0.8 }]}
            >
              <Glyph name={CategoryIconName(c.icon)} size={36} />
              <View style={styles.body}>
                <Text style={styles.name} numberOfLines={1}>
                  {categoryLabel(c.name)}
                </Text>
                {c.isEssential ? (
                  <Text style={styles.meta}>
                    {tr("categories.essential", "Kebutuhan pokok")}
                  </Text>
                ) : null}
              </View>
              {canManage ? (
                <Ionicons
                  name="chevron-forward"
                  size={18}
                  color={colors.muted}
                />
              ) : null}
            </Pressable>
          ))}
        </View>
      )}

      <BottomSheet
        visible={sheetOpen}
        onClose={() => setSheetOpen(false)}
        title={
          editing
            ? tr("categories.editTitle", "Ubah kategori")
            : tr("categories.addTitle", "Kategori baru")
        }
      >
        <View style={{ gap: space.md }}>
          <FormError message={formError} />
          <InputField
            label={tr("categories.nameLabel", "Nama")}
            value={name}
            onChangeText={(v) => {
              setName(v);
              setNameError(undefined);
            }}
            error={nameError}
            maxLength={30}
          />
          {(editing ? editing.type : tab) === "EXPENSE" ? (
            <View style={styles.switchRow}>
              <View style={{ flex: 1 }}>
                <Text style={styles.name}>
                  {tr("categories.essentialLabel", "Kebutuhan pokok")}
                </Text>
                <Text style={styles.meta}>
                  {tr(
                    "categories.essentialHint",
                    "Misalnya makan, transport, tagihan",
                  )}
                </Text>
              </View>
              <Switch value={essential} onValueChange={setEssential} />
            </View>
          ) : null}
          <SaveButton
            title={t("common.save")}
            onPress={onSubmit}
            loading={submitting}
          />
          {editing ? (
            <Pressable
              onPress={onArchive}
              disabled={submitting}
              accessibilityRole="button"
              style={styles.archiveBtn}
            >
              <Ionicons name="archive-outline" size={16} color={colors.error} />
              <Text style={[styles.name, { color: colors.error }]}>
                {tr("categories.archive", "Arsipkan kategori")}
              </Text>
            </Pressable>
          ) : null}
        </View>
      </BottomSheet>
    </Screen>
  );
}

const createStyles = (c: Colors) =>
  StyleSheet.create({
    tabs: {
      flexDirection: "row",
      padding: 3,
      gap: 3,
      borderRadius: R,
      borderWidth: 1,
      borderColor: c.line,
      backgroundColor: c.surface,
    },
    tab: {
      flex: 1,
      height: 34,
      alignItems: "center",
      justifyContent: "center",
      borderRadius: R - 1,
    },
    tabOn: { backgroundColor: c.primary },
    tabText: { fontSize: 13, fontWeight: "600", color: c.muted },
    stack: { gap: space.sm },
    row: {
      flexDirection: "row",
      alignItems: "center",
      gap: space.md - 2,
      padding: space.sm + 2,
      borderRadius: R,
      borderWidth: 1,
      borderColor: c.line,
      backgroundColor: c.surface,
    },
    body: { flex: 1, gap: 2, minWidth: 0 },
    name: { fontSize: 14, fontWeight: "600", color: c.ink },
    meta: { fontSize: 12, color: c.muted },
    switchRow: { flexDirection: "row", alignItems: "center", gap: space.sm },
    archiveBtn: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: 6,
      height: 40,
    },
  });
