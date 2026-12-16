import { MaterialCommunityIcons } from "@expo/vector-icons";
import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { Pressable, StyleSheet, Switch, Text, View } from "react-native";
import { BottomSheet } from "../../../components/BottomSheet";
import { Button } from "../../../components/Button";
import {
  Card,
  ErrorState,
  goBack,
  Loading,
  Screen,
  ScreenHeader,
  SectionTitle,
} from "../../../components/SpaceUI";
import { CsvRow, parseCsv, toCsv } from "../../../lib/csv";
import { financeApi, Wallet } from "../../../lib/finance";
import { formatMoney } from "../../../lib/format";
import { useSpaces } from "../../../lib/SpaceContext";
import { hasRole } from "../../../lib/spaces";
import {
  space,
  useColors,
  useThemedStyles,
  type Colors,
} from "../../../lib/theme";
import {
  CSV_HEADERS,
  ImportIssue,
  ImportResult,
  MAX_IMPORT_ROWS,
  pickCsvFile,
  shareCsv,
  txTransferApi,
} from "../../../lib/txTransfer";
import { useLoad } from "../../../lib/useLoad";
import { formErrorMessage } from "../../../lib/validation";

type Busy = "preview" | "import" | null;

function Stat({
  label,
  value,
  tone,
}: {
  label: string;
  value: string | number;
  tone?: "error" | "ok";
}) {
  const c = useColors();
  const styles = useThemedStyles(makeStyles);
  const color = tone === "error" ? c.error : tone === "ok" ? c.primary : c.ink;
  return (
    <View style={styles.stat}>
      <Text style={styles.statLabel}>{label}</Text>
      <Text style={[styles.statValue, { color }]}>{value}</Text>
    </View>
  );
}

function IssueList({
  title,
  items,
  total,
  moreLabel,
  lineLabel,
  limit,
}: {
  title: string;
  items: ImportIssue[];
  total: number;
  moreLabel: (n: number) => string;
  lineLabel: (n: number) => string;
  limit: number;
}) {
  const styles = useThemedStyles(makeStyles);
  if (total === 0) return null;
  const shown = items.slice(0, limit);
  return (
    <View style={{ gap: space.sm }}>
      <SectionTitle>{title}</SectionTitle>
      <Card>
        {shown.map((it, i) => (
          <Text key={`${it.line}-${i}`} style={styles.issue}>
            <Text style={styles.issueLine}>{lineLabel(it.line)} </Text>
            {it.message}
          </Text>
        ))}
        {total > shown.length ? (
          <Text style={styles.hint}>{moreLabel(total - shown.length)}</Text>
        ) : null}
      </Card>
    </View>
  );
}

function ToggleItem({
  title,
  hint,
  value,
  onChange,
  last,
}: {
  title: string;
  hint: string;
  value: boolean;
  onChange: (v: boolean) => void;
  last?: boolean;
}) {
  const c = useColors();
  const styles = useThemedStyles(makeStyles);
  return (
    <View style={[styles.item, !last && styles.itemDivider]}>
      <View style={{ flex: 1, gap: 1 }}>
        <Text style={styles.itemTitle}>{title}</Text>
        <Text style={styles.hint} numberOfLines={2}>
          {hint}
        </Text>
      </View>
      <Switch
        value={value}
        onValueChange={onChange}
        trackColor={{ false: c.line, true: c.primary }}
        thumbColor="#FFFFFF"
        ios_backgroundColor={c.line}
        accessibilityLabel={title}
        {...{ activeThumbColor: "#FFFFFF" }}
      />
    </View>
  );
}

function PickItem({
  title,
  value,
  onPress,
  last,
}: {
  title: string;
  value: string;
  onPress: () => void;
  last?: boolean;
}) {
  const c = useColors();
  const styles = useThemedStyles(makeStyles);
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${title}: ${value}`}
      style={({ pressed }) => [
        styles.item,
        !last && styles.itemDivider,
        pressed && { opacity: 0.7 },
      ]}
    >
      <Text style={[styles.itemTitle, { flex: 1 }]}>{title}</Text>
      <Text style={styles.itemValue} numberOfLines={1}>
        {value}
      </Text>
      <MaterialCommunityIcons name="chevron-right" size={16} color={c.muted} />
    </Pressable>
  );
}

function Shell({ children }: { children: React.ReactNode }) {
  const { t } = useTranslation();
  return (
    <Screen>
      <ScreenHeader title={t("importTx.title")} />
      {children}
    </Screen>
  );
}

export default function ImportTransactionsScreen() {
  const { t } = useTranslation();
  const c = useColors();
  const styles = useThemedStyles(makeStyles);

  const { active, loading: spacesLoading } = useSpaces();
  const spaceId = active?.id ?? null;

  const wallets = useLoad(
    () =>
      spaceId ? financeApi.wallets(spaceId) : Promise.resolve([] as Wallet[]),
    [spaceId],
  );

  /* ---------- State (semua dideklarasikan dulu, sebelum dipakai) ---------- */
  const [file, setFile] = useState<{ name: string; rows: CsvRow[] } | null>(
    null,
  );
  const [defaultWallet, setDefaultWallet] = useState("");
  const [dupMode, setDupMode] = useState<"skip" | "keep">("skip");
  const [createWallets, setCreateWallets] = useState<"no" | "yes">("no");
  const [walletSheet, setWalletSheet] = useState(false);
  const [preview, setPreview] = useState<ImportResult | null>(null);
  const [done, setDone] = useState<ImportResult | null>(null);
  const [busy, setBusy] = useState<Busy>(null);
  const [error, setError] = useState<string>();
  const reqId = useRef(0);

  /* ---------- Nilai turunan ---------- */
  const hasWallets = (wallets.data?.length ?? 0) > 0;
  const defaultWalletName =
    wallets.data?.find((w) => w.id === defaultWallet)?.name ??
    t("importTx.noDefault");

  // space tanpa dompet: langsung buat dari nama di file
  useEffect(() => {
    if (!wallets.loading && wallets.data && wallets.data.length === 0) {
      setCreateWallets("yes");
    }
  }, [wallets.loading, wallets.data]);

  async function runPreview(
    f: { name: string; rows: CsvRow[] },
    wallet: string,
    mode: "skip" | "keep",
    create: boolean,
  ) {
    if (!spaceId) return;
    const id = ++reqId.current;
    setBusy("preview");
    setError(undefined);
    try {
      const r = await txTransferApi.importRows(spaceId, {
        rows: f.rows,
        dryRun: true,
        skipDuplicates: mode === "skip",
        defaultWalletId: wallet || undefined,
        createMissingWallets: create,
        tzOffset: new Date().getTimezoneOffset(),
        fileName: f.name,
      });
      if (id === reqId.current) setPreview(r);
    } catch (e) {
      if (id === reqId.current) {
        setPreview(null);
        setError(formErrorMessage(e));
      }
    } finally {
      if (id === reqId.current) setBusy(null);
    }
  }

  // ubah opsi -> hitung ulang pratinjau
  useEffect(() => {
    if (file) runPreview(file, defaultWallet, dupMode, createWallets === "yes");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [defaultWallet, dupMode, createWallets]);

  async function onPick() {
    if (busy) return;
    setError(undefined);
    try {
      const picked = await pickCsvFile();
      if (!picked) return;
      const parsed = parseCsv(picked.text);
      if (parsed.rows.length === 0) {
        setError(t("importTx.errEmpty"));
        return;
      }
      if (parsed.rows.length > MAX_IMPORT_ROWS) {
        setError(t("importTx.errTooMany", { max: MAX_IMPORT_ROWS }));
        return;
      }
      const f = { name: picked.name, rows: parsed.rows };
      setFile(f);
      setDone(null);
      await runPreview(f, defaultWallet, dupMode, createWallets === "yes");
    } catch (e) {
      setError(formErrorMessage(e));
    }
  }

  async function onTemplate() {
    try {
      const w1 = wallets.data?.[0]?.name ?? "Tunai";
      const w2 = wallets.data?.[1]?.name ?? "Bank";
      const csv = toCsv(CSV_HEADERS, [
        [
          "2026-12-01",
          "EXPENSE",
          25000,
          w1,
          "Makan di Luar",
          "Nasi goreng",
          "",
          "Warung Bu Tini",
          "",
          "",
          "SHARED",
        ],
        [
          "2026-12-01",
          "INCOME",
          5000000,
          w2,
          "Gaji",
          "Gaji Desember",
          "",
          "",
          "",
          "",
          "",
        ],
        [
          "2026-12-03",
          "TRANSFER",
          500000,
          w2,
          "",
          "Tarik tunai",
          "",
          "",
          w1,
          6500,
          "",
        ],
      ]);
      await shareCsv("template-transaksi.csv", csv);
    } catch (e) {
      setError(formErrorMessage(e));
    }
  }

  async function onImport() {
    if (!spaceId || !file || busy) return;
    setBusy("import");
    setError(undefined);
    try {
      const r = await txTransferApi.importRows(spaceId, {
        rows: file.rows,
        createMissingWallets: createWallets === "yes",
        dryRun: false,
        skipDuplicates: dupMode === "skip",
        defaultWalletId: defaultWallet || undefined,
        tzOffset: new Date().getTimezoneOffset(),
        fileName: file.name,
      });
      setDone(r);
    } catch (e) {
      setError(formErrorMessage(e));
    } finally {
      setBusy(null);
    }
  }

  if (spacesLoading || !active) {
    return (
      <Shell>
        <Loading />
      </Shell>
    );
  }
  if (!hasRole(active.role, "MEMBER")) {
    return (
      <Shell>
        <ErrorState message={t("importTx.viewerOnly")} />
      </Shell>
    );
  }

  const lineLabel = (n: number) => t("importTx.line", { n });
  const moreLabel = (n: number) => t("importTx.more", { n });
  const newWalletCount = preview?.newWallets?.length ?? 0;
  const doneNewWallets = done?.newWallets?.length ?? 0;

  const footer = done ? (
    <Button title={t("importTx.finish")} onPress={goBack} />
  ) : preview ? (
    <Button
      title={t("importTx.confirm", { count: preview.importable })}
      onPress={onImport}
      loading={busy === "import"}
      disabled={preview.importable === 0 || busy !== null}
    />
  ) : undefined;

  return (
    <Screen footer={footer}>
      <ScreenHeader
        title={t("importTx.title")}
        subtitle={t("importTx.subtitle", {
          name: active.name,
          interpolation: { escapeValue: false },
        })}
      />

      {error ? <ErrorState message={error} /> : null}

      {done ? (
        <Card style={styles.doneCard}>
          <MaterialCommunityIcons
            name="check-circle-outline"
            size={56}
            color={c.positive}
          />
          <Text style={styles.doneTitle}>
            {t("importTx.doneTitle", { count: done.imported ?? 0 })}
          </Text>
          {doneNewWallets > 0 ? (
            <Text style={styles.hint}>
              {t("importTx.doneWallets", { count: doneNewWallets })}
            </Text>
          ) : null}
          {done.total - (done.imported ?? 0) > 0 ? (
            <Text style={styles.hint}>
              {t("importTx.doneSkipped", {
                count: done.total - (done.imported ?? 0),
              })}
            </Text>
          ) : null}
          <Text style={styles.hint}>{t("importTx.doneBalance")}</Text>
        </Card>
      ) : (
        <>
          {!file ? (
            <Card style={{ gap: space.md }}>
              <Text style={styles.body}>{t("importTx.intro")}</Text>
              <Text style={styles.hint}>
                {t("importTx.introFormat", { max: MAX_IMPORT_ROWS })}
              </Text>
              <Button
                title={t("importTx.pick")}
                onPress={onPick}
                loading={busy !== null}
              />
              <Button
                title={t("importTx.template")}
                variant="secondary"
                onPress={onTemplate}
              />
            </Card>
          ) : (
            <>
              <Card style={{ gap: space.md }}>
                <View style={styles.fileRow}>
                  <MaterialCommunityIcons
                    name="file-document-outline"
                    size={20}
                    color={c.primary}
                  />
                  <Text style={styles.fileName} numberOfLines={1}>
                    {file.name}
                  </Text>
                </View>
                <Button
                  title={t("importTx.pickOther")}
                  variant="secondary"
                  onPress={onPick}
                  disabled={busy !== null}
                />
              </Card>

              <Card style={styles.settings}>
                <ToggleItem
                  title={t("importTx.skipDup")}
                  hint={t("importTx.skipDupHint")}
                  value={dupMode === "skip"}
                  onChange={(on) => setDupMode(on ? "skip" : "keep")}
                />
                <ToggleItem
                  title={t("importTx.autoWallets")}
                  hint={t("importTx.autoWalletsHint")}
                  value={createWallets === "yes"}
                  onChange={(on) => setCreateWallets(on ? "yes" : "no")}
                  last={!hasWallets}
                />
                {hasWallets ? (
                  <PickItem
                    title={t("importTx.defaultWallet")}
                    value={defaultWalletName}
                    onPress={() => setWalletSheet(true)}
                    last
                  />
                ) : null}
              </Card>

              <BottomSheet
                visible={walletSheet}
                onClose={() => setWalletSheet(false)}
                title={t("importTx.defaultWalletSheet")}
              >
                <View style={{ gap: space.sm }}>
                  {[
                    { id: "", name: t("importTx.noDefault") },
                    ...(wallets.data ?? []),
                  ].map((w) => {
                    const selected = w.id === defaultWallet;
                    return (
                      <Pressable
                        key={w.id || "none"}
                        onPress={() => {
                          setDefaultWallet(w.id);
                          setWalletSheet(false);
                        }}
                        accessibilityRole="radio"
                        accessibilityState={{ selected }}
                        style={({ pressed }) => [
                          styles.sheetRow,
                          selected && { borderColor: c.primary },
                          pressed && { opacity: 0.8 },
                        ]}
                      >
                        <Text
                          style={[
                            styles.itemTitle,
                            { flex: 1 },
                            selected && { color: c.primary },
                          ]}
                          numberOfLines={1}
                        >
                          {w.name}
                        </Text>
                        <MaterialCommunityIcons
                          name={
                            selected ? "check-circle" : "circle-outline"
                          }
                          size={20}
                          color={selected ? c.primary : c.line}
                        />
                      </Pressable>
                    );
                  })}
                </View>
              </BottomSheet>

              {busy === "preview" && !preview ? <Loading /> : null}

              {preview ? (
                <View style={{ gap: space.md, opacity: busy ? 0.6 : 1 }}>
                  <SectionTitle>{t("importTx.summary")}</SectionTitle>
                  <Card style={{ gap: space.sm }}>
                    <Stat label={t("importTx.sTotal")} value={preview.total} />
                    <Stat
                      label={t("importTx.sImportable")}
                      value={preview.importable}
                      tone="ok"
                    />
                    <Stat
                      label={t("importTx.sDup")}
                      value={preview.duplicates}
                    />
                    {newWalletCount > 0 ? (
                      <Stat
                        label={t("importTx.sNewWallets")}
                        value={preview.newWallets.map((w) => w.name).join(", ")}
                        tone="ok"
                      />
                    ) : null}
                    <Stat
                      label={t("importTx.sError")}
                      value={preview.errorCount}
                      tone={preview.errorCount > 0 ? "error" : undefined}
                    />
                    {preview.range ? (
                      <Stat
                        label={t("importTx.sRange")}
                        value={`${preview.range.from} – ${preview.range.to}`}
                      />
                    ) : null}
                    <Stat
                      label={t("importTx.sIncome")}
                      value={formatMoney(preview.totals.income)}
                    />
                    <Stat
                      label={t("importTx.sExpense")}
                      value={formatMoney(preview.totals.expense)}
                    />
                  </Card>

                  <IssueList
                    title={t("importTx.errors")}
                    items={preview.errors}
                    total={preview.errorCount}
                    moreLabel={moreLabel}
                    lineLabel={lineLabel}
                    limit={10}
                  />
                  <IssueList
                    title={t("importTx.warnings")}
                    items={preview.warnings}
                    total={preview.warningCount}
                    moreLabel={moreLabel}
                    lineLabel={lineLabel}
                    limit={5}
                  />
                </View>
              ) : null}
            </>
          )}
        </>
      )}
    </Screen>
  );
}

const makeStyles = (c: Colors) =>
  StyleSheet.create({
    body: { fontSize: 14, lineHeight: 21, color: c.ink },
    hint: { fontSize: 12, lineHeight: 17, color: c.muted },
    fileRow: { flexDirection: "row", alignItems: "center", gap: space.sm },
    fileName: { flex: 1, fontSize: 14, fontWeight: "600", color: c.ink },
    stat: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
      gap: space.md,
    },
    statLabel: { fontSize: 13, color: c.muted },
    statValue: {
      fontSize: 13,
      fontWeight: "500",
      flexShrink: 1,
      textAlign: "right",
    },
    issue: { fontSize: 12, lineHeight: 18, color: c.ink },
    issueLine: { fontWeight: "600", color: c.muted },
    doneCard: { alignItems: "center", gap: space.sm, paddingVertical: 24 },
    doneTitle: {
      fontSize: 16,
      fontWeight: "600",
      color: c.ink,
      textAlign: "center",
    },
    settings: { gap: 0, paddingVertical: 0 },
    item: {
      flexDirection: "row",
      alignItems: "center",
      gap: space.sm,
      minHeight: 52,
      paddingVertical: 8,
    },
    itemDivider: {
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderBottomColor: c.line,
    },
    itemTitle: { fontSize: 14, fontWeight: "500", color: c.ink },
    itemValue: { maxWidth: "50%", fontSize: 13, color: c.muted },
    sheetRow: {
      flexDirection: "row",
      alignItems: "center",
      gap: space.sm,
      padding: space.md,
      borderRadius: 6,
      borderWidth: 1,
      borderColor: c.line,
      backgroundColor: c.surface,
    },
  });
