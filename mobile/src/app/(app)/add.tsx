import { MaterialCommunityIcons } from "@expo/vector-icons";
import {
  ActivityIndicator,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  TextInputProps,
  useWindowDimensions,
  Alert,
  View,
} from "react-native";
import { useTranslation } from "react-i18next";
import { BottomSheet } from "../../components/BottomSheet";
import {
  CategoryIconName,
  categoryLabel,
  Glyph,
} from "../../components/CategoryGlyph";
import { InlineState } from "../../components/InlineState";
import {
  Card,
  ErrorState,
  Loading,
  Screen,
  ScreenHeader,
} from "../../components/SpaceUI";
import { FormError } from "../../components/TextField";
import { useAuth } from "../../lib/auth";
import {
  Category,
  CreateTxInput,
  financeApi,
  TX_TYPE_LABEL,
  TxType,
  Wallet,
} from "../../lib/finance";
import {
  digitsOnly,
  groupThousands,
  noonDaysAgo,
  parseIsoDay,
} from "../../lib/format";
import { useSpaces } from "../../lib/SpaceContext";
import { hasRole, spacesApi, SpaceSummary } from "../../lib/spaces";
import {
  space,
  useColors,
  useThemedStyles,
  type Colors,
} from "../../lib/theme";
import { useLoad } from "../../lib/useLoad";
import { formErrorMessage } from "../../lib/validation";
import { ApiError } from "../../lib/api";
import { scanReceipt } from "../../lib/receipt";
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { router, useFocusEffect } from "expo-router";

// Sama dengan /wallets/new: satu ukuran untuk semua field, kartu, dan tombol
const R = 6;
const FIELD_H = 32;
// Satu ukuran teks untuk semua input, placeholder, select, dan prefix
const INPUT_FS = 13;
const LABEL_FS = 12;
const SECTION_FS = 12;
const INPUT_FW = "400" as const;
const webNoOutline = Platform.select({
  web: { outlineStyle: "none" } as object,
});

type IconName = keyof typeof MaterialCommunityIcons.glyphMap;
type DayChoice = "0" | "1" | "2" | "custom";
type Visibility = "SHARED" | "PRIVATE";
type Kind = "PLANNED" | "IMPULSE";
const PAUSE_MIN = 50_000;
type SplitMode = "EQUAL" | "AMOUNT" | "PERCENT";
type Errors = {
  amount?: string;
  wallet?: string;
  toWallet?: string;
  category?: string;
  date?: string;
  split?: string;
  form?: string;
};

// Label jenis diambil dari i18n: addTx.types.<key>
const TYPE_TABS: { key: TxType; icon: IconName }[] = [
  { key: "EXPENSE", icon: "arrow-up" },
  { key: "INCOME", icon: "arrow-down" },
  { key: "TRANSFER", icon: "swap-horizontal" },
];

const DAY_KEYS: DayChoice[] = ["0", "1", "2", "custom"];

/* ---------- Judul section (Amount, Category, Detail) ---------- */
function SectionTitle({ children }: { children: ReactNode }) {
  const styles = useThemedStyles(makeStyles);
  return (
    <Text style={styles.sectionTitle} accessibilityRole="header">
      {children}
    </Text>
  );
}

function TypeTabs({
  value,
  onChange,
}: {
  value: TxType;
  onChange: (t: TxType) => void;
}) {
  const { t } = useTranslation();
  const colors = useColors();
  const styles = useThemedStyles(makeStyles);
  return (
    <View
      style={styles.segment}
      accessibilityRole="radiogroup"
      accessibilityLabel={t("addTx.typeA11y")}
    >
      {TYPE_TABS.map((tab) => {
        const selected = tab.key === value;
        return (
          <Pressable
            key={tab.key}
            onPress={() => onChange(tab.key)}
            accessibilityRole="radio"
            accessibilityState={{ selected }}
            style={({ pressed }) => [
              styles.segItem,
              selected && styles.segItemActive,
              pressed && !selected && { opacity: 0.7 },
            ]}
          >
            <MaterialCommunityIcons
              name={tab.icon}
              size={16}
              color={selected ? "#FFFFFF" : colors.muted}
            />
            <Text
              style={[styles.segText, selected && styles.segTextActive]}
              numberOfLines={1}
            >
              {t(`addTx.types.${tab.key}`, {
                defaultValue: TX_TYPE_LABEL[tab.key],
              })}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

/* ---------- Field teks ---------- */
function InputField({
  label,
  value,
  onChangeText,
  placeholder,
  maxLength,
  error,
  prefix,
  big,
  autoFocus,
  keyboardType,
  inputMode,
  returnKeyType,
  right,
  side,
  hideLabel,
}: {
  label: string;
  hideLabel?: boolean; // label tetap dipakai untuk aksesibilitas, tapi tidak ditampilkan
  value: string;
  onChangeText: (v: string) => void;
  placeholder?: string;
  maxLength?: number;
  error?: string;
  prefix?: string;
  big?: boolean; // nominal utama: kotak dan teks lebih besar
  autoFocus?: boolean;
  keyboardType?: TextInputProps["keyboardType"];
  inputMode?: TextInputProps["inputMode"];
  returnKeyType?: TextInputProps["returnKeyType"];
  right?: ReactNode;
  side?: ReactNode; // tombol di luar kotak input, tingginya mengikuti input
}) {
  const colors = useColors();
  const styles = useThemedStyles(makeStyles);
  const [focused, setFocused] = useState(false);
  return (
    <View style={{ gap: 6 }}>
      {hideLabel ? null : <Text style={styles.fieldLabel}>{label}</Text>}
      <View style={styles.fieldRow}>
        <View
          style={[
            styles.fieldBox,
            { flex: 1, minWidth: 0 },
            big && styles.fieldBoxBig,
            focused && { borderColor: colors.primary },
            !!error && { borderColor: colors.error },
          ]}
        >
          {prefix ? (
            <Text style={[styles.prefix, big && styles.prefixBig]}>
              {prefix}
            </Text>
          ) : null}
          <TextInput
            style={[styles.fieldInput, big && styles.fieldInputBig]}
            value={value}
            onChangeText={onChangeText}
            placeholder={placeholder}
            placeholderTextColor={colors.muted}
            maxLength={maxLength}
            autoFocus={autoFocus}
            keyboardType={keyboardType}
            inputMode={inputMode}
            returnKeyType={returnKeyType}
            onFocus={() => setFocused(true)}
            onBlur={() => setFocused(false)}
            accessibilityLabel={label}
          />
          {right}
        </View>
        {side}
      </View>
      {error ? <Text style={styles.fieldError}>{error}</Text> : null}
    </View>
  );
}

/* ---------- Field pilihan (membuka bottom sheet) ---------- */
function SelectField<T extends string>({
  label,
  sheetTitle,
  value,
  options,
  onChange,
  error,
  half,
}: {
  label: string;
  sheetTitle?: string;
  value: T;
  options: { value: T; label: string }[];
  onChange: (v: T) => void;
  error?: string;
  half?: boolean;
}) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const { height } = useWindowDimensions();
  const current = options.find((o) => o.value === value);
  const colors = useColors();
  const styles = useThemedStyles(makeStyles);
  return (
    <View style={[{ gap: 6 }, half && { flex: 1, minWidth: 0 }]}>
      <Text style={styles.fieldLabel}>{label}</Text>
      <Pressable
        onPress={() => setOpen(true)}
        accessibilityRole="button"
        accessibilityLabel={t("addTx.select.a11y", {
          label,
          value: current?.label ?? t("addTx.select.unselected"),
          interpolation: { escapeValue: false },
        })}
        style={({ pressed }) => [
          styles.fieldBox,
          !!error && { borderColor: colors.error },
          pressed && { opacity: 0.8 },
        ]}
      >
        <Text style={styles.selectValue} numberOfLines={1}>
          {current?.label ?? t("addTx.select.choose")}
        </Text>
        <MaterialCommunityIcons
          name="chevron-down"
          size={16}
          color={colors.muted}
        />
      </Pressable>
      {error ? <Text style={styles.fieldError}>{error}</Text> : null}

      <BottomSheet
        visible={open}
        onClose={() => setOpen(false)}
        title={sheetTitle ?? label}
      >
        <ScrollView
          style={{ maxHeight: height * 0.45 }}
          contentContainerStyle={styles.optionList}
          showsVerticalScrollIndicator={false}
        >
          {options.map((o) => {
            const selected = o.value === value;
            return (
              <Pressable
                key={o.value}
                onPress={() => {
                  onChange(o.value);
                  setOpen(false);
                }}
                accessibilityRole="radio"
                accessibilityState={{ selected }}
                style={({ pressed }) => [
                  styles.optionRow,
                  selected && styles.optionRowActive,
                  pressed && { opacity: 0.8 },
                ]}
              >
                <Text
                  style={[
                    styles.optionLabel,
                    selected && { color: colors.primary },
                  ]}
                  numberOfLines={1}
                >
                  {o.label}
                </Text>
                <MaterialCommunityIcons
                  name={selected ? "check-circle" : "circle-outline"}
                  size={22}
                  color={selected ? colors.primary : colors.line}
                />
              </Pressable>
            );
          })}
        </ScrollView>
      </BottomSheet>
    </View>
  );
}

const CAT_LIMIT = 8;

function CategoryPicker({
  categories,
  value,
  onChange,
  error,
}: {
  categories: Category[];
  value: string | null;
  onChange: (id: string) => void;
  error?: string;
}) {
  const { t } = useTranslation();
  const [w, setW] = useState(0);
  const [query, setQuery] = useState("");
  const [expanded, setExpanded] = useState(false);
  const [focused, setFocused] = useState(false);
  const cols = 4;
  const gap = 8;
  const tileW = w ? Math.floor((w - gap * (cols - 1)) / cols) : 0;
  const colors = useColors();
  const styles = useThemedStyles(makeStyles);
  if (categories.length === 0) {
    return <Text style={styles.hint}>{t("addTx.categories.empty")}</Text>;
  }

  const q = query.trim().toLowerCase();
  const searching = q.length > 0;
  const collapsible = !searching && categories.length > CAT_LIMIT;

  let shown: Category[];
  if (searching) {
    // saat mencari: tampilkan semua hasil yang cocok
    shown = categories.filter((c) =>
      categoryLabel(c.name).toLowerCase().includes(q),
    );
  } else if (collapsible && !expanded) {
    shown = categories.slice(0, CAT_LIMIT);
    // kategori terpilih selalu kelihatan
    const picked = categories.find((c) => c.id === value);
    if (picked && !shown.includes(picked)) shown[CAT_LIMIT - 1] = picked;
  } else {
    shown = categories;
  }

  return (
    <View style={{ gap: 8 }}>
      {categories.length > CAT_LIMIT ? (
        <View
          style={[styles.fieldBox, focused && { borderColor: colors.primary }]}
        >
          <MaterialCommunityIcons
            name="magnify"
            size={16}
            color={colors.muted}
          />
          <TextInput
            style={styles.fieldInput}
            value={query}
            onChangeText={setQuery}
            placeholder={t("addTx.categories.search")}
            placeholderTextColor={colors.muted}
            onFocus={() => setFocused(true)}
            onBlur={() => setFocused(false)}
            returnKeyType="search"
            autoCorrect={false}
            accessibilityLabel={t("addTx.categories.search")}
          />
          {query ? (
            <Pressable
              onPress={() => setQuery("")}
              hitSlop={8}
              accessibilityRole="button"
              accessibilityLabel={t("addTx.categories.clearSearch")}
            >
              <MaterialCommunityIcons
                name="close-circle"
                size={16}
                color={colors.muted}
              />
            </Pressable>
          ) : null}
        </View>
      ) : null}

      <View
        style={styles.catGrid}
        onLayout={(e) => setW(e.nativeEvent.layout.width)}
        accessibilityRole="radiogroup"
        accessibilityLabel={t("addTx.category")}
      >
        {w > 0
          ? shown.map((c) => {
              const selected = c.id === value;
              return (
                <Pressable
                  key={c.id}
                  onPress={() => onChange(c.id)}
                  accessibilityRole="radio"
                  accessibilityState={{ selected }}
                  accessibilityLabel={categoryLabel(c.name)}
                  style={({ pressed }) => [
                    styles.catTile,
                    { width: tileW },
                    selected && styles.catTileActive,
                    pressed && { opacity: 0.8 },
                  ]}
                >
                  <Glyph
                    name={CategoryIconName(c.icon)}
                    size={28}
                    tint={colors.primary}
                    bg="transparent"
                  />
                  <Text
                    style={[
                      styles.catLabel,
                      selected && { color: colors.primary },
                    ]}
                    numberOfLines={1}
                  >
                    {categoryLabel(c.name)}
                  </Text>
                </Pressable>
              );
            })
          : null}
      </View>

      {searching && shown.length === 0 ? (
        <Text style={styles.hint}>{t("addTx.categories.noMatch")}</Text>
      ) : null}

      {collapsible ? (
        <Pressable
          onPress={() => setExpanded((e) => !e)}
          hitSlop={8}
          accessibilityRole="button"
          style={styles.more}
        >
          <Text style={styles.moreText}>
            {expanded
              ? t("addTx.categories.showLess")
              : t("addTx.categories.showAll", { total: categories.length })}
          </Text>
        </Pressable>
      ) : null}

      {error ? <Text style={styles.fieldError}>{error}</Text> : null}
    </View>
  );
}

/* ---------- Baris sakelar ---------- */
function ToggleRow({
  title,
  description,
  value,
  onValueChange,
  icon = "lock-outline",
}: {
  title: string;
  description: string;
  value: boolean;
  onValueChange: (v: boolean) => void;
  icon?: IconName;
}) {
  const colors = useColors();
  const styles = useThemedStyles(makeStyles);
  return (
    <View style={styles.toggleRow}>
      <MaterialCommunityIcons name={icon} size={18} color={colors.ink} />
      <View style={{ flex: 1, gap: 2 }}>
        <Text style={styles.toggleTitle}>{title}</Text>
        <Text style={styles.hint}>{description}</Text>
      </View>
      <Switch
        value={value}
        onValueChange={onValueChange}
        trackColor={{ false: colors.line, true: colors.primary }}
        thumbColor="#FFFFFF"
        accessibilityLabel={title}
        {...{ activeThumbColor: "#FFFFFF" }}
      />
    </View>
  );
}

function KindTabs({
  value,
  onChange,
}: {
  value: Kind;
  onChange: (k: Kind) => void;
}) {
  const { t } = useTranslation();
  const styles = useThemedStyles(makeStyles);
  const opts: { key: Kind; label: string }[] = [
    { key: "PLANNED", label: t("addTx.kind.planned") },
    { key: "IMPULSE", label: t("addTx.kind.impulse") },
  ];
  return (
    <View style={styles.segment} accessibilityRole="radiogroup">
      {opts.map((o) => {
        const selected = o.key === value;
        return (
          <Pressable
            key={o.key}
            onPress={() => onChange(o.key)}
            accessibilityRole="radio"
            accessibilityState={{ selected }}
            style={({ pressed }) => [
              styles.segItem,
              selected && styles.segItemLight,
              pressed && !selected && { opacity: 0.7 },
            ]}
          >
            <Text
              style={[styles.segText, selected && styles.segTextLight]}
              numberOfLines={1}
            >
              {o.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

function PauseOption({
  icon,
  title,
  body,
  onPress,
}: {
  icon: IconName;
  title: string;
  body: string;
  onPress: () => void;
}) {
  const colors = useColors();
  const styles = useThemedStyles(makeStyles);
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      style={({ pressed }) => [styles.optionRow, pressed && { opacity: 0.8 }]}
    >
      <MaterialCommunityIcons name={icon} size={22} color={colors.primary} />
      <View style={{ flex: 1, gap: 2 }}>
        <Text style={styles.optionLabel}>{title}</Text>
        <Text style={styles.hint}>{body}</Text>
      </View>
    </Pressable>
  );
}

function SplitModeTabs({
  value,
  onChange,
}: {
  value: SplitMode;
  onChange: (m: SplitMode) => void;
}) {
  const { t } = useTranslation();
  const styles = useThemedStyles(makeStyles);
  const modes: { key: SplitMode; label: string }[] = [
    { key: "EQUAL", label: t("addTx.split.modeEqual") },
    { key: "AMOUNT", label: t("addTx.split.modeAmount") },
    { key: "PERCENT", label: t("addTx.split.modePercent") },
  ];
  return (
    <View style={styles.segment} accessibilityRole="radiogroup">
      {modes.map((m) => {
        const selected = m.key === value;
        return (
          <Pressable
            key={m.key}
            onPress={() => onChange(m.key)}
            accessibilityRole="radio"
            accessibilityState={{ selected }}
            style={({ pressed }) => [
              styles.segItem,
              selected && styles.segItemActive,
              pressed && !selected && { opacity: 0.7 },
            ]}
          >
            <Text
              style={[styles.segText, selected && styles.segTextActive]}
              numberOfLines={1}
            >
              {m.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

/** Bagi total ke n bagian bilangan bulat; sisa pembulatan ke bagian pertama. */
function evenParts(total: number, n: number): number[] {
  if (n <= 0) return [];
  const base = Math.floor(total / n);
  const extra = total - base * n;
  return Array.from({ length: n }, (_, i) => (i === 0 ? base + extra : base));
}

/* ---------- Tombol simpan (footer) ---------- */
function SaveButton({
  title,
  onPress,
  loading,
}: {
  title: string;
  onPress: () => void;
  loading?: boolean;
}) {
  const styles = useThemedStyles(makeStyles);
  return (
    <Pressable
      onPress={onPress}
      disabled={loading}
      accessibilityRole="button"
      style={({ pressed }) => [
        styles.saveBtn,
        (pressed || loading) && { opacity: 0.7 },
      ]}
    >
      {loading ? (
        <ActivityIndicator color="#FFFFFF" />
      ) : (
        <Text style={styles.saveText}>{title}</Text>
      )}
    </Pressable>
  );
}

function Shell({ children }: { children: ReactNode }) {
  const { t } = useTranslation();
  return (
    <Screen>
      <ScreenHeader title={t("addTx.title")} />
      {children}
    </Screen>
  );
}

export default function AddScreen() {
  const { t } = useTranslation();
  const { active, loading } = useSpaces();

  if (loading || !active) {
    return (
      <Shell>
        <Loading />
      </Shell>
    );
  }
  if (!hasRole(active.role, "MEMBER")) {
    return (
      <Shell>
        <ErrorState message={t("addTx.viewerOnly")} />
      </Shell>
    );
  }
  // key: ganti space = form baru
  return <AddForm key={active.id} spaceInfo={active} />;
}

function AddForm({ spaceInfo }: { spaceInfo: SpaceSummary }) {
  const { t } = useTranslation();
  const colors = useColors();
  const styles = useThemedStyles(makeStyles);
  const { user } = useAuth();
  const spaceId = spaceInfo.id;
  const isShared = spaceInfo.type !== "PERSONAL";
  const refs = useLoad(async () => {
    const [wallets, categories, detail] = await Promise.all([
      financeApi.wallets(spaceId),
      financeApi.categories(spaceId),
      // anggota hanya dibutuhkan untuk membagi tagihan di space bersama
      isShared ? spacesApi.get(spaceId) : Promise.resolve(null),
    ]);
    return { wallets, categories, members: detail?.members ?? [] };
  });

  const [type, setType] = useState<TxType>("EXPENSE");
  const [amountText, setAmountText] = useState("");
  const [walletSel, setWalletSel] = useState<string | null>(null);
  const [toWalletSel, setToWalletSel] = useState<string | null>(null);
  const [categoryId, setCategoryId] = useState<string | null>(null);
  const [day, setDay] = useState<DayChoice>("0");
  const [customDay, setCustomDay] = useState("");
  const [title, setTitle] = useState("");
  const [feeText, setFeeText] = useState("");
  const [visibility, setVisibility] = useState<Visibility>("SHARED");
  const [splitOn, setSplitOn] = useState(false);
  const [splitIds, setSplitIds] = useState<string[]>([]);
  const [splitMode, setSplitMode] = useState<SplitMode>("EQUAL");
  const [splitValues, setSplitValues] = useState<Record<string, string>>({});
  const [errors, setErrors] = useState<Errors>({});
  const [submitting, setSubmitting] = useState(false);
  const [scanning, setScanning] = useState(false);
  const [unmatched, setUnmatched] = useState<{
    name: string;
    type: string;
  } | null>(null);
  const pendingReload = useRef(false);

  // Kembali dari layar "dompet baru": muat ulang daftar dompet
  useFocusEffect(
    useCallback(() => {
      if (pendingReload.current) {
        pendingReload.current = false;
        refs.reload();
      }
    }, [refs.reload]),
  );

  useEffect(() => {
    if (!unmatched || !refs.data) return;
    const found = refs.data.wallets.find(
      (w) =>
        w.name.trim().toLowerCase() === unmatched.name.trim().toLowerCase(),
    );
    if (found) {
      setWalletSel(found.id);
      setUnmatched(null);
    }
  }, [refs.data, unmatched]);

  const [kind, setKind] = useState<Kind>("PLANNED");
  const [kindPicked, setKindPicked] = useState(false);
  const [pauseOpen, setPauseOpen] = useState(false);

  if (refs.loading) {
    return (
      <Shell>
        <Loading />
      </Shell>
    );
  }
  if (!refs.data) {
    return (
      <Shell>
        <ErrorState
          message={refs.error?.message ?? t("common.loadError")}
          onRetry={refs.retry}
        />
      </Shell>
    );
  }

  const wallets: Wallet[] = refs.data.wallets;
  const members = refs.data.members;
  const categories: Category[] = refs.data.categories.filter(
    (c) => c.type === type,
  );

  if (wallets.length === 0) {
    return (
      <Shell>
        <InlineState
          icon="wallet-outline"
          title={t("addTx.noWallet.title")}
          body={t("addTx.noWallet.body")}
          action={{
            label: t("addTx.noWallet.action"),
            onPress: () => router.push("/wallets/new"),
          }}
        />
      </Shell>
    );
  }

  const walletId = walletSel ?? wallets[0].id;
  const toWalletId =
    toWalletSel && toWalletSel !== walletId
      ? toWalletSel
      : (wallets.find((w) => w.id !== walletId)?.id ?? "");

  const clear = (k: keyof Errors) =>
    setErrors((e) => ({ ...e, [k]: undefined, form: undefined }));

  const isTransfer = type === "TRANSFER";
  const canSplit = isShared && type === "EXPENSE" && visibility !== "PRIVATE";
  const splitting = canSplit && splitOn;
  const amountNum = Number(digitsOnly(amountText));
  const perPerson =
    splitIds.length > 0 && amountNum > 0
      ? Math.round(amountNum / splitIds.length)
      : 0;
  const splitTarget = splitMode === "PERCENT" ? 100 : amountNum;
  const splitSum = splitIds.reduce(
    (sum, id) => sum + Number(splitValues[id] || 0),
    0,
  );
  const splitRemaining = splitTarget - splitSum;

  /** Isi awal: bagi rata, supaya user tinggal menyesuaikan. */
  function prefill(mode: SplitMode, ids: string[]) {
    if (mode === "EQUAL") return;
    const total = mode === "PERCENT" ? 100 : amountNum;
    const parts = evenParts(total, ids.length);
    const next: Record<string, string> = {};
    ids.forEach((id, i) => (next[id] = String(parts[i] ?? 0)));
    setSplitValues(next);
  }

  function changeSplitMode(mode: SplitMode) {
    setSplitMode(mode);
    clear("split");
    prefill(mode, splitIds);
  }

  function buildShares() {
    if (splitMode === "AMOUNT") {
      return splitIds.map((userId) => ({
        userId,
        amount: Number(splitValues[userId] || 0),
      }));
    }
    // persen -> nominal; sisa pembulatan ke peserta pertama
    const raw = splitIds.map((userId) =>
      Math.floor((amountNum * Number(splitValues[userId] || 0)) / 100),
    );
    const diff = amountNum - raw.reduce((a, b) => a + b, 0);
    return splitIds.map((userId, i) => ({
      userId,
      amount: raw[i] + (i === 0 ? diff : 0),
    }));
  }

  function toggleSplit(on: boolean) {
    setSplitOn(on);
    clear("split");
    // default: semua anggota ikut
    if (on && splitIds.length === 0) setSplitIds(members.map((m) => m.userId));
  }

  function toggleMember(userId: string) {
    clear("split");
    setSplitIds((ids) =>
      ids.includes(userId) ? ids.filter((x) => x !== userId) : [...ids, userId],
    );
  }
  function createWalletFromScan() {
    if (!unmatched) return;
    pendingReload.current = true;
    router.push({
      pathname: "/wallets/new",
      params: { name: unmatched.name, type: unmatched.type },
    });
  }
  function pickScanSource() {
    // Alert multi-tombol tidak jalan di web -> langsung buka pemilih file
    if (Platform.OS === "web") {
      runScan("library");
      return;
    }
    Alert.alert(
      t("addTx.scan.title", { defaultValue: "Scan struk" }),
      t("addTx.scan.choose", { defaultValue: "Ambil foto struk dari mana?" }),
      [
        {
          text: t("addTx.scan.camera", { defaultValue: "Kamera" }),
          onPress: () => runScan("camera"),
        },
        {
          text: t("addTx.scan.gallery", { defaultValue: "Galeri" }),
          onPress: () => runScan("library"),
        },
        {
          text: t("common.cancel", { defaultValue: "Batal" }),
          style: "cancel",
        },
      ],
    );
  }

  async function runScan(source: "camera" | "library") {
    if (scanning) return;
    setScanning(true);
    setErrors({});
    try {
      const r = await scanReceipt(
        source,
        categories.map((c) => c.name),
        wallets,
      );
      if (!r) return; // user membatalkan

      // Semua kosong: beri tahu user, jangan diam saja
      if (!r.total && !r.merchant && !r.date) {
        setErrors({
          form: t("addTx.scan.empty", {
            defaultValue:
              "Struk tidak terbaca. Coba foto lebih jelas atau isi manual.",
          }),
        });
        return;
      }

      const switched = !!r.type && r.type !== type;
      if (switched) {
        setType(r.type!);
        setCategoryId(null); // kategori tipe baru dipilih manual
      }

      if (r.total) setAmountText(String(r.total));
      if (r.merchant && !title.trim()) setTitle(r.merchant);

      // Cocokkan kategori hanya kalau tipe tidak berpindah
      if (!switched && r.category) {
        const match = categories.find(
          (c) => c.name.toLowerCase() === r.category!.toLowerCase(),
        );
        if (match) setCategoryId(match.id);
      }

      setUnmatched(null);
      const matched =
        r.walletIndex != null ? wallets[r.walletIndex] : undefined;
      if (matched) {
        setWalletSel(matched.id);
      } else if (r.paymentMethod) {
        setUnmatched(r.paymentMethod);
      }

      if (r.date) {
        const today = new Date();
        today.setHours(0, 0, 0, 0);
        const diff = Math.round(
          (today.getTime() - new Date(`${r.date}T00:00:00`).getTime()) /
            86400000,
        );
        if (diff >= 0 && diff <= 2) {
          setDay(String(diff) as DayChoice);
        } else if (diff > 2) {
          setDay("custom");
          setCustomDay(r.date);
        } // tanggal di masa depan: abaikan
      }
    } catch (e) {
      setErrors({
        form:
          e instanceof ApiError ? formErrorMessage(e) : (e as Error).message,
      });
    } finally {
      setScanning(false);
    }
  }

  async function onSubmit(opts?: { kind?: Kind }) {
    if (submitting) return;
    const next: Errors = {};
    const amount = Number(digitsOnly(amountText));
    if (!amount) next.amount = t("addTx.errors.amount");

    if (type === "TRANSFER") {
      if (!toWalletId) next.toWallet = t("addTx.errors.needTwoWallets");
    } else if (!categoryId) {
      next.category = t("addTx.errors.category");
    }

    if (splitting) {
      if (splitIds.length < 2) {
        next.split = t("addTx.split.errMin");
      } else if (splitMode !== "EQUAL") {
        if (splitIds.some((id) => !Number(splitValues[id] || 0))) {
          next.split = t("addTx.split.errValues");
        } else if (splitRemaining !== 0) {
          next.split =
            splitMode === "PERCENT"
              ? t("addTx.split.errPercentSum")
              : t("addTx.split.errAmountSum");
        }
      }
    }

    let date: Date | null = null;
    if (day === "0") date = new Date();
    else if (day === "1" || day === "2") date = noonDaysAgo(Number(day));
    else {
      date = parseIsoDay(customDay);
      if (!date) next.date = t("addTx.errors.dateFormat");
      else if (date.getTime() > Date.now())
        next.date = t("addTx.errors.dateFuture");
    }

    setErrors(next);
    if (Object.keys(next).length > 0 || !date) return;

    const effKind = opts?.kind ?? kind;
    const cat = categories.find((c) => c.id === categoryId);
    const needsPause =
      type === "EXPENSE" && !cat?.isEssential && amount >= PAUSE_MIN;
    if (needsPause && !opts?.kind && !kindPicked) {
      setPauseOpen(true);
      return;
    }

    const body: CreateTxInput = {
      type,
      amount,
      walletId,
      date: date.toISOString(),
    };
    if (type === "TRANSFER") {
      body.toWalletId = toWalletId;
      const fee = Number(digitsOnly(feeText));
      if (fee > 0) body.fee = fee;
    } else if (categoryId) {
      body.categoryId = categoryId;
    }
    if (title.trim()) body.title = title.trim();
    if (isShared && visibility === "PRIVATE") body.visibility = "PRIVATE";
    if (type === "EXPENSE") body.isImpulse = effKind === "IMPULSE";
    if (splitting) {
      body.split =
        splitMode === "EQUAL"
          ? {
              mode: "EQUAL",
              participants: splitIds.map((userId) => ({ userId })),
            }
          : { mode: "CUSTOM", participants: buildShares() };
    }

    setSubmitting(true);
    try {
      await financeApi.createTransaction(spaceId, body);
      if (router.canGoBack()) router.back();
      else router.replace("/");
    } catch (e) {
      setErrors({ form: formErrorMessage(e) });
    } finally {
      setSubmitting(false);
    }
  }

  function chooseKind(k: Kind) {
    setKind(k);
    setKindPicked(true);
    setPauseOpen(false);
    onSubmit({ kind: k });
  }

  async function saveToWishlist() {
    const cat = categories.find((c) => c.id === categoryId);
    setPauseOpen(false);
    setSubmitting(true);
    try {
      await financeApi.createWish(spaceId, {
        name: (
          title.trim() ||
          (cat ? categoryLabel(cat.name) : t("addTx.types.EXPENSE"))
        ).slice(0, 80),
        estimatedPrice: amountNum,
        categoryId: cat?.id,
        coolingDays: 3,
        source: "PAUSE",
      });
      router.replace("/wishlist");
    } catch (e) {
      setErrors({ form: formErrorMessage(e) });
    } finally {
      setSubmitting(false);
    }
  }

  const walletOptions = wallets.map((w) => ({ value: w.id, label: w.name }));
  const dayOptions = DAY_KEYS.map((k) => ({
    value: k,
    label: t(`addTx.days.${k}`),
  }));

  const dateSelect = (
    <SelectField<DayChoice>
      half={!isTransfer}
      label={t("addTx.date")}
      sheetTitle={t("addTx.dateSheet")}
      value={day}
      options={dayOptions}
      onChange={(d) => {
        setDay(d);
        clear("date");
      }}
    />
  );

  return (
    <Screen
      footer={
        <SaveButton
          title={t("addTx.save")}
          onPress={() => onSubmit()}
          loading={submitting}
        />
      }
    >
      <ScreenHeader
        title={t("addTx.title")}
        subtitle={t("addTx.subtitle", {
          name: spaceInfo.name,
          interpolation: { escapeValue: false },
        })}
      />
      <FormError message={errors.form} />

      <TypeTabs
        value={type}
        onChange={(tx) => {
          setType(tx);
          setCategoryId(null);
          setKind("PLANNED");
          setKindPicked(false);
          setErrors({});
        }}
      />

      <View style={styles.section}>
        <SectionTitle>{t("addTx.amount")}</SectionTitle>
        <InputField
          big
          hideLabel
          label={t("addTx.amount")}
          prefix="Rp"
          placeholder="0"
          value={groupThousands(digitsOnly(amountText))}
          onChangeText={(v) => {
            setAmountText(digitsOnly(v));
            clear("amount");
          }}
          error={errors.amount}
          keyboardType="number-pad"
          inputMode="numeric"
          maxLength={18}
          autoFocus
          side={
            type === "EXPENSE" ? (
              <Pressable
                onPress={pickScanSource}
                disabled={scanning}
                accessibilityRole="button"
                accessibilityLabel={t("addTx.scan.button", {
                  defaultValue: "Scan struk",
                })}
                style={({ pressed }) => [
                  styles.scanBtn,
                  (pressed || scanning) && { opacity: 0.7 },
                ]}
              >
                {scanning ? (
                  <ActivityIndicator size="small" color={colors.primary} />
                ) : (
                  <MaterialCommunityIcons
                    name="line-scan"
                    size={16}
                    color={colors.primary}
                  />
                )}
              </Pressable>
            ) : undefined
          }
        />
      </View>

      {unmatched ? (
        <View style={styles.walletHint}>
          <MaterialCommunityIcons
            name="wallet-outline"
            size={18}
            color={colors.primary}
          />
          <View style={{ flex: 1, gap: 2 }}>
            <Text style={styles.toggleTitle} numberOfLines={1}>
              {t("addTx.scan.noWallet", {
                name: unmatched.name,
                defaultValue: 'Dompet "{{name}}" belum ada',
                interpolation: { escapeValue: false },
              })}
            </Text>
            <Text style={styles.hint}>
              {t("addTx.scan.noWalletBody", {
                defaultValue:
                  "Pilih dompet lain di bawah, atau buat yang baru.",
              })}
            </Text>
          </View>
          <Pressable
            onPress={createWalletFromScan}
            hitSlop={8}
            accessibilityRole="button"
          >
            <Text style={styles.scanText}>
              {t("addTx.scan.createWallet", { defaultValue: "Buat" })}
            </Text>
          </Pressable>
        </View>
      ) : null}

      {!isTransfer ? (
        <View style={styles.section}>
          <SectionTitle>{t("addTx.category")}</SectionTitle>
          <CategoryPicker
            categories={categories}
            value={categoryId}
            error={errors.category}
            onChange={(id) => {
              setCategoryId(id);
              clear("category");
            }}
          />
        </View>
      ) : null}

      {type === "EXPENSE" ? (
        <View style={styles.section}>
          <SectionTitle>{t("addTx.kind.title")}</SectionTitle>
          <KindTabs
            value={kind}
            onChange={(k) => {
              setKind(k);
              setKindPicked(true);
            }}
          />
          <Text style={styles.hint}>{t("addTx.kind.hint")}</Text>
        </View>
      ) : null}

      <View style={styles.section}>
        <SectionTitle>{t("addTx.detail")}</SectionTitle>
        <Card style={{ gap: space.sm, borderRadius: R }}>
          {isTransfer ? (
            <>
              <View style={styles.pair}>
                <SelectField
                  half
                  label={t("addTx.fromWallet")}
                  value={walletId}
                  options={walletOptions}
                  onChange={(id) => {
                    setWalletSel(id);
                    setUnmatched(null);
                    clear("wallet");
                  }}
                />
                <SelectField
                  half
                  label={t("addTx.toWallet")}
                  value={toWalletId}
                  options={walletOptions.filter((o) => o.value !== walletId)}
                  onChange={(id) => {
                    setToWalletSel(id);
                    clear("toWallet");
                  }}
                  error={errors.toWallet}
                />
              </View>
              <InputField
                label={t("addTx.fee")}
                prefix="Rp"
                placeholder="0"
                value={groupThousands(digitsOnly(feeText))}
                onChangeText={(v) => setFeeText(digitsOnly(v))}
                keyboardType="number-pad"
                inputMode="numeric"
                maxLength={12}
              />
              {dateSelect}
            </>
          ) : (
            <View style={styles.pair}>
              <SelectField
                half
                label={t("addTx.wallet")}
                value={walletId}
                options={walletOptions}
                onChange={(id) => {
                  setWalletSel(id);
                  setUnmatched(null);
                  clear("wallet");
                }}
              />
              {dateSelect}
            </View>
          )}

          {day === "custom" ? (
            <InputField
              label={t("addTx.customDate")}
              placeholder={t("addTx.customDatePlaceholder")}
              value={customDay}
              onChangeText={(v) => {
                setCustomDay(v);
                clear("date");
              }}
              error={errors.date}
              keyboardType="numbers-and-punctuation"
              maxLength={10}
            />
          ) : null}

          <InputField
            label={t("addTx.note")}
            placeholder={
              isTransfer
                ? t("addTx.notePlaceholderTransfer")
                : t("addTx.notePlaceholderExpense")
            }
            value={title}
            onChangeText={setTitle}
            maxLength={100}
            returnKeyType="done"
          />
        </Card>
      </View>

      {isShared ? (
        <ToggleRow
          title={t("addTx.private.title")}
          description={t("addTx.private.description")}
          value={visibility === "PRIVATE"}
          onValueChange={(on) => setVisibility(on ? "PRIVATE" : "SHARED")}
        />
      ) : null}

      {canSplit ? (
        <View style={styles.section}>
          <ToggleRow
            icon="account-group-outline"
            title={t("addTx.split.title")}
            description={t("addTx.split.description")}
            value={splitOn}
            onValueChange={toggleSplit}
          />
          {splitOn ? (
            <Card style={{ gap: space.sm, borderRadius: R }}>
              <SplitModeTabs value={splitMode} onChange={changeSplitMode} />
              {members.map((m) => {
                const on = splitIds.includes(m.userId);
                const label = m.nickname || m.name || m.username;
                return (
                  <View
                    key={m.userId}
                    style={[styles.optionRow, on && styles.optionRowActive]}
                  >
                    <Pressable
                      onPress={() => toggleMember(m.userId)}
                      accessibilityRole="checkbox"
                      accessibilityState={{ checked: on }}
                      style={styles.memberPick}
                    >
                      <MaterialCommunityIcons
                        name={on ? "checkbox-marked" : "checkbox-blank-outline"}
                        size={22}
                        color={on ? colors.primary : colors.line}
                      />
                      <Text
                        style={[
                          styles.optionLabel,
                          on && { color: colors.primary },
                        ]}
                        numberOfLines={1}
                      >
                        {label}
                        {m.userId === user?.id
                          ? ` ${t("addTx.split.you")}`
                          : ""}
                      </Text>
                    </Pressable>
                    {on && splitMode !== "EQUAL" ? (
                      <View style={styles.splitInput}>
                        {splitMode === "AMOUNT" ? (
                          <Text style={styles.unit}>Rp</Text>
                        ) : null}
                        <TextInput
                          style={styles.splitInputText}
                          value={
                            splitMode === "AMOUNT"
                              ? groupThousands(splitValues[m.userId] ?? "")
                              : (splitValues[m.userId] ?? "")
                          }
                          onChangeText={(v) => {
                            clear("split");
                            setSplitValues((cur) => ({
                              ...cur,
                              [m.userId]: digitsOnly(v),
                            }));
                          }}
                          placeholder="0"
                          placeholderTextColor={colors.muted}
                          keyboardType="number-pad"
                          inputMode="numeric"
                          maxLength={splitMode === "PERCENT" ? 3 : 15}
                          accessibilityLabel={label}
                        />
                        {splitMode === "PERCENT" ? (
                          <Text style={styles.unit}>%</Text>
                        ) : null}
                      </View>
                    ) : null}
                  </View>
                );
              })}
              {splitMode === "EQUAL" && perPerson > 0 ? (
                <Text style={styles.hint}>
                  {t("addTx.split.perPerson", {
                    amount: "Rp" + groupThousands(String(perPerson)),
                    interpolation: { escapeValue: false },
                  })}
                </Text>
              ) : null}
              {splitMode !== "EQUAL" && splitTarget > 0 ? (
                <Text
                  style={[
                    styles.hint,
                    splitRemaining !== 0 && { color: colors.error },
                  ]}
                >
                  {splitRemaining >= 0
                    ? t("addTx.split.remaining", {
                        value:
                          splitMode === "PERCENT"
                            ? `${splitRemaining}%`
                            : "Rp" + groupThousands(String(splitRemaining)),
                        interpolation: { escapeValue: false },
                      })
                    : t("addTx.split.over", {
                        value:
                          splitMode === "PERCENT"
                            ? `${-splitRemaining}%`
                            : "Rp" + groupThousands(String(-splitRemaining)),
                        interpolation: { escapeValue: false },
                      })}
                </Text>
              ) : null}
              {errors.split ? (
                <Text style={styles.fieldError}>{errors.split}</Text>
              ) : null}
            </Card>
          ) : null}
        </View>
      ) : null}
      <BottomSheet
        visible={pauseOpen}
        onClose={() => setPauseOpen(false)}
        title={t("addTx.pause.title")}
        subtitle={t("addTx.pause.subtitle")}
      >
        <View style={{ gap: space.sm }}>
          <PauseOption
            icon="check-circle-outline"
            title={t("addTx.pause.planned")}
            body={t("addTx.pause.plannedBody")}
            onPress={() => chooseKind("PLANNED")}
          />
          <PauseOption
            icon="lightning-bolt-outline"
            title={t("addTx.pause.impulse")}
            body={t("addTx.pause.impulseBody")}
            onPress={() => chooseKind("IMPULSE")}
          />
          <PauseOption
            icon="heart-outline"
            title={t("addTx.pause.wishlist")}
            body={t("addTx.pause.wishlistBody")}
            onPress={saveToWishlist}
          />
        </View>
      </BottomSheet>
    </Screen>
  );
}

const makeStyles = (colors: Colors) =>
  StyleSheet.create({
    section: { gap: space.sm },
    sectionTitle: {
      fontSize: SECTION_FS,
      fontWeight: "600",
      color: colors.ink,
    },
    pair: { flexDirection: "row", gap: space.md },
    hint: { fontSize: 12, lineHeight: 17, color: colors.muted },
    more: { alignSelf: "center", paddingVertical: 4 },
    moreText: { fontSize: 12, fontWeight: "600", color: colors.primary },
    segItemLight: {
      backgroundColor: colors.paper,
      borderWidth: 1,
      borderColor: colors.primary,
    },
    segTextLight: { color: colors.primary, fontWeight: "600" },
    segment: {
      flexDirection: "row",
      gap: 2,
      padding: 4,
      borderRadius: R,
      borderWidth: 1.5,
      borderColor: colors.line,
      backgroundColor: colors.surface,
    },
    segItem: {
      flex: 1,
      minHeight: FIELD_H,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: 6,
      paddingHorizontal: 4,
      borderRadius: R - 2,
    },
    segItemActive: { backgroundColor: colors.primary },
    segText: { fontSize: 12, fontWeight: "500", color: colors.muted },
    segTextActive: { color: "#FFFFFF", fontWeight: "600" },

    /* field: satu ukuran teks untuk semuanya */
    fieldLabel: { fontSize: LABEL_FS, fontWeight: "500", color: colors.ink },
    fieldRow: { flexDirection: "row", alignItems: "stretch", gap: space.sm },
    fieldBox: {
      flexDirection: "row",
      alignItems: "center",
      gap: space.sm,
      minHeight: FIELD_H,
      paddingHorizontal: space.md,
      borderRadius: R,
      borderWidth: 1.5,
      borderColor: colors.line,
      backgroundColor: colors.surface,
      overflow: "hidden",
    },
    fieldInput: {
      flex: 1,
      minWidth: 0,
      fontSize: INPUT_FS,
      fontWeight: INPUT_FW,
      color: colors.ink,
      paddingVertical: 0,
      ...webNoOutline,
    },
    prefix: { fontSize: INPUT_FS, fontWeight: INPUT_FW, color: colors.muted },
    unit: { fontSize: INPUT_FS, fontWeight: INPUT_FW, color: colors.muted },
    selectValue: {
      flex: 1,
      fontSize: INPUT_FS,
      fontWeight: INPUT_FW,
      color: colors.ink,
    },
    fieldBoxBig: { minHeight: 40 },
    fieldInputBig: { fontSize: 20, fontWeight: "700" },
    prefixBig: { fontSize: 18, fontWeight: "500" },
    fieldError: { fontSize: 12, color: colors.error },
    optionList: { gap: space.sm },
    optionRow: {
      flexDirection: "row",
      alignItems: "center",
      gap: space.sm + 2,
      padding: space.sm,
      borderRadius: R,
      borderWidth: 1,
      borderColor: colors.line,
      backgroundColor: colors.surface,
    },
    optionRowActive: {
      borderColor: colors.primary,
      backgroundColor: colors.paper,
    },
    optionLabel: {
      flex: 1,
      fontSize: 13,
      fontWeight: "500",
      color: colors.ink,
    },
    scanBtn: {
      alignItems: "center",
      justifyContent: "center",
      minWidth: 42,
      paddingHorizontal: space.sm + 2,
      borderRadius: R,
      borderWidth: 1.5,
      borderColor: colors.primary,
      backgroundColor: colors.paper,
    },
    scanText: { fontSize: 13, fontWeight: "600", color: colors.primary },
    walletHint: {
      flexDirection: "row",
      alignItems: "center",
      gap: space.md,
      padding: space.md,
      borderRadius: 4,
      borderWidth: 1,
      borderColor: colors.primary,
      backgroundColor: colors.paper,
    },
    memberPick: {
      flex: 1,
      minWidth: 0,
      flexDirection: "row",
      alignItems: "center",
      gap: space.sm,
    },
    splitInput: {
      flexDirection: "row",
      alignItems: "center",
      gap: 4,
      width: 120,
      minHeight: FIELD_H,
      paddingHorizontal: space.sm,
      borderRadius: R,
      borderWidth: 1.5,
      borderColor: colors.line,
      backgroundColor: colors.surface,
    },
    splitInputText: {
      flex: 1,
      minWidth: 0,
      fontSize: INPUT_FS,
      fontWeight: INPUT_FW,
      color: colors.ink,
      textAlign: "right",
      paddingVertical: 0,
      ...webNoOutline,
    },
    catGrid: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
    catTile: {
      alignItems: "center",
      gap: 4,
      paddingVertical: 8,
      paddingHorizontal: 4,
      borderRadius: R,
      borderWidth: 1.5,
      borderColor: colors.line,
      backgroundColor: colors.surface,
    },
    catTileActive: {
      borderColor: colors.primary,
      backgroundColor: colors.paper,
    },
    catLabel: {
      maxWidth: "100%",
      fontSize: 11,
      fontWeight: "500",
      color: colors.ink,
      textAlign: "center",
    },
    toggleRow: {
      flexDirection: "row",
      alignItems: "center",
      gap: space.md,
      padding: space.md,
      borderRadius: R,
      borderWidth: 1,
      borderColor: colors.line,
      backgroundColor: colors.surface,
    },
    toggleTitle: { fontSize: 14, fontWeight: "600", color: colors.ink },
    saveBtn: {
      minHeight: 40,
      borderRadius: R,
      backgroundColor: colors.primary,
      textTransform: "capitalize",
      alignItems: "center",
      justifyContent: "center",
      paddingHorizontal: space.md,
    },
    saveText: { fontSize: 14, fontWeight: "500", color: "#FFFFFF" },
  });
