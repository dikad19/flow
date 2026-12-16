import { MaterialCommunityIcons } from "@expo/vector-icons";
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

const TABS: [CatType, string, string][] = [
  ["EXPENSE", "categories.expense", "Pengeluaran"],
  ["INCOME", "categories.income", "Pemasukan"],
];

type Form = {
  name: string;
  essential: boolean;
  nameError?: string;
  formError?: string;
};
const EMPTY: Form = { name: "", essential: false };

export default function CategoriesScreen() {
  const { t } = useTranslation();
  const colors = useColors();
  const styles = useThemedStyles(createStyles);
  const { active } = useSpaces();
  const spaceId = active?.id ?? null;

  const [tab, setTab] = useState<CatType>("EXPENSE");
  const [sheetOpen, setSheetOpen] = useState(false);
  const [editing, setEditing] = useState<Category | null>(null);
  const [form, setForm] = useState<Form>(EMPTY);
  const [submitting, setSubmitting] = useState(false);
  const patch = (p: Partial<Form>) => setForm((f) => ({ ...f, ...p }));

  const { data, error, loading, refreshing, refresh, reload, retry } = useLoad(
    () => (spaceId ? financeApi.categories(spaceId) : Promise.resolve(null)),
    [spaceId],
  );

  const canAdd = !!active && hasRole(active.role, "MEMBER");
  const canManage = !!active && hasRole(active.role, "ADMIN");
  const items = (data ?? []).filter((c) => c.type === tab);
  const isExpense = (editing ? editing.type : tab) === "EXPENSE";

  const tr = (key: string, fallback: string) =>
    t(key, { defaultValue: fallback });

  const openSheet = (c: Category | null = null) => {
    setEditing(c);
    setForm({
      ...EMPTY,
      name: c?.name ?? "",
      essential: c?.isEssential ?? false,
    });
    setSheetOpen(true);
  };

  const done = () => {
    setSheetOpen(false);
    reload();
  };

  async function onSubmit() {
    if (submitting || !spaceId) return;
    const name = form.name.trim();
    if (!name)
      return patch({ nameError: tr("categories.errName", "Nama wajib diisi") });
    patch({ nameError: undefined, formError: undefined });
    setSubmitting(true);
    try {
      if (editing) {
        await financeApi.updateCategory(spaceId, editing.id, {
          name,
          isEssential: isExpense ? form.essential : undefined,
        });
      } else {
        await financeApi.createCategory(spaceId, {
          name,
          type: tab,
          isEssential: isExpense && form.essential,
        });
      }
      done();
    } catch (e) {
      patch({ formError: formErrorMessage(e) });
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
      done();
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
            onPress={() => openSheet()}
          />
        ) : undefined
      }
    >
      <ScreenHeader
        title={tr("categories.title", "Kategori")}
        subtitle={active?.name}
      />

      <View style={styles.tabs} accessibilityRole="tablist">
        {TABS.map(([k, key, fallback]) => {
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
                {tr(key, fallback)}
              </Text>
            </Pressable>
          );
        })}
      </View>

      {loading ? (
        <Loading />
      ) : error && !data ? (
        <InlineState
          icon="cloud-off-outline"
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
          icon="tag-multiple-outline"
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
              onPress={() => openSheet(c)}
              disabled={!canManage}
              accessibilityRole="button"
              style={({ pressed }) => [styles.row, pressed && { opacity: 0.8 }]}
            >
              <Glyph name={CategoryIconName(c.icon)} size={32} />
              <View style={styles.body}>
                <Text style={styles.name} numberOfLines={1}>
                  {categoryLabel(c.name)}
                </Text>
                {c.isEssential && (
                  <Text style={styles.meta}>
                    {tr("categories.essential", "Kebutuhan pokok")}
                  </Text>
                )}
              </View>
              {canManage && (
                <MaterialCommunityIcons
                  name="chevron-right"
                  size={14}
                  color={colors.muted}
                />
              )}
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
          <FormError message={form.formError} />
          <InputField
            label={tr("categories.nameLabel", "Nama")}
            value={form.name}
            onChangeText={(name) => patch({ name, nameError: undefined })}
            error={form.nameError}
            maxLength={30}
          />
          {isExpense && (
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
              <Switch
                value={form.essential}
                onValueChange={(essential) => patch({ essential })}
                trackColor={{ false: colors.line, true: colors.primary }}
                thumbColor="#FFFFFF"
                {...{ activeThumbColor: "#FFFFFF" }}
              />
            </View>
          )}
          <SaveButton
            title={t("common.save")}
            onPress={onSubmit}
            loading={submitting}
          />
          {editing && (
            <Pressable
              onPress={onArchive}
              disabled={submitting}
              accessibilityRole="button"
              style={styles.archiveBtn}
            >
              <MaterialCommunityIcons name="archive-outline" size={14} color={colors.error} />
              <Text style={[styles.name, { color: colors.error }]}>
                {tr("categories.archive", "Arsipkan kategori")}
              </Text>
            </Pressable>
          )}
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
