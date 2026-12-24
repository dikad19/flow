import { MaterialCommunityIcons } from "@expo/vector-icons";
import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type ComponentProps,
} from "react";
import {
  Alert,
  FlatList,
  LayoutChangeEvent,
  NativeScrollEvent,
  NativeSyntheticEvent,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  useWindowDimensions,
  View,
} from "react-native";
import { useTranslation } from "react-i18next";
import {
  Bill,
  BillFrequency,
  BillPayInput,
  billsApi,
  dateKey,
  isPaid,
  occurrencesInMonth,
} from "../lib/bills";
import {
  space,
  useColors,
  useThemedStyles,
  withAlpha,
  type Colors,
} from "../lib/theme";
import { BottomSheet } from "./BottomSheet";
import { useLayout } from "../lib/layout";
import { usePrivacy } from "../lib/privacy";
import { digitsOnly, groupThousands } from "../lib/format";
import { Skeleton } from "./Skeleton";

type IconName = ComponentProps<typeof MaterialCommunityIcons>["name"];

// Sama dengan /wallets/new
const R = 6;
const FIELD_H = 40;

const GAP = 6;

const FREQUENCIES: { key: BillFrequency; labelKey: string }[] = [
  { key: "MONTHLY", labelKey: "billCal.freq.MONTHLY" },
  { key: "YEARLY", labelKey: "billCal.freq.YEARLY" },
];

export function BillCalendarSkeleton() {
  const s = useThemedStyles(createStyles);
  const { isTablet } = useLayout();
  const cellShape = isTablet ? { height: 88, borderRadius: 8 } : null;
  const days = [0, 1, 2, 3, 4, 5, 6];
  const bone = (box: number, width: number, height: number) => (
    <View style={{ height: box, justifyContent: "center" }}>
      <Skeleton tone="dark" width={width} height={height} radius={4} />
    </View>
  );

  return (
    <View style={s.card}>
      <View style={s.head}>
        <View style={{ flex: 1, gap: 1 }}>
          {bone(18, 40, 12)}
          {bone(15, 140, 9)}
        </View>
        <Skeleton tone="dark" width={26} height={26} radius={13} />
      </View>

      <View>
        <View style={[s.weekRow, { gap: GAP }]}>
          {days.map((i) => (
            <View key={i} style={{ flex: 1, alignItems: "center" }}>
              {bone(18, 10, 12)}
            </View>
          ))}
        </View>
        <View style={s.page}>
          {days.map((i) => (
            <View key={i} style={[s.cell, cellShape, { flex: 1 }]}>
              {bone(21, 16, 14)}
              <Skeleton tone="dark" width={26} height={26} radius={13} />
            </View>
          ))}
        </View>
        <View style={s.pageDots}>
          {[0, 1, 2, 3, 4].map((i) => (
            <View key={i} style={s.pageDot} />
          ))}
        </View>
      </View>

      <View style={s.detail}>
        {bone(17, 80, 11)}
        {bone(17, 160, 11)}
      </View>
    </View>
  );
}
/** Warna brand (Spotify, Netflix, dst.) sengaja tetap, sama di light dan dark. */
function billStyle(title: string): { icon: IconName; color: string } {
  const t = title.toLowerCase();

  if (/spotify/.test(t)) return { icon: "spotify", color: "#1DB954" };
  if (/netflix/.test(t)) return { icon: "netflix", color: "#E50914" };
  if (/youtube/.test(t)) return { icon: "youtube", color: "#FF0000" };
  if (/disney|hbo|vidio|prime video|apple tv|streaming/.test(t))
    return { icon: "television-play", color: "#4F46E5" };
  if (/icloud|google one|onedrive|dropbox|cloud/.test(t))
    return { icon: "cloud", color: "#2E90FA" };

  // Utilitas
  if (/listrik|\bpln\b|electric|\bpower\b/.test(t))
    return { icon: "lightning-bolt", color: "#F5B301" };
  if (/wi-?fi|internet|indihome/.test(t))
    return { icon: "wifi", color: "#2E90FA" };
  if (/\bair\b|pdam|\bwater\b/.test(t))
    return { icon: "water", color: "#06AED4" };
  if (/pulsa|\bphone\b|telp|\bdata\b|paket data/.test(t))
    return { icon: "cellphone", color: "#7A5AF8" };

  if (/bpjs|asuransi|insurance|prudential|allianz/.test(t))
    return { icon: "shield-check", color: "#12B76A" };
  if (/\bgym\b|fitness/.test(t)) return { icon: "dumbbell", color: "#F04438" };
  if (/sekolah|school|\bukt\b|\bspp\b|kuliah|kursus|course/.test(t))
    return { icon: "school", color: "#0E9384" };
  if (/\bkost?\b|sewa|\brent\b|rumah/.test(t))
    return { icon: "home", color: "#B54708" };
  if (/cicil|loan|kredit|pinjam/.test(t))
    // Dulu #344054: nyaris tak terlihat di atas surface gelap
    return { icon: "credit-card", color: "#667085" };

  return { icon: "receipt-text", color: "#F79009" };
}

const sameDay = (a: Date, b: Date) =>
  a.getFullYear() === b.getFullYear() &&
  a.getMonth() === b.getMonth() &&
  a.getDate() === b.getDate();

const startOfWeek = (d: Date) => {
  const x = new Date(d.getFullYear(), d.getMonth(), d.getDate());
  x.setDate(x.getDate() - ((x.getDay() + 6) % 7)); // minggu mulai Senin
  return x;
};

const short = (d: Date, locale: string) =>
  d.toLocaleDateString(locale, { month: "short", day: "numeric" });

export type DayTotals = Record<number, { income: number; expense: number }>;
type WalletLite = { id: string; name: string };
type FormState = { bill: Bill | null; nonce: number };
type DueState = { bill: Bill; due: Date }; // satu jatuh tempo tertentu
type PayState = DueState & { nonce: number };

/* ---------- Ringkasan keluar / masuk satu hari ---------- */
function FlowStat({
  icon,
  tint,
  label,
  value,
}: {
  icon: IconName;
  tint: string;
  label: string;
  value: string;
}) {
  const s = useThemedStyles(createStyles);
  return (
    <View style={s.flowStat}>
      <View style={[s.flowIcon, { backgroundColor: withAlpha(tint, 0.12) }]}>
        <MaterialCommunityIcons name={icon} size={14} color={tint} />
      </View>
      <View style={{ flex: 1 }}>
        <Text style={s.flowLabel}>{label}</Text>
        <Text style={s.flowValue} numberOfLines={1}>
          {value}
        </Text>
      </View>
    </View>
  );
}

export function BillCalendar({
  spaceId,
  month,
  currency,
  dayTotals,
  bills,
  wallets,
  canEdit,
  onChanged,
}: {
  spaceId: string;
  month: Date; // tanggal 1 bulan yang sedang aktif
  currency: string;
  dayTotals: DayTotals;
  bills: Bill[];
  wallets: WalletLite[];
  canEdit: boolean;
  onChanged: () => void;
}) {
  const { t, i18n } = useTranslation();
  const locale = i18n.language === "id" ? "id-ID" : "en-US";
  const weekdays = t("billCal.weekdays", { returnObjects: true }) as string[];
  const c = useColors();
  const s = useThemedStyles(createStyles);
  const { isTablet } = useLayout();
  const cellShape = isTablet ? { height: 88, borderRadius: 8 } : null;
  const year = month.getFullYear();
  const m = month.getMonth();
  const today = new Date();
  const isThisMonth = today.getFullYear() === year && today.getMonth() === m;
  const daysInMonth = new Date(year, m + 1, 0).getDate();
  const { money } = usePrivacy();
  const weeks = useMemo(() => {
    const out: Date[][] = [];
    const last = new Date(year, m, daysInMonth);
    const st = startOfWeek(new Date(year, m, 1));
    while (st <= last) {
      out.push(
        Array.from(
          { length: 7 },
          (_, i) => new Date(st.getFullYear(), st.getMonth(), st.getDate() + i),
        ),
      );
      st.setDate(st.getDate() + 7);
    }
    return out;
  }, [year, m, daysInMonth]);

  const todayWeek = isThisMonth
    ? Math.max(
        0,
        weeks.findIndex((w) => w.some((d) => sameDay(d, today))),
      )
    : 0;

  const [width, setWidth] = useState(0);
  const [weekIndex, setWeekIndex] = useState(todayWeek);
  const [selected, setSelected] = useState<Date | null>(null);

  // `form` mengatur buka/tutup; `lastForm` menjaga isi sheet saat animasi tutup
  const [form, setForm] = useState<FormState | null>(null);
  const lastForm = useRef<FormState | null>(null);
  if (form) lastForm.current = form;
  const shownForm = form ?? lastForm.current;
  const openForm = (bill: Bill | null) => setForm({ bill, nonce: Date.now() });

  // Menu aksi (Ubah / Hapus) per tagihan; `lastMenu` menjaga isi saat animasi tutup
  const [menu, setMenu] = useState<DueState | null>(null);
  const lastMenu = useRef<DueState | null>(null);
  if (menu) lastMenu.current = menu;
  const shownMenu = menu ?? lastMenu.current;

  // Sheet pembayaran
  const [pay, setPay] = useState<PayState | null>(null);
  const lastPay = useRef<PayState | null>(null);
  if (pay) lastPay.current = pay;
  const shownPay = pay ?? lastPay.current;
  const openPay = (bill: Bill, due: Date) =>
    setPay({ bill, due, nonce: Date.now() });

  const listRef = useRef<FlatList<Date[]>>(null);
  const indexRef = useRef(todayWeek);
  const targetRef = useRef<number | null>(null);
  useEffect(() => {
    indexRef.current = todayWeek;
    setWeekIndex(todayWeek);
    setSelected(null);
    targetRef.current = null;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [year, m]);

  const billsOn = (d: Date) =>
    bills.filter((b) =>
      occurrencesInMonth(b, d.getFullYear(), d.getMonth()).includes(
        d.getDate(),
      ),
    );

  const monthBills = useMemo(() => {
    let count = 0;
    let total = 0;
    for (let d = 1; d <= daysInMonth; d++) {
      for (const b of bills) {
        if (occurrencesInMonth(b, year, m).includes(d)) {
          count++;
          total += b.amount;
        }
      }
    }
    return { count, total };
  }, [bills, year, m, daysInMonth]);

  const changeWeek = (i: number) => {
    if (i < 0 || i >= weeks.length) return;
    indexRef.current = i;
    setWeekIndex(i);
  };

  const goTo = (i: number) => {
    if (i < 0 || i >= weeks.length) return;
    targetRef.current = i;
    listRef.current?.scrollToIndex({ index: i, animated: true });
    changeWeek(i);
  };

  const onScroll = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    if (!width) return;
    const i = Math.round(e.nativeEvent.contentOffset.x / width);

    // Sedang animasi menuju minggu tertentu: abaikan sampai tiba
    if (targetRef.current !== null) {
      if (i === targetRef.current) targetRef.current = null;
      return;
    }

    if (i !== indexRef.current) changeWeek(i);
  };

  const onLayout = (e: LayoutChangeEvent) =>
    setWidth(e.nativeEvent.layout.width);

  const week = weeks[Math.min(weekIndex, weeks.length - 1)];
  const weekLabel =
    week[0].getMonth() === week[6].getMonth()
      ? `${week[0].getDate()} – ${short(week[6], locale)}`
      : `${short(week[0], locale)} – ${short(week[6], locale)}`;

  const cellW = width ? (width - GAP * 7) / 7 : 0;
  const selInMonth =
    !!selected && selected.getMonth() === m && selected.getFullYear() === year;
  const selTotals =
    selected && selInMonth ? dayTotals[selected.getDate()] : undefined;
  const selExpense = selTotals?.expense ?? 0;
  const selIncome = selTotals?.income ?? 0;
  const selBills = selected ? billsOn(selected) : [];

  // Saat belum ada yang dipilih, detail menampilkan tagihan minggu yang terlihat
  const weekBills = week.flatMap((d) => billsOn(d).map((b) => ({ b, d })));
  const confirmDelete = (b: Bill) =>
    Alert.alert(
      t("billCal.deleteTitle"),
      t("billCal.deleteMsg", { title: b.title }),
      [
        { text: t("billCal.cancel"), style: "cancel" },
        {
          text: t("billCal.delete"),
          style: "destructive",
          onPress: async () => {
            try {
              await billsApi.remove(spaceId, b.id);
              onChanged();
            } catch (e: any) {
              Alert.alert(
                t("billCal.failed"),
                e?.message ?? t("billCal.deleteFailed"),
              );
            }
          },
        },
      ],
    );

  const todayStart = new Date(
    today.getFullYear(),
    today.getMonth(),
    today.getDate(),
  );
  const renderWeek = ({ item }: { item: Date[] }) => (
    <View style={[s.page, { width }]}>
      {item.map((d) => {
        const inMonth = d.getMonth() === m && d.getFullYear() === year;
        const isToday = sameDay(d, today);
        const isSel = !!selected && sameDay(d, selected);
        const dow = (d.getDay() + 6) % 7; // 0 = Senin
        const isWeekend = dow >= 5;
        const dayBills = billsOn(d);
        const first = dayBills[0];
        const st = first ? billStyle(first.title) : null;
        const extra = dayBills.length - 1;
        const allPaid =
          dayBills.length > 0 && dayBills.every((b) => isPaid(b, d));
        const anyLate = d < todayStart && dayBills.some((b) => !isPaid(b, d));
        const ringColor = allPaid
          ? c.positive
          : anyLate
            ? c.error
            : "transparent";

        return (
          <Pressable
            key={d.toISOString()}
            onPress={() => setSelected(isSel ? null : d)}
            style={[
              s.cell,
              { width: cellW },
              cellShape,
              isSel && s.cellSel,
              !inMonth && { opacity: 0.4 },
            ]}
          >
            <View style={s.dateWrap}>
              <Text
                style={[
                  s.dateText,
                  isWeekend && { color: c.error },
                  isToday && !isSel && { color: c.primary },
                  isSel && { color: isWeekend ? c.error : c.primary },
                ]}
              >
                {d.getDate()}
              </Text>
              {isToday ? <View style={s.todayDot} /> : null}
            </View>

            {st ? (
              <View style={[s.iconRing, { borderColor: ringColor }]}>
                <View style={[s.icon, { backgroundColor: st.color }]}>
                  <MaterialCommunityIcons
                    name={st.icon}
                    size={14}
                    color="#fff"
                  />
                  {extra > 0 ? (
                    <View style={s.badge}>
                      <Text style={s.badgeText}>+{extra}</Text>
                    </View>
                  ) : null}
                </View>
                {allPaid ? (
                  <View style={s.checkBadge}>
                    <MaterialCommunityIcons
                      name="check"
                      size={9}
                      color={c.onPrimary}
                    />
                  </View>
                ) : null}
              </View>
            ) : (
              <View
                style={[
                  s.icon,
                  s.iconEmpty,
                  isSel && { borderColor: withAlpha(c.primary, 0.4) },
                ]}
              />
            )}
          </Pressable>
        );
      })}
    </View>
  );

  const renderBillRow = (b: Bill, due: Date, dateLabel?: string) => {
    const st = billStyle(b.title);
    const paid = isPaid(b, due);
    const late = !paid && due < todayStart;
    return (
      <View key={b.id + dateKey(due)} style={s.billRow}>
        <View style={[s.billIcon, { backgroundColor: st.color + "22" }]}>
          <MaterialCommunityIcons name={st.icon} size={18} color={st.color} />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={s.billTitle} numberOfLines={1}>
            {b.title}
          </Text>
          <View style={s.subRow}>
            <Text style={[s.billSub, { flexShrink: 1 }]} numberOfLines={1}>
              {dateLabel ? `${dateLabel} - ` : ""}
              {b.frequency === "MONTHLY"
                ? t("billCal.everyMonth")
                : t("billCal.everyYear")}
            </Text>
            {paid ? (
              <Text
                style={[
                  s.statusTag,
                  {
                    color: c.positive,
                    backgroundColor: withAlpha(c.positive, 0.12),
                  },
                ]}
              >
                {t("billCal.paid")}
              </Text>
            ) : late ? (
              <Text
                style={[
                  s.statusTag,
                  {
                    color: c.error,
                    backgroundColor: withAlpha(c.error, 0.1),
                  },
                ]}
              >
                {t("billCal.late")}
              </Text>
            ) : null}
          </View>
        </View>
        <Text style={s.billAmount}>{money(b.amount, currency)}</Text>
        {canEdit ? (
          <Pressable
            hitSlop={8}
            onPress={() => setMenu({ bill: b, due })}
            accessibilityRole="button"
            accessibilityLabel={t("billCal.actionsFor", { title: b.title })}
            style={({ pressed }) => [s.moreBtn, pressed && { opacity: 0.6 }]}
          >
            <MaterialCommunityIcons
              name="dots-vertical"
              size={20}
              color={c.muted}
            />
          </Pressable>
        ) : null}
      </View>
    );
  };

  return (
    <View style={s.card}>
      {/* Header: judul + aksi */}
      <View style={s.head}>
        <View style={{ flex: 1 }}>
          <Text style={s.title}>{t("billCal.title")}</Text>
          <Text style={s.sub} numberOfLines={1}>
            {t("billCal.summary", {
              n: monthBills.count,
              total: money(monthBills.total, currency),
            })}
          </Text>
        </View>
        {isThisMonth && weekIndex !== todayWeek ? (
          <Pressable onPress={() => goTo(todayWeek)} style={s.todayChip}>
            <Text style={s.todayText}>{t("billCal.today")}</Text>
          </Pressable>
        ) : null}
        {canEdit ? (
          <Pressable
            onPress={() => openForm(null)}
            style={({ pressed }) => [s.addBtn, { opacity: pressed ? 0.7 : 1 }]}
            accessibilityRole="button"
            accessibilityLabel={t("billCal.add")}
          >
            <MaterialCommunityIcons name="plus" size={14} color={c.onPrimary} />
          </Pressable>
        ) : null}
      </View>

      <View
        onLayout={onLayout}
        style={{ overflow: "hidden", minHeight: isTablet ? 152 : 164 }}
      >
        {width > 0 ? (
          <>
            <View style={[s.weekRow, { gap: GAP }]}>
              {weekdays.map((w, i) => {
                const active = !!selected && sameDay(week[i], selected);
                const weekend = i >= 5;
                return (
                  <Text
                    key={i}
                    style={[
                      s.weekday,
                      { width: cellW },
                      weekend && { color: c.error },
                      active && s.weekdayActive,
                      active && weekend && { color: c.error },
                    ]}
                  >
                    {w}
                  </Text>
                );
              })}
            </View>
            <FlatList
              key={`${year}-${m}-${width}`}
              ref={listRef}
              data={weeks}
              renderItem={renderWeek}
              keyExtractor={(w) => w[0].toISOString()}
              horizontal
              pagingEnabled
              onScrollBeginDrag={() => {
                targetRef.current = null;
              }}
              showsHorizontalScrollIndicator={false}
              initialScrollIndex={todayWeek}
              getItemLayout={(_, i) => ({
                length: width,
                offset: width * i,
                index: i,
              })}
              onScroll={onScroll}
              scrollEventThrottle={16}
              // `s` ikut masuk supaya sel dirender ulang saat tema berganti
              extraData={[bills, dayTotals, selected, s, isTablet]}
            />
            <View style={s.pageDots}>
              {weeks.map((_, i) => (
                <View
                  key={i}
                  style={[s.pageDot, i === weekIndex && s.pageDotActive]}
                />
              ))}
            </View>
          </>
        ) : null}
      </View>

      {/* Detail hari terpilih */}
      <View style={s.detail}>
        {selected ? (
          <>
            <Text style={s.detailDate}>
              {selected.toLocaleDateString(locale, {
                weekday: "long",
                day: "numeric",
                month: "long",
              })}
            </Text>

            {selExpense > 0 || selIncome > 0 ? (
              <View style={s.flowBox}>
                <FlowStat
                  icon="arrow-up"
                  tint={c.error}
                  label={t("billCal.out")}
                  value={money(selExpense, currency)}
                />
                <View style={s.flowLine} />
                <FlowStat
                  icon="arrow-down"
                  tint={c.positive}
                  label={t("billCal.in")}
                  value={money(selIncome, currency)}
                />
              </View>
            ) : null}

            {selBills.length === 0 ? (
              <Text style={s.empty}>{t("billCal.emptyDay")}</Text>
            ) : (
              selBills.map((b) => renderBillRow(b, selected))
            )}
          </>
        ) : (
          <>
            <Text style={s.detailDate}>{weekLabel}</Text>
            {weekBills.length === 0 ? (
              <Text style={s.empty}>{t("billCal.emptyWeek")}</Text>
            ) : (
              weekBills.map(({ b, d }) =>
                renderBillRow(
                  b,
                  d,
                  d.toLocaleDateString(locale, {
                    weekday: "short",
                    day: "numeric",
                  }),
                ),
              )
            )}
          </>
        )}
      </View>

      {shownMenu ? (
        <BottomSheet
          visible={!!menu}
          onClose={() => setMenu(null)}
          title={shownMenu.bill.title}
          subtitle={money(shownMenu.bill.amount, currency)}
        >
          <View style={s.menuList}>
            {!isPaid(shownMenu.bill, shownMenu.due) ? (
              <>
                <Pressable
                  onPress={() => {
                    const { bill: b, due: d } = shownMenu;
                    setMenu(null);
                    setTimeout(() => openPay(b, d), 250);
                  }}
                  accessibilityRole="button"
                  style={({ pressed }) => [
                    s.menuItem,
                    pressed && { opacity: 0.6 },
                  ]}
                >
                  <MaterialCommunityIcons
                    name="cash-check"
                    size={20}
                    color={c.primary}
                  />
                  <Text style={[s.menuText, { color: c.primary }]}>
                    {t("billCal.menu.pay")}
                  </Text>
                </Pressable>
                <View style={s.menuDivider} />
              </>
            ) : null}
            <Pressable
              onPress={() => {
                const b = shownMenu.bill;
                setMenu(null);
                setTimeout(() => openForm(b), 250);
              }}
              accessibilityRole="button"
              style={({ pressed }) => [s.menuItem, pressed && { opacity: 0.6 }]}
            >
              <MaterialCommunityIcons
                name="pencil-outline"
                size={20}
                color={c.ink}
              />
              <Text style={s.menuText}>{t("billCal.menu.edit")}</Text>
            </Pressable>
            <View style={s.menuDivider} />
            <Pressable
              onPress={() => {
                const b = shownMenu.bill;
                setMenu(null);
                setTimeout(() => confirmDelete(b), 250);
              }}
              accessibilityRole="button"
              style={({ pressed }) => [s.menuItem, pressed && { opacity: 0.6 }]}
            >
              <MaterialCommunityIcons
                name="trash-can-outline"
                size={20}
                color={c.error}
              />
              <Text style={[s.menuText, { color: c.error }]}>
                {t("billCal.menu.delete")}
              </Text>
            </Pressable>
          </View>
        </BottomSheet>
      ) : null}

      {shownPay ? (
        <PayForm
          key={shownPay.nonce}
          visible={!!pay}
          bill={shownPay.bill}
          due={shownPay.due}
          wallets={wallets}
          currency={currency}
          onClose={() => setPay(null)}
          onPay={async (input) => {
            await billsApi.pay(spaceId, shownPay.bill.id, input);
            onChanged();
            setPay(null);
          }}
        />
      ) : null}

      {shownForm ? (
        <BillForm
          key={shownForm.nonce}
          visible={!!form}
          bill={shownForm.bill}
          defaultDay={(selected ?? week[0]).getDate()}
          year={(selected ?? week[0]).getFullYear()}
          month={(selected ?? week[0]).getMonth()}
          wallets={wallets}
          onClose={() => setForm(null)}
          onSave={async (input) => {
            if (shownForm.bill)
              await billsApi.update(spaceId, shownForm.bill.id, input);
            else await billsApi.create(spaceId, input);
            onChanged();
            setForm(null);
          }}
        />
      ) : null}
    </View>
  );
}

/* ---------- Form tambah / ubah (bottom sheet) ---------- */

type FieldKey = "title" | "amount" | "day";

function BillForm({
  visible,
  bill,
  defaultDay,
  year,
  month,
  wallets,
  onClose,
  onSave,
}: {
  visible: boolean;
  bill: Bill | null;
  defaultDay: number;
  year: number;
  month: number;
  wallets: WalletLite[];
  onClose: () => void;
  onSave: (input: {
    title: string;
    amount: number;
    frequency: BillFrequency;
    startDate: string;
    walletId: string;
  }) => Promise<void>;
}) {
  const { t } = useTranslation();
  const c = useColors();
  const s = useThemedStyles(createStyles);
  const { height } = useWindowDimensions();
  const existing = bill ? new Date(bill.startDate) : null;

  const [title, setTitle] = useState(bill?.title ?? "");
  const [amountText, setAmountText] = useState(
    bill ? digitsOnly(String(bill.amount)) : "",
  );
  const [day, setDay] = useState(
    String(existing ? existing.getDate() : Math.min(defaultDay, 28)),
  );
  const [frequency, setFrequency] = useState<BillFrequency>(
    bill?.frequency ?? "MONTHLY",
  );
  const [walletId, setWalletId] = useState(
    bill?.walletId ?? wallets[0]?.id ?? "",
  );
  const [focus, setFocus] = useState<FieldKey | null>(null);
  const [errors, setErrors] = useState<
    Partial<Record<FieldKey | "wallet", string>>
  >({});
  const [formError, setFormError] = useState<string | undefined>();
  const [saving, setSaving] = useState(false);

  // Dompet bisa baru dimuat setelah form terbuka: pilih yang pertama otomatis
  useEffect(() => {
    if (!walletId && wallets.length > 0) setWalletId(wallets[0].id);
  }, [wallets, walletId]);

  const boxStyle = (key: FieldKey) => [
    s.fieldBox,
    focus === key && { borderColor: c.primary },
    !!errors[key] && { borderColor: c.error },
  ];
  const focusProps = (key: FieldKey) => ({
    onFocus: () => setFocus(key),
    onBlur: () => setFocus((f) => (f === key ? null : f)),
  });
  const clearError = (key: FieldKey) =>
    setErrors((e) => ({ ...e, [key]: undefined }));

  const submit = async () => {
    if (saving) return;
    const amt = Number(digitsOnly(amountText)) || 0;
    const d = Number(day);
    const next: typeof errors = {};
    if (!title.trim()) next.title = t("billCal.form.errTitle");
    if (!amt) next.amount = t("billCal.form.errAmount");
    if (!d || d < 1 || d > 28) next.day = t("billCal.form.errDay");
    if (!walletId) next.wallet = t("billCal.form.errWallet");
    setErrors(next);
    // Blok dompet disembunyikan saat kosong, jadi errornya tampil di banner atas
    setFormError(!walletId ? t("billCal.form.errWalletBanner") : undefined);
    if (Object.keys(next).length > 0) return;

    // Ubah: pertahankan bulan/tahun mulai asli, ubah harinya saja
    const sy = existing ? existing.getFullYear() : year;
    const sm = existing ? existing.getMonth() : month;
    setSaving(true);
    try {
      await onSave({
        title: title.trim(),
        amount: amt,
        frequency,
        startDate: new Date(sy, sm, d, 12).toISOString(),
        walletId,
      });
    } catch (e: any) {
      setFormError(e?.message ?? t("billCal.form.saveFailed"));
      setSaving(false);
    }
  };

  return (
    <BottomSheet
      visible={visible}
      onClose={onClose}
      title={bill ? t("billCal.form.editTitle") : t("billCal.form.newTitle")}
      subtitle={t("billCal.form.subtitle")}
    >
      <>
        <ScrollView
          style={{ maxHeight: height * 0.55 }}
          contentContainerStyle={s.form}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          {formError ? (
            <View style={s.formError} accessibilityRole="alert">
              <MaterialCommunityIcons
                name="alert-circle-outline"
                size={16}
                color={c.error}
              />
              <Text style={s.formErrorText}>{formError}</Text>
            </View>
          ) : null}

          {/* Nama */}
          <View style={s.field}>
            <Text style={s.fieldLabel}>{t("billCal.form.name")}</Text>
            <View style={boxStyle("title")}>
              <TextInput
                style={s.fieldInput}
                value={title}
                onChangeText={(v) => {
                  setTitle(v);
                  clearError("title");
                }}
                placeholder={t("billCal.form.namePlaceholder")}
                placeholderTextColor={c.muted}
                maxLength={40}
                accessibilityLabel={t("billCal.form.name")}
                {...focusProps("title")}
              />
            </View>
            {errors.title ? (
              <Text style={s.fieldError}>{errors.title}</Text>
            ) : null}
          </View>

          {/* Jumlah */}
          <View style={s.field}>
            <Text style={s.fieldLabel}>{t("billCal.form.amount")}</Text>
            <View style={boxStyle("amount")}>
              <Text style={s.amountPrefix}>Rp</Text>
              <TextInput
                style={[s.fieldInput, s.amountInput]}
                value={groupThousands(amountText)}
                onChangeText={(v) => {
                  setAmountText(digitsOnly(v));
                  clearError("amount");
                }}
                placeholder="0"
                placeholderTextColor={c.muted}
                keyboardType="number-pad"
                inputMode="numeric"
                maxLength={18}
                accessibilityLabel={t("billCal.form.amountA11y")}
                {...focusProps("amount")}
              />
            </View>
            {errors.amount ? (
              <Text style={s.fieldError}>{errors.amount}</Text>
            ) : null}
          </View>

          {/* Tanggal + pengulangan */}
          <View style={s.twoCol}>
            <View style={[s.field, { width: 96 }]}>
              <Text style={s.fieldLabel}>{t("billCal.form.day")}</Text>
              <View style={boxStyle("day")}>
                <TextInput
                  style={[s.fieldInput, { textAlign: "center" }]}
                  value={day}
                  onChangeText={(v) => {
                    setDay(digitsOnly(v));
                    clearError("day");
                  }}
                  keyboardType="number-pad"
                  inputMode="numeric"
                  maxLength={2}
                  accessibilityLabel={t("billCal.form.dayA11y")}
                  {...focusProps("day")}
                />
              </View>
              {errors.day ? (
                <Text style={s.fieldError}>{errors.day}</Text>
              ) : null}
            </View>

            <View style={[s.field, { flex: 1 }]}>
              <Text style={s.fieldLabel}>{t("billCal.form.repeat")}</Text>
              <View style={s.segment} accessibilityRole="radiogroup">
                {FREQUENCIES.map((f) => {
                  const sel = frequency === f.key;
                  return (
                    <Pressable
                      key={f.key}
                      onPress={() => setFrequency(f.key)}
                      accessibilityRole="radio"
                      accessibilityState={{ selected: sel }}
                      style={[s.segItem, sel && s.segItemActive]}
                    >
                      <Text style={[s.segText, sel && s.segTextActive]}>
                        {t(f.labelKey)}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>
          </View>

          {/* Dompet: disembunyikan jika belum ada dompet */}
          {wallets.length > 0 ? (
            <View style={s.field}>
              <Text style={s.fieldLabel}>{t("billCal.form.paidFrom")}</Text>
              <View style={s.chips} accessibilityRole="radiogroup">
                {wallets.map((w) => {
                  const sel = walletId === w.id;
                  return (
                    <Pressable
                      key={w.id}
                      onPress={() => {
                        setWalletId(w.id);
                        setErrors((e) => ({ ...e, wallet: undefined }));
                      }}
                      accessibilityRole="radio"
                      accessibilityState={{ selected: sel }}
                      style={[s.chip, sel && s.chipActive]}
                    >
                      <MaterialCommunityIcons
                        name="wallet-outline"
                        size={16}
                        color={sel ? c.primary : c.muted}
                      />
                      <Text
                        style={[s.chipText, sel && { color: c.primary }]}
                        numberOfLines={1}
                      >
                        {w.name}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>
          ) : null}
        </ScrollView>

        {/* Footer: tetap terlihat, dengan jarak dan border di atas */}
        <View style={s.formFooter}>
          <View style={s.formActions}>
            <Pressable
              onPress={onClose}
              accessibilityRole="button"
              style={({ pressed }) => [
                s.btn,
                s.btnGhost,
                pressed && { opacity: 0.7 },
              ]}
            >
              <Text style={[s.btnText, { color: c.ink }]}>
                {t("billCal.cancel")}
              </Text>
            </Pressable>
            <Pressable
              onPress={submit}
              disabled={saving}
              accessibilityRole="button"
              style={({ pressed }) => [
                s.btn,
                s.btnPrimary,
                (pressed || saving) && { opacity: 0.7 },
              ]}
            >
              <Text style={s.btnText}>
                {saving ? t("billCal.form.saving") : t("billCal.form.save")}
              </Text>
            </Pressable>
          </View>
        </View>
      </>
    </BottomSheet>
  );
}

/* ---------- Form bayar tagihan (bottom sheet) ---------- */

function PayForm({
  visible,
  bill,
  due,
  wallets,
  currency,
  onClose,
  onPay,
}: {
  visible: boolean;
  bill: Bill;
  due: Date;
  wallets: WalletLite[];
  currency: string;
  onClose: () => void;
  onPay: (input: BillPayInput) => Promise<void>;
}) {
  const { t, i18n } = useTranslation();
  const locale = i18n.language === "id" ? "id-ID" : "en-US";
  const c = useColors();
  const s = useThemedStyles(createStyles);
  const [amountText, setAmountText] = useState(digitsOnly(String(bill.amount)));
  const [walletId, setWalletId] = useState(
    wallets.some((w) => w.id === bill.walletId)
      ? bill.walletId
      : (wallets[0]?.id ?? ""),
  );
  const [focused, setFocused] = useState(false);
  const [error, setError] = useState<string | undefined>();
  const [saving, setSaving] = useState(false);
  const isEarly = dateKey(due) > dateKey(new Date());
  const todayLabel = new Date().toLocaleDateString(locale, {
    day: "numeric",
    month: "long",
  });
  const submit = async () => {
    if (saving) return;
    const amt = Number(digitsOnly(amountText)) || 0;
    if (!amt) return setError(t("billCal.pay.errAmount"));
    if (!walletId) return setError(t("billCal.pay.errWallet"));
    setError(undefined);
    setSaving(true);
    try {
      await onPay({ dueDate: dateKey(due), amount: amt, walletId });
    } catch (e: any) {
      setError(e?.message ?? t("billCal.pay.failed"));
      setSaving(false);
    }
  };
  const { money } = usePrivacy();
  const dueLabel = due.toLocaleDateString(locale, {
    day: "numeric",
    month: "long",
  });

  return (
    <BottomSheet
      visible={visible}
      onClose={onClose}
      title={t("billCal.pay.title")}
      subtitle={t("billCal.pay.subtitle", {
        title: bill.title,
        date: dueLabel,
      })}
    >
      <>
        <View style={s.form}>
          {error ? (
            <View style={s.formError} accessibilityRole="alert">
              <MaterialCommunityIcons
                name="alert-circle-outline"
                size={16}
                color={c.error}
              />
              <Text style={s.formErrorText}>{error}</Text>
            </View>
          ) : null}

          <View style={s.field}>
            <Text style={s.fieldLabel}>{t("billCal.pay.amount")}</Text>
            <View style={[s.fieldBox, focused && { borderColor: c.primary }]}>
              <Text style={s.amountPrefix}>Rp</Text>
              <TextInput
                style={[s.fieldInput, s.amountInput]}
                value={groupThousands(amountText)}
                onChangeText={(v) => {
                  setAmountText(digitsOnly(v));
                  setError(undefined);
                }}
                placeholder="0"
                placeholderTextColor={c.muted}
                keyboardType="number-pad"
                inputMode="numeric"
                maxLength={18}
                accessibilityLabel={t("billCal.pay.amount")}
                onFocus={() => setFocused(true)}
                onBlur={() => setFocused(false)}
              />
            </View>
            <Text style={s.payHint}>
              {t("billCal.pay.hint", { amount: money(bill.amount, currency) })}
            </Text>
            {isEarly ? (
              <View style={s.earlyHint}>
                <MaterialCommunityIcons
                  name="information-outline"
                  size={14}
                  color={c.primary}
                />
                <Text style={s.earlyHintText}>
                  {t("billCal.pay.early", { today: todayLabel, due: dueLabel })}
                </Text>
              </View>
            ) : null}
          </View>

          {wallets.length > 0 ? (
            <View style={s.field}>
              <Text style={s.fieldLabel}>{t("billCal.form.paidFrom")}</Text>
              <View style={s.chips} accessibilityRole="radiogroup">
                {wallets.map((w) => {
                  const sel = walletId === w.id;
                  return (
                    <Pressable
                      key={w.id}
                      onPress={() => setWalletId(w.id)}
                      accessibilityRole="radio"
                      accessibilityState={{ selected: sel }}
                      style={[s.chip, sel && s.chipActive]}
                    >
                      <MaterialCommunityIcons
                        name="wallet-outline"
                        size={16}
                        color={sel ? c.primary : c.muted}
                      />
                      <Text
                        style={[s.chipText, sel && { color: c.primary }]}
                        numberOfLines={1}
                      >
                        {w.name}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>
          ) : null}
        </View>

        <View style={s.formFooter}>
          <View style={s.formActions}>
            <Pressable
              onPress={onClose}
              accessibilityRole="button"
              style={({ pressed }) => [
                s.btn,
                s.btnGhost,
                pressed && { opacity: 0.7 },
              ]}
            >
              <Text style={[s.btnText, { color: c.ink }]}>
                {t("billCal.cancel")}
              </Text>
            </Pressable>
            <Pressable
              onPress={submit}
              disabled={saving}
              accessibilityRole="button"
              style={({ pressed }) => [
                s.btn,
                s.btnPrimary,
                (pressed || saving) && { opacity: 0.7 },
              ]}
            >
              <Text style={s.btnText}>
                {saving ? t("billCal.pay.processing") : t("billCal.pay.submit")}
              </Text>
            </Pressable>
          </View>
        </View>
      </>
    </BottomSheet>
  );
}

/** Didefinisikan di level module supaya useThemedStyles (useMemo) stabil. */
const createStyles = (c: Colors) =>
  StyleSheet.create({
    head: {
      flexDirection: "row",
      alignItems: "center",
      gap: 4,
      marginBottom: 10,
    },
    title: { fontSize: 14, fontWeight: "500", color: c.ink, lineHeight: 18 },
    sub: { fontSize: 11, color: c.muted, marginTop: 1, lineHeight: 15 },

    todayText: { fontSize: 12, fontWeight: "600", color: c.primary },
    addBtn: {
      width: 26,
      height: 26,
      borderRadius: 16,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: c.primary,
      marginLeft: 2,
    },

    weekRow: {
      flexDirection: "row",
      marginBottom: 6,
      paddingHorizontal: GAP / 2,
    },
    page: {
      flexDirection: "row",
      gap: GAP,
      paddingHorizontal: GAP / 2,
    },

    pageDots: {
      flexDirection: "row",
      justifyContent: "center",
      gap: 5,
      marginTop: 20,
      marginBottom: 15,
    },
    pageDot: {
      width: 5,
      height: 5,
      borderRadius: 3,
      backgroundColor: c.line,
    },
    pageDotActive: { backgroundColor: c.primary, width: 14 },

    card: {
      backgroundColor: c.surface,
      borderRadius: R,
      padding: 14,
      borderWidth: 1,
      borderColor: c.line,
      gap: 10,
    },
    todayChip: {
      paddingHorizontal: 10,
      paddingVertical: 5,
      borderRadius: R,
      backgroundColor: c.surface,
    },

    weekday: {
      textAlign: "center",
      fontSize: 14,
      color: c.muted,
      fontWeight: "500",
      lineHeight: 18,
    },
    weekdayActive: { color: c.primary },
    cell: {
      height: 100,
      borderRadius: 999,
      backgroundColor: c.surface,
      alignItems: "center",
      justifyContent: "space-between",
      paddingTop: 14,
      paddingBottom: 12,
      borderWidth: 1.5,
      borderColor: c.line,
    },
    cellSel: {
      backgroundColor: withAlpha(c.primary, 0.12),
      borderColor: c.primary,
    },
    earlyHint: {
      flexDirection: "row",
      alignItems: "center",
      gap: 6,
      padding: 8,
      borderRadius: R,
      backgroundColor: c.primarySoft,
    },
    earlyHintText: { flex: 1, fontSize: 12, color: c.primary },
    dateText: { fontSize: 17, fontWeight: "500", color: c.ink },

    icon: {
      width: 26,
      height: 26,
      borderRadius: 13,
      alignItems: "center",
      justifyContent: "center",
    },
    iconEmpty: {
      borderWidth: 1.5,
      borderStyle: "dashed",
      borderColor: c.line,
    },
    badge: {
      position: "absolute",
      top: -7,
      right: -9,
      minWidth: 16,
      height: 16,
      borderRadius: 8,
      paddingHorizontal: 3,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: c.primary,
      borderWidth: 1.5,
      borderColor: c.surface,
    },
    badgeText: { fontSize: 8, color: c.onPrimary },
    dateWrap: { alignItems: "center", gap: 3 },
    todayDot: {
      width: 5,
      height: 5,
      borderRadius: 3,
      backgroundColor: c.primary,
    },

    /* detail hari / minggu */
    detail: {
      borderTopWidth: StyleSheet.hairlineWidth,
      borderTopColor: c.line,
      paddingTop: 14,
      gap: 10,
    },
    detailDate: {
      fontSize: 13,
      fontWeight: "500",
      color: c.ink,
      lineHeight: 17,
    },
    empty: { fontSize: 13, color: c.muted, lineHeight: 17 },

    flowBox: {
      flexDirection: "row",
      alignItems: "center",
      paddingVertical: 8,
      paddingHorizontal: 10,
      borderRadius: R,
      backgroundColor: c.paper,
    },
    flowStat: { flex: 1, flexDirection: "row", alignItems: "center", gap: 8 },
    flowIcon: {
      width: 24,
      height: 24,
      borderRadius: R - 2,
      alignItems: "center",
      justifyContent: "center",
    },
    flowLabel: { fontSize: 11, color: c.muted },
    flowValue: { fontSize: 13, fontWeight: "600", color: c.ink },
    flowLine: {
      width: StyleSheet.hairlineWidth,
      alignSelf: "stretch",
      marginHorizontal: 10,
      backgroundColor: c.line,
    },

    billRow: {
      flexDirection: "row",
      alignItems: "center",
      gap: 10,
      padding: 10,
      borderRadius: R,
      backgroundColor: c.paper,
    },
    billIcon: {
      width: 32,
      height: 32,
      borderRadius: R - 2,
      alignItems: "center",
      justifyContent: "center",
    },
    billTitle: { fontSize: 14, fontWeight: "600", color: c.ink },
    billSub: { fontSize: 12, color: c.muted },
    subRow: { flexDirection: "row", alignItems: "center", gap: 6 },
    statusTag: {
      fontSize: 10,
      fontWeight: "600",
      paddingHorizontal: 6,
      paddingVertical: 1,
      borderRadius: R - 2,
      overflow: "hidden",
    },
    payHint: { fontSize: 12, color: c.muted },
    billAmount: { fontSize: 13, fontWeight: "600", color: c.ink },
    moreBtn: {
      width: 28,
      height: 28,
      marginRight: -6,
      alignItems: "center",
      justifyContent: "center",
    },

    /* menu aksi tagihan */
    menuList: {
      borderRadius: R,
      borderWidth: 1.5,
      borderColor: c.line,
      backgroundColor: c.surface,
      overflow: "hidden",
    },
    menuItem: {
      flexDirection: "row",
      alignItems: "center",
      gap: 12,
      height: 48,
      paddingHorizontal: space.md,
    },
    menuText: { fontSize: 14, fontWeight: "500", color: c.ink },
    menuDivider: {
      height: StyleSheet.hairlineWidth,
      backgroundColor: c.line,
    },
    iconRing: {
      width: 32,
      height: 32,
      borderRadius: 16,
      borderWidth: 2,
      alignItems: "center",
      justifyContent: "center",
    },
    checkBadge: {
      position: "absolute",
      bottom: -4,
      right: -4,
      width: 14,
      height: 14,
      borderRadius: 7,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: c.positive,
      borderWidth: 1.5,
      borderColor: c.surface,
    },

    /* form bottom sheet */
    form: { gap: space.md },
    field: { gap: 6 },
    twoCol: {
      flexDirection: "row",
      gap: space.md,
      alignItems: "flex-start",
    },
    fieldLabel: { fontSize: 14, fontWeight: "600", color: c.ink },
    fieldBox: {
      flexDirection: "row",
      alignItems: "center",
      gap: space.sm,
      height: FIELD_H,
      paddingHorizontal: space.md,
      borderRadius: R,
      borderWidth: 1.5,
      borderColor: c.line,
      backgroundColor: c.surface,
      overflow: "hidden",
    },
    fieldInput: {
      flex: 1,
      minWidth: 0,
      fontSize: 14,
      color: c.ink,
      paddingVertical: 0,
      // Matikan outline hitam bawaan browser (border fokus sudah diatur fieldBox)
      ...(Platform.OS === "web"
        ? ({ outlineStyle: "none", outlineWidth: 0 } as any)
        : null),
    },
    fieldError: { fontSize: 12, color: c.error },
    amountPrefix: { fontSize: 16, fontWeight: "500", color: c.muted },
    amountInput: { fontSize: 18, fontWeight: "600" },

    segment: {
      flexDirection: "row",
      gap: 2,
      padding: 3,
      height: FIELD_H,
      borderRadius: R,
      borderWidth: 1.5,
      borderColor: c.line,
      backgroundColor: c.surface,
    },
    segItem: {
      flex: 1,
      alignItems: "center",
      justifyContent: "center",
      borderRadius: R - 2,
    },
    segItemActive: { backgroundColor: c.primary },
    segText: { fontSize: 13, fontWeight: "500", color: c.muted },
    segTextActive: { color: c.onPrimary, fontWeight: "600" },

    chips: { flexDirection: "row", flexWrap: "wrap", gap: space.sm },
    chip: {
      flexDirection: "row",
      alignItems: "center",
      gap: 6,
      maxWidth: "100%",
      minHeight: 34,
      paddingHorizontal: 12,
      borderRadius: R,
      borderWidth: 1.5,
      borderColor: c.line,
      backgroundColor: c.surface,
    },
    chipActive: {
      borderColor: c.primary,
      backgroundColor: c.paper,
    },
    chipText: {
      flexShrink: 1,
      fontSize: 13,
      fontWeight: "500",
      color: c.ink,
    },

    formError: {
      flexDirection: "row",
      alignItems: "center",
      gap: 6,
      padding: 10,
      borderRadius: R,
      backgroundColor: withAlpha(c.error, 0.08),
    },
    formErrorText: { flex: 1, fontSize: 12, color: c.error },

    formFooter: {
      marginTop: space.md,
      paddingTop: space.md,
      borderTopWidth: StyleSheet.hairlineWidth,
      borderTopColor: c.line,
    },
    formActions: { flexDirection: "row", gap: 10 },
    btn: {
      flex: 1,
      height: FIELD_H,
      borderRadius: R,
      alignItems: "center",
      justifyContent: "center",
      paddingHorizontal: space.md,
    },
    btnGhost: {
      borderWidth: 1.5,
      borderColor: c.line,
      backgroundColor: c.surface,
    },
    btnPrimary: { backgroundColor: c.primary },
    btnText: { fontSize: 14, fontWeight: "500", color: c.onPrimary },
  });
