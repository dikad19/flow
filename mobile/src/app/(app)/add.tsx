import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import { useState, type ReactNode } from "react";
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
  View,
} from "react-native";
import { BottomSheet } from "../../components/BottomSheet";
import {
  CategoryIconName,
  categoryLabel,
  Glyph,
} from "../../components/CategoryGlyph";
import {
  Card,
  EmptyState,
  ErrorState,
  Loading,
  Screen,
  ScreenHeader,
  SectionTitle,
} from "../../components/SpaceUI";
import { FormError } from "../../components/TextField";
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
import { hasRole, SpaceSummary } from "../../lib/spaces";
import {
  space,
  useColors,
  useThemedStyles,
  type Colors,
} from "../../lib/theme";
import { useLoad } from "../../lib/useLoad";
import { formErrorMessage } from "../../lib/validation";

// Sama dengan /wallets/new: satu ukuran untuk semua field, kartu, dan tombol
const R = 6;
const FIELD_H = 32;
const webNoOutline = Platform.select({
  web: { outlineStyle: "none" } as object,
});

type IconName = keyof typeof Ionicons.glyphMap;
type DayChoice = "0" | "1" | "2" | "custom";
type Visibility = "SHARED" | "PRIVATE";
type Errors = {
  amount?: string;
  wallet?: string;
  toWallet?: string;
  category?: string;
  date?: string;
  form?: string;
};

const TYPE_TABS: { key: TxType; label: string; icon: IconName }[] = [
  { key: "EXPENSE", label: TX_TYPE_LABEL.EXPENSE, icon: "arrow-up-outline" },
  { key: "INCOME", label: TX_TYPE_LABEL.INCOME, icon: "arrow-down-outline" },
  {
    key: "TRANSFER",
    label: TX_TYPE_LABEL.TRANSFER,
    icon: "swap-horizontal-outline",
  },
];

const DAY_OPTIONS: { value: DayChoice; label: string }[] = [
  { value: "0", label: "Hari ini" },
  { value: "1", label: "Kemarin" },
  { value: "2", label: "2 hari lalu" },
  { value: "custom", label: "Tanggal lain" },
];

/* ---------- Pemilih jenis transaksi ---------- */
function TypeTabs({
  value,
  onChange,
}: {
  value: TxType;
  onChange: (t: TxType) => void;
}) {
  const colors = useColors();
  const styles = useThemedStyles(makeStyles);
  return (
    <View
      style={styles.segment}
      accessibilityRole="radiogroup"
      accessibilityLabel="Jenis transaksi"
    >
      {TYPE_TABS.map((t) => {
        const selected = t.key === value;
        return (
          <Pressable
            key={t.key}
            onPress={() => onChange(t.key)}
            accessibilityRole="radio"
            accessibilityState={{ selected }}
            style={({ pressed }) => [
              styles.segItem,
              selected && styles.segItemActive,
              pressed && !selected && { opacity: 0.7 },
            ]}
          >
            <Ionicons
              name={t.icon}
              size={16}
              color={selected ? "#FFFFFF" : colors.muted}
            />
            <Text
              style={[styles.segText, selected && styles.segTextActive]}
              numberOfLines={1}
            >
              {t.label}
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
}: {
  label: string;
  value: string;
  onChangeText: (v: string) => void;
  placeholder?: string;
  maxLength?: number;
  error?: string;
  prefix?: string;
  big?: boolean;
  autoFocus?: boolean;
  keyboardType?: TextInputProps["keyboardType"];
  inputMode?: TextInputProps["inputMode"];
  returnKeyType?: TextInputProps["returnKeyType"];
}) {
  const colors = useColors();
  const styles = useThemedStyles(makeStyles);
  const [focused, setFocused] = useState(false);
  return (
    <View style={{ gap: 6 }}>
      <Text style={styles.fieldLabel}>{label}</Text>
      <View
        style={[
          styles.fieldBox,
          big && styles.fieldBoxBig,
          focused && { borderColor: colors.primary },
          !!error && { borderColor: colors.error },
        ]}
      >
        {prefix ? (
          <Text style={[styles.prefix, big && styles.prefixBig]}>{prefix}</Text>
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
        accessibilityLabel={`${label}: ${current?.label ?? "belum dipilih"}. Ketuk untuk mengubah`}
        style={({ pressed }) => [
          styles.fieldBox,
          !!error && { borderColor: colors.error },
          pressed && { opacity: 0.8 },
        ]}
      >
        <Text style={styles.selectValue} numberOfLines={1}>
          {current?.label ?? "Pilih"}
        </Text>
        <Ionicons name="chevron-down" size={18} color={colors.muted} />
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
                <Ionicons
                  name={selected ? "checkmark-circle" : "ellipse-outline"}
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
    return <Text style={styles.hint}>Belum ada kategori untuk jenis ini.</Text>;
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
          <Ionicons name="search" size={18} color={colors.muted} />
          <TextInput
            style={styles.fieldInput}
            value={query}
            onChangeText={setQuery}
            placeholder="Cari kategori"
            placeholderTextColor={colors.muted}
            onFocus={() => setFocused(true)}
            onBlur={() => setFocused(false)}
            returnKeyType="search"
            autoCorrect={false}
            accessibilityLabel="Cari kategori"
          />
          {query ? (
            <Pressable
              onPress={() => setQuery("")}
              hitSlop={8}
              accessibilityRole="button"
              accessibilityLabel="Hapus pencarian"
            >
              <Ionicons name="close-circle" size={18} color={colors.muted} />
            </Pressable>
          ) : null}
        </View>
      ) : null}

      <View
        style={styles.catGrid}
        onLayout={(e) => setW(e.nativeEvent.layout.width)}
        accessibilityRole="radiogroup"
        accessibilityLabel="Kategori"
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
        <Text style={styles.hint}>Tidak ada kategori yang cocok.</Text>
      ) : null}

      {collapsible ? (
        <Pressable
          onPress={() => setExpanded((e) => !e)}
          hitSlop={8}
          accessibilityRole="button"
          style={styles.more}
        >
          <Text style={styles.moreText}>
            {expanded ? "Ringkas" : `Lihat semua (${categories.length})`}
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
}: {
  title: string;
  description: string;
  value: boolean;
  onValueChange: (v: boolean) => void;
}) {
  const colors = useColors();
  const styles = useThemedStyles(makeStyles);
  return (
    <View style={styles.toggleRow}>
      <Ionicons name="lock-closed-outline" size={18} color={colors.ink} />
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
      />
    </View>
  );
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
  const colors = useColors();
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

/* ---------- Layar ---------- */
function Shell({ children }: { children: ReactNode }) {
  return (
    <Screen>
      <ScreenHeader title="Catat transaksi" />
      {children}
    </Screen>
  );
}

export default function AddScreen() {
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
        <ErrorState message="Peran Anda di space ini hanya bisa melihat. Minta pemilik mengubah peran Anda untuk mencatat transaksi." />
      </Shell>
    );
  }
  // key: ganti space = form baru
  return <AddForm key={active.id} spaceInfo={active} />;
}

function AddForm({ spaceInfo }: { spaceInfo: SpaceSummary }) {
  const styles = useThemedStyles(makeStyles);
  const spaceId = spaceInfo.id;
  const isShared = spaceInfo.type !== "PERSONAL";

  const refs = useLoad(async () => {
    const [wallets, categories] = await Promise.all([
      financeApi.wallets(spaceId),
      financeApi.categories(spaceId),
    ]);
    return { wallets, categories };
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
  const [errors, setErrors] = useState<Errors>({});
  const [submitting, setSubmitting] = useState(false);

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
          message={refs.error?.message ?? "Gagal memuat data."}
          onRetry={refs.retry}
        />
      </Shell>
    );
  }

  const wallets: Wallet[] = refs.data.wallets;
  const categories: Category[] = refs.data.categories.filter(
    (c) => c.type === type,
  );

  if (wallets.length === 0) {
    return (
      <Shell>
        <EmptyState
          title="Buat dompet dulu"
          body="Transaksi dicatat ke sebuah dompet, misalnya Tunai atau rekening bank."
        >
          <SaveButton
            title="Buat dompet"
            onPress={() => router.push("/wallets/new")}
          />
        </EmptyState>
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

  async function onSubmit() {
    if (submitting) return;
    const next: Errors = {};

    const amount = Number(digitsOnly(amountText));
    if (!amount) next.amount = "Masukkan nominal lebih dari 0";

    if (type === "TRANSFER") {
      if (!toWalletId)
        next.toWallet = "Perlu minimal dua dompet untuk transfer";
    } else if (!categoryId) {
      next.category = "Pilih kategori";
    }

    let date: Date | null = null;
    if (day === "0") date = new Date();
    else if (day === "1" || day === "2") date = noonDaysAgo(Number(day));
    else {
      date = parseIsoDay(customDay);
      if (!date) next.date = "Format tanggal: TTTT-BB-HH, contoh 2026-11-20";
      else if (date.getTime() > Date.now())
        next.date = "Tanggal tidak boleh di masa depan";
    }

    setErrors(next);
    if (Object.keys(next).length > 0 || !date) return;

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

  const walletOptions = wallets.map((w) => ({ value: w.id, label: w.name }));
  const isTransfer = type === "TRANSFER";

  const dateSelect = (
    <SelectField<DayChoice>
      half={!isTransfer}
      label="Tanggal"
      sheetTitle="Pilih tanggal"
      value={day}
      options={DAY_OPTIONS}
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
          title="Simpan transaksi"
          onPress={onSubmit}
          loading={submitting}
        />
      }
    >
      <ScreenHeader title="Catat transaksi" subtitle={`Ke ${spaceInfo.name}`} />
      <FormError message={errors.form} />

      <TypeTabs
        value={type}
        onChange={(t) => {
          setType(t);
          setCategoryId(null);
          setErrors({});
        }}
      />

      <InputField
        big
        label="Nominal"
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
      />

      {!isTransfer ? (
        <View style={styles.section}>
          <SectionTitle>Kategori</SectionTitle>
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

      <View style={styles.section}>
        <SectionTitle>Detail</SectionTitle>
        <Card style={{ gap: space.sm, borderRadius: R }}>
          {isTransfer ? (
            <>
              <View style={styles.pair}>
                <SelectField
                  half
                  label="Dari dompet"
                  value={walletId}
                  options={walletOptions}
                  onChange={(id) => {
                    setWalletSel(id);
                    clear("wallet");
                  }}
                />
                <SelectField
                  half
                  label="Ke dompet"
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
                label="Biaya admin (opsional)"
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
                label="Dompet"
                value={walletId}
                options={walletOptions}
                onChange={(id) => {
                  setWalletSel(id);
                  clear("wallet");
                }}
              />
              {dateSelect}
            </View>
          )}

          {day === "custom" ? (
            <InputField
              label="Tanggal (TTTT-BB-HH)"
              placeholder="2026-11-20"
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
            label="Keterangan (opsional)"
            placeholder={
              isTransfer ? "Contoh: Isi saldo e-wallet" : "Contoh: Makan siang"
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
          title="Hanya saya"
          description="Transaksi ini tidak muncul di daftar anggota lain"
          value={visibility === "PRIVATE"}
          onValueChange={(on) => setVisibility(on ? "PRIVATE" : "SHARED")}
        />
      ) : null}
    </Screen>
  );
}

const makeStyles = (colors: Colors) =>
  StyleSheet.create({
    section: { gap: space.sm },
    pair: { flexDirection: "row", gap: space.md },
    hint: { fontSize: 12, lineHeight: 17, color: colors.muted },
    more: { alignSelf: "center", paddingVertical: 4 },
    moreText: { fontSize: 12, fontWeight: "600", color: colors.primary },
    /* jenis transaksi */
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

    /* field */
    fieldLabel: { fontSize: 12, fontWeight: "500", color: colors.ink },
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
    fieldBoxBig: { minHeight: 48 },
    fieldInput: {
      flex: 1,
      minWidth: 0,
      fontSize: 13,
      color: colors.ink,
      paddingVertical: 0,
      ...webNoOutline,
    },
    fieldInputBig: { fontSize: 20, fontWeight: "700" },
    prefix: { fontSize: 16, fontWeight: "500", color: colors.muted },
    prefixBig: { fontSize: 18 },
    fieldError: { fontSize: 12, color: colors.error },
    selectValue: { flex: 1, fontSize: 14, color: colors.ink },

    /* sheet pilihan */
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

    /* kategori */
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

    /* sakelar */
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

    /* tombol simpan */
    saveBtn: {
      minHeight: 40,
      borderRadius: R,
      backgroundColor: colors.primary,
      alignItems: "center",
      justifyContent: "center",
      paddingHorizontal: space.md,
    },
    saveText: { fontSize: 14, fontWeight: "500", color: "#FFFFFF" },
  });
