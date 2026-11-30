import { router } from "expo-router";
import { useState } from "react";
import { StyleSheet, View } from "react-native";
import { AmountField } from "../../components/AmountField";
import { AuthButton } from "../../components/AuthButton";
import { AuthField } from "../../components/AuthField";
import { AuthTabs } from "../../components/AuthTabs";
import { CategoryGrid } from "../../components/CategoryGrid";
import { FormScreen } from "../../components/FormScreen";
import { SelectField } from "../../components/SelectField";
import { EmptyState, ErrorState, Loading } from "../../components/SpaceUI";
import { SwitchRow } from "../../components/SwitchRow";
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
import { useLoad } from "../../lib/useLoad";
import { formErrorMessage } from "../../lib/validation";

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

const TYPE_TABS = (["EXPENSE", "INCOME", "TRANSFER"] as const).map((t) => ({
  key: t,
  label: TX_TYPE_LABEL[t],
}));

const DAY_OPTIONS: { value: DayChoice; label: string }[] = [
  { value: "0", label: "Hari ini" },
  { value: "1", label: "Kemarin" },
  { value: "2", label: "2 hari lalu" },
  { value: "custom", label: "Tanggal lain" },
];

const close = () => router.back();

export default function AddScreen() {
  const { active, loading } = useSpaces();

  if (loading || !active) {
    return (
      <FormScreen title="Catat transaksi" onClose={close}>
        <Loading />
      </FormScreen>
    );
  }
  if (!hasRole(active.role, "MEMBER")) {
    return (
      <FormScreen title="Catat transaksi" onClose={close}>
        <ErrorState message="Peran Anda di space ini hanya bisa melihat. Minta pemilik mengubah peran Anda untuk mencatat transaksi." />
      </FormScreen>
    );
  }
  // key: ganti space = form baru
  return <AddForm key={active.id} spaceInfo={active} />;
}

function AddForm({ spaceInfo }: { spaceInfo: SpaceSummary }) {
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
      <FormScreen title="Catat transaksi" onClose={close}>
        <Loading />
      </FormScreen>
    );
  }
  if (!refs.data) {
    return (
      <FormScreen title="Catat transaksi" onClose={close}>
        <ErrorState
          message={refs.error?.message ?? "Gagal memuat data."}
          onRetry={refs.retry}
        />
      </FormScreen>
    );
  }

  const wallets: Wallet[] = refs.data.wallets;
  const categories: Category[] = refs.data.categories.filter(
    (c) => c.type === type,
  );

  if (wallets.length === 0) {
    return (
      <FormScreen title="Catat transaksi" onClose={close}>
        <EmptyState
          title="Buat dompet dulu"
          body="Transaksi dicatat ke sebuah dompet, misalnya Tunai atau rekening bank."
        >
          <AuthButton
            title="Buat dompet"
            onPress={() => {
              router.back();
              router.push("/wallets/new");
            }}
          />
        </EmptyState>
      </FormScreen>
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
      router.back();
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
      style={isTransfer ? undefined : styles.half}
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
    <FormScreen
      title="Catat transaksi"
      subtitle={`Ke ${spaceInfo.name}`}
      onClose={close}
    >
      <AuthTabs
        tabs={TYPE_TABS}
        value={type}
        onChange={(t) => {
          setType(t);
          setCategoryId(null);
          setErrors({});
        }}
      />

      <AmountField
        label="Nominal"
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

      {isTransfer ? (
        <>
          <View style={styles.pair}>
            <SelectField
              style={styles.half}
              label="Dari dompet"
              value={walletId}
              options={walletOptions}
              onChange={(id) => {
                setWalletSel(id);
                clear("wallet");
              }}
            />
            <SelectField
              style={styles.half}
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
          <AuthField
            label="Biaya admin (opsional)"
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
        <>
          <CategoryGrid
            categories={categories}
            value={categoryId}
            error={errors.category}
            onChange={(id) => {
              setCategoryId(id);
              clear("category");
            }}
          />
          <View style={styles.pair}>
            <SelectField
              style={styles.half}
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
        </>
      )}

      {day === "custom" ? (
        <AuthField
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

      <AuthField
        label="Keterangan (opsional)"
        placeholder={
          isTransfer ? "Contoh: Isi saldo e-wallet" : "Contoh: Makan siang"
        }
        value={title}
        onChangeText={setTitle}
        maxLength={100}
        returnKeyType="done"
      />

      {isShared ? (
        <SwitchRow
          title="Hanya saya"
          description="Transaksi ini tidak muncul di daftar anggota lain"
          value={visibility === "PRIVATE"}
          onValueChange={(on) => setVisibility(on ? "PRIVATE" : "SHARED")}
        />
      ) : null}

      <View style={styles.submit}>
        <FormError message={errors.form} />
        <AuthButton
          title="Simpan transaksi"
          onPress={onSubmit}
          loading={submitting}
        />
      </View>
    </FormScreen>
  );
}

const styles = StyleSheet.create({
  pair: { flexDirection: "row", gap: 12 },
  half: { flex: 1 },
  submit: { marginTop: 8 },
});
