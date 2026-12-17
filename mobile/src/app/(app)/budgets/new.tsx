import { MaterialCommunityIcons } from "@expo/vector-icons";
import { router } from "expo-router";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { BottomSheet } from "../../../components/BottomSheet";
import {
  categoryLabel,
  CategoryIconName,
  Glyph,
} from "../../../components/CategoryGlyph";
import { InputField, SaveButton } from "../../../components/FormKit";
import {
  ErrorState,
  Screen,
  ScreenHeader,
  SectionTitle,
} from "../../../components/SpaceUI";
import { FormError } from "../../../components/TextField";
import {
  BUDGET_PERIOD_LABEL,
  financeApi,
  type BudgetPeriod,
  type Category,
} from "../../../lib/finance";
import { digitsOnly, groupThousands } from "../../../lib/format";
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

// Sama dengan layar Dompet
const R = 4;
const FIELD_H = 40;
const PERIODS = Object.keys(BUDGET_PERIOD_LABEL) as BudgetPeriod[];

function CategoryField({
  category,
  nonEssential,
  onPress,
}: {
  category: Category | null;
  nonEssential: boolean;
  onPress: () => void;
}) {
  const { t } = useTranslation();
  const colors = useColors();
  const styles = useThemedStyles(createStyles);
  return (
    <View style={{ gap: 6 }}>
      <Text style={styles.fieldLabel}>{t("newBudget.category")}</Text>
      <Pressable
        onPress={onPress}
        accessibilityRole="button"
        accessibilityLabel={t("newBudget.categoryA11y")}
        style={({ pressed }) => [styles.fieldBox, pressed && { opacity: 0.8 }]}
      >
        <Glyph
          name={
            category
              ? CategoryIconName(category.icon)
              : nonEssential
                ? "shopping-outline"
                : "chart-donut"
          }
          size={26}
        />
        <Text style={styles.fieldValue} numberOfLines={1}>
          {category
            ? categoryLabel(category.name)
            : nonEssential
              ? t("budgets.nonEssential")
              : t("budgets.allExpenses")}
        </Text>
        <MaterialCommunityIcons
          name="chevron-down"
          size={18}
          color={colors.muted}
        />
      </Pressable>
    </View>
  );
}

function CategoryRow({
  label,
  icon,
  selected,
  onPress,
}: {
  label: string;
  icon: string;
  selected: boolean;
  onPress: () => void;
}) {
  const colors = useColors();
  const styles = useThemedStyles(createStyles);
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="radio"
      accessibilityState={{ selected }}
      style={({ pressed }) => [
        styles.row,
        selected && styles.rowActive,
        pressed && { opacity: 0.8 },
      ]}
    >
      <Glyph name={icon} size={32} />
      <Text
        style={[styles.rowLabel, selected && { color: colors.primary }]}
        numberOfLines={1}
      >
        {label}
      </Text>
      <MaterialCommunityIcons
        name={selected ? "check-circle" : "circle-outline"}
        size={22}
        color={selected ? colors.primary : colors.line}
      />
    </Pressable>
  );
}

/* ---------- Pilihan periode: tiga tombol kompak ---------- */
function PeriodField({
  value,
  onChange,
}: {
  value: BudgetPeriod;
  onChange: (p: BudgetPeriod) => void;
}) {
  const { t } = useTranslation();
  const styles = useThemedStyles(createStyles);
  return (
    <View style={{ gap: 6 }}>
      <Text style={styles.fieldLabel}>{t("newBudget.period")}</Text>
      <View style={styles.segments} accessibilityRole="radiogroup">
        {PERIODS.map((p) => {
          const selected = p === value;
          return (
            <Pressable
              key={p}
              onPress={() => onChange(p)}
              accessibilityRole="radio"
              accessibilityState={{ selected }}
              style={({ pressed }) => [
                styles.segment,
                selected && styles.segmentActive,
                pressed && { opacity: 0.8 },
              ]}
            >
              <Text
                style={[styles.segmentText, selected && styles.segmentTextOn]}
              >
                {t(`budgets.period.${p}`, {
                  defaultValue: BUDGET_PERIOD_LABEL[p],
                })}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

export default function NewBudgetScreen() {
  const { t } = useTranslation();
  const styles = useThemedStyles(createStyles);
  const { active } = useSpaces();
  const spaceId = active?.id ?? null;

  const [category, setCategory] = useState<Category | null>(null);
  const [nonEssential, setNonEssential] = useState(false);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [period, setPeriod] = useState<BudgetPeriod>("MONTHLY");
  const [amountText, setAmountText] = useState("");
  const [thresholdText, setThresholdText] = useState("80");
  const [amountError, setAmountError] = useState<string | undefined>();
  const [thresholdError, setThresholdError] = useState<string | undefined>();
  const [formError, setFormError] = useState<string | undefined>();
  const [submitting, setSubmitting] = useState(false);

  const categories = useLoad(
    () => (spaceId ? financeApi.categories(spaceId) : Promise.resolve(null)),
    [spaceId],
  );
  const expenseCategories = (categories.data ?? []).filter(
    (c) => c.type === "EXPENSE",
  );

  if (!active || !hasRole(active.role, "ADMIN")) {
    return (
      <Screen>
        <ScreenHeader title={t("newBudget.title")} />
        <ErrorState message={t("newBudget.noPermission")} />
      </Screen>
    );
  }

  async function onSubmit() {
    if (submitting || !active) return;
    const amount = Number(digitsOnly(amountText)) || 0;
    const threshold = Number(digitsOnly(thresholdText)) || 0;

    setFormError(undefined);
    if (amount <= 0) return setAmountError(t("newBudget.errAmount"));
    setAmountError(undefined);
    if (threshold < 1 || threshold > 100) {
      return setThresholdError(t("newBudget.errThreshold"));
    }
    setThresholdError(undefined);

    setSubmitting(true);
    try {
      await financeApi.createBudget(active.id, {
        categoryId: category?.id ?? null,
        amount,
        period,
        alertThreshold: threshold,
        nonEssentialOnly: nonEssential,
      });
      if (router.canGoBack()) {
        router.back();
      } else {
        router.replace("/budgets"); // sesuaikan dengan route daftar anggaranmu
      }
    } catch (e) {
      setFormError(formErrorMessage(e));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Screen
      footer={
        <SaveButton
          title={t("common.save")}
          onPress={onSubmit}
          loading={submitting}
        />
      }
    >
      <ScreenHeader
        title={t("newBudget.title")}
        subtitle={t("newBudget.subtitle", {
          name: active.name,
          interpolation: { escapeValue: false },
        })}
      />
      <FormError message={formError} />

      <View style={styles.section}>
        <SectionTitle>{t("newBudget.detail")}</SectionTitle>
        <View style={styles.card}>
          <CategoryField
            category={category}
            nonEssential={nonEssential}
            onPress={() => setPickerOpen(true)}
          />
          <PeriodField value={period} onChange={setPeriod} />

          <InputField
            label={t("newBudget.amount")}
            prefix="Rp"
            placeholder="0"
            value={groupThousands(digitsOnly(amountText))}
            onChangeText={(v) => {
              setAmountText(digitsOnly(v));
              setAmountError(undefined);
            }}
            error={amountError}
            keyboardType="number-pad"
            inputMode="numeric"
            maxLength={16}
          />

          <InputField
            label={t("newBudget.threshold")}
            placeholder="80"
            value={thresholdText}
            onChangeText={(v) => {
              setThresholdText(digitsOnly(v));
              setThresholdError(undefined);
            }}
            error={thresholdError}
            keyboardType="number-pad"
            inputMode="numeric"
            maxLength={3}
          />
        </View>
      </View>

      <BottomSheet
        visible={pickerOpen}
        onClose={() => setPickerOpen(false)}
        title={t("newBudget.pickerTitle")}
        subtitle={t("newBudget.pickerSubtitle")}
      >
        <View style={styles.list} accessibilityRole="radiogroup">
          <CategoryRow
            label={t("budgets.allExpenses")}
            icon="chart-donut"
            selected={category === null && !nonEssential}
            onPress={() => {
              setCategory(null);
              setNonEssential(false);
              setPickerOpen(false);
            }}
          />
          <CategoryRow
            label={t("budgets.nonEssential")}
            icon="shopping-outline"
            selected={category === null && nonEssential}
            onPress={() => {
              setCategory(null);
              setNonEssential(true);
              setPickerOpen(false);
            }}
          />
          {expenseCategories.map((c) => (
            <CategoryRow
              key={c.id}
              label={categoryLabel(c.name)}
              icon={CategoryIconName(c.icon)}
              selected={category?.id === c.id}
              onPress={() => {
                setCategory(c);
                setNonEssential(false);
                setPickerOpen(false);
              }}
            />
          ))}
        </View>
      </BottomSheet>
    </Screen>
  );
}

const createStyles = (c: Colors) =>
  StyleSheet.create({
    section: { gap: space.sm },
    card: {
      gap: space.md,
      padding: space.md,
      borderRadius: R,
      borderWidth: 1,
      borderColor: c.line,
      backgroundColor: c.surface,
    },

    fieldLabel: { fontSize: 14, fontWeight: "600", color: c.ink },
    fieldBox: {
      flexDirection: "row",
      alignItems: "center",
      gap: space.sm,
      minHeight: FIELD_H,
      paddingHorizontal: space.md,
      borderRadius: R,
      borderWidth: 1.5,
      borderColor: c.line,
      backgroundColor: c.surface,
      overflow: "hidden",
    },
    fieldValue: { flex: 1, fontSize: 14, color: c.ink },

    segments: { flexDirection: "row", gap: space.sm },
    segment: {
      flex: 1,
      minHeight: FIELD_H,
      alignItems: "center",
      justifyContent: "center",
      borderRadius: R,
      borderWidth: 1.5,
      borderColor: c.line,
      backgroundColor: c.surface,
    },
    segmentActive: { borderColor: c.primary, backgroundColor: c.paper },
    segmentText: { fontSize: 13, fontWeight: "600", color: c.muted },
    segmentTextOn: { color: c.primary },

    list: { gap: space.sm },
    row: {
      flexDirection: "row",
      alignItems: "center",
      gap: space.sm + 2,
      padding: space.sm + 2,
      borderRadius: R,
      borderWidth: 1,
      borderColor: c.line,
      backgroundColor: c.surface,
    },
    rowActive: { borderColor: c.primary, backgroundColor: c.paper },
    rowLabel: { flex: 1, fontSize: 14, fontWeight: "600", color: c.ink },
  });
