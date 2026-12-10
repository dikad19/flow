import { Ionicons } from "@expo/vector-icons";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { Button } from "../../../components/Button";
import { FormatTabs } from "../../../components/FormatTabs";
import {
  Card,
  ErrorState,
  Loading,
  Screen,
  ScreenHeader,
} from "../../../components/SpaceUI";
import { toCsv } from "../../../lib/csv";
import { dayKey, monthRange } from "../../../lib/format";
import { useSpaces } from "../../../lib/SpaceContext";
import {
  space,
  useColors,
  useThemedStyles,
  type Colors,
} from "../../../lib/theme";
import {
  CSV_HEADERS,
  exportRowToCells,
  shareCsv,
  txTransferApi,
} from "../../../lib/txTransfer";
import { formErrorMessage } from "../../../lib/validation";
import {
  exportTransactions,
  statementLabels,
  type ExportFormat,
} from "../../../lib/walletStatement";

type Range = "month" | "lastMonth" | "year" | "all";

const RANGES: Range[] = ["month", "lastMonth", "year", "all"];

function rangeDates(r: Range): { from?: Date; to?: Date } {
  const y = new Date().getFullYear();
  if (r === "month") return monthRange(0);
  if (r === "lastMonth") return monthRange(-1);
  if (r === "year")
    return { from: new Date(y, 0, 1), to: new Date(y + 1, 0, 1) };
  return {};
}

/** "1 Des 2026 – 31 Des 2026" (batas akhir eksklusif, jadi dikurangi sehari) */
function rangeText(r: Range, locale: string, allLabel: string) {
  const { from, to } = rangeDates(r);
  if (!from || !to) return allLabel;
  const last = new Date(to.getFullYear(), to.getMonth(), to.getDate() - 1);
  const fmt = (d: Date) =>
    d.toLocaleDateString(locale, {
      day: "numeric",
      month: "short",
      year: "numeric",
    });
  return `${fmt(from)} – ${fmt(last)}`;
}

function RangeTabs({
  value,
  onChange,
  disabled,
}: {
  value: Range;
  onChange: (r: Range) => void;
  disabled?: boolean;
}) {
  const { t } = useTranslation();
  const c = useColors();
  const styles = useThemedStyles(makeStyles);
  return (
    <View
      style={styles.segment}
      accessibilityRole="radiogroup"
      accessibilityLabel={t("exportTx.range")}
    >
      {RANGES.map((r) => {
        const selected = r === value;
        const label = t(`exportTx.ranges.${r}`);
        return (
          <Pressable
            key={r}
            onPress={() => onChange(r)}
            disabled={disabled}
            accessibilityRole="radio"
            accessibilityState={{ selected }}
            accessibilityLabel={label}
            style={({ pressed }) => [
              styles.segItem,
              selected && { backgroundColor: c.primary },
              pressed && !selected && { opacity: 0.7 },
            ]}
          >
            <Text
              style={[
                styles.segText,
                selected && { color: c.onPrimary, fontWeight: "600" },
              ]}
              numberOfLines={1}
            >
              {label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

export default function ExportTransactionsScreen() {
  const { t, i18n } = useTranslation();
  const c = useColors();
  const styles = useThemedStyles(makeStyles);
  const { active, loading } = useSpaces();

  const [range, setRange] = useState<Range>("month");
  const [format, setFormat] = useState<ExportFormat>("pdf");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();
  const [result, setResult] = useState<{ count: number; truncated: boolean }>();

  const locale = i18n.language?.startsWith("id") ? "id-ID" : "en-US";

  function pickRange(r: Range) {
    setRange(r);
    setResult(undefined);
    setError(undefined);
  }

  function pickFormat(f: ExportFormat) {
    setFormat(f);
    setResult(undefined);
    setError(undefined);
  }

  async function onExport() {
    if (!active || busy) return;
    setBusy(true);
    setError(undefined);
    setResult(undefined);
    try {
      const { from, to } = rangeDates(range);
      const slug =
        active.name
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, "-")
          .replace(/^-|-$/g, "") || "space";
      const fileName = `transaksi-${slug}-${dayKey(new Date())}`;

      if (format === "csv") {
        // jalur CSV lama, tidak berubah
        const r = await txTransferApi.exportRows(active.id, { from, to });
        if (r.rows.length === 0) {
          setError(t("exportTx.empty"));
          return;
        }
        const csv = toCsv(CSV_HEADERS, r.rows.map(exportRowToCells));
        await shareCsv(`${fileName}.csv`, csv);
        setResult({ count: r.rows.length, truncated: r.truncated });
      } else {
        const r = await exportTransactions({
          spaceId: active.id,
          from,
          to,
          format: "pdf",
          fileName,
          dialogTitle: t("exportTx.title"),
          walletName: active.name,
          walletType: "",
          periodLabel: rangeText(range, locale, t("exportTx.allTime")),
          generatedAt: new Date().toLocaleDateString(locale, {
            day: "numeric",
            month: "long",
            year: "numeric",
          }),
          currency: "IDR",
          labels: statementLabels(t),
          accent: c.primary,
        });
        if (r.count === 0) {
          setError(t("exportTx.empty"));
          return;
        }
        setResult(r);
      }
    } catch (e) {
      setError(formErrorMessage(e));
    } finally {
      setBusy(false);
    }
  }

  if (loading || !active) {
    return (
      <Screen>
        <ScreenHeader title={t("exportTx.title")} />
        <Loading />
      </Screen>
    );
  }

  return (
    <Screen
      footer={
        <Button
          title={t("exportTx.action")}
          onPress={onExport}
          loading={busy}
        />
      }
    >
      <ScreenHeader
        title={t("exportTx.title")}
        subtitle={t("exportTx.subtitle", {
          name: active.name,
          interpolation: { escapeValue: false },
        })}
      />

      {error ? <ErrorState message={error} /> : null}

      <Card style={{ gap: space.sm }}>
        <FormatTabs value={format} onChange={pickFormat} disabled={busy} />
        <RangeTabs value={range} onChange={pickRange} disabled={busy} />
        <View style={styles.infoRow}>
          <Ionicons name="calendar-outline" size={14} color={c.muted} />
          <Text style={styles.hint}>
            {rangeText(range, locale, t("exportTx.allTime"))}
          </Text>
        </View>
      </Card>

      <Text style={styles.note}>{t("exportTx.hint")}</Text>

      {result ? (
        <View style={styles.resultWrap}>
          <View style={styles.resultRow}>
            <Ionicons name="checkmark-circle" size={18} color={c.positive} />
            <Text style={styles.resultText}>
              {t("exportTx.done", { count: result.count })}
            </Text>
          </View>
          {result.truncated ? (
            <Text style={styles.hint}>{t("exportTx.truncated")}</Text>
          ) : null}
        </View>
      ) : null}
    </Screen>
  );
}

const makeStyles = (c: Colors) =>
  StyleSheet.create({
    segment: {
      flexDirection: "row",
      gap: 2,
      padding: 4,
      borderRadius: 6,
      borderWidth: 1,
      borderColor: c.line,
      backgroundColor: c.paper,
    },
    segItem: {
      flex: 1,
      minHeight: 32,
      alignItems: "center",
      justifyContent: "center",
      paddingHorizontal: 4,
      borderRadius: 4,
    },
    segText: { fontSize: 12, fontWeight: "500", color: c.muted },
    infoRow: { flexDirection: "row", alignItems: "center", gap: 6 },
    hint: { fontSize: 12, lineHeight: 17, color: c.muted },
    note: { fontSize: 12, lineHeight: 17, color: c.muted },
    resultWrap: { gap: 4 },
    resultRow: { flexDirection: "row", alignItems: "center", gap: 6 },
    resultText: { fontSize: 13, fontWeight: "600", color: c.ink },
  });
