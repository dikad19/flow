import { useRef, useState } from "react";
import {
  Image,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextProps,
  View,
} from "react-native";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { captureRef } from "react-native-view-shot";
import * as Sharing from "expo-sharing";
import * as Clipboard from "expo-clipboard";
// SDK 54 ke bawah: import dari "expo-media-library"
import * as MediaLibrary from "expo-media-library/legacy";
import { useTranslation } from "react-i18next";
import { BottomSheet } from "./BottomSheet";
import { useAuth } from "../lib/auth";
import { useColors } from "../lib/theme";
import { canShareDirect, shareDirect, Target } from "../lib/shareTargets";

const DOODLE = require("../../assets/images/auth-doodle/auth-doodle-light.png");
const LOGO = require("../app/logo.png");
const APP_NAME = "Flow";
const IS_WEB = Platform.OS === "web";
const TILE = 250;
const doodleSize = IS_WEB ? DOODLE : Image.resolveAssetSource(DOODLE);
const TILE_H = TILE * (doodleSize?.height / doodleSize?.width || 1);
const BASE_URL = process.env.EXPO_PUBLIC_SHARE_URL;
const CARD = { w: 270, h: 420, outW: 1080, outH: 1680 };
const T = (props: TextProps) => <Text allowFontScaling={false} {...props} />;

type Cell = { n: number; key: string; status: string } | null;

type Props = {
  visible: boolean;
  onClose: () => void;
  current: number;
  monthLabel: string;
  weekdays: string[];
  today: string;
  firstDay?: string | null;
  /** isi kalender bulan yang tampil; null = sel kosong sebelum tanggal 1 */
  cells: Cell[];
};

export function ShareStreakSheet({
  visible,
  onClose,
  current,
  monthLabel,
  weekdays,
  today,
  firstDay,
  cells,
}: Props) {
  const c = useColors();
  const { t } = useTranslation();
  const { user } = useAuth();
  const card = useRef<View>(null);
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const lit = (d?: Cell) => d?.status === "done" || d?.status === "frozen";
  const rows = Array.from({ length: Math.ceil(cells.length / 7) }, (_, r) =>
    Array.from({ length: 7 }, (_, i) => cells[r * 7 + i] ?? null),
  );
  const handle = `@${user?.username ?? ""}`;
  const link =
    BASE_URL && user?.username ? `${BASE_URL}/u/${user.username}` : null;
  const message = t("streak.shareText", { count: current });
  const fileName = `flow-streak-${current}.png`;

  async function captureWeb() {
    const html2canvas = (await import("html2canvas-pro")).default;
    const canvas = await html2canvas(card.current as unknown as HTMLElement, {
      scale: CARD.outW / CARD.w,
      useCORS: true,
      onclone: (doc: Document, el: HTMLElement) => {
        el.querySelectorAll("img").forEach((img) => {
          const bg = img.previousElementSibling as HTMLElement | null;
          if (!bg?.style.backgroundImage) return;
          const size = doc.defaultView?.getComputedStyle(bg).backgroundSize;
          img.style.objectFit = size === "contain" ? "contain" : "cover";
          img.style.opacity = "1";
          img.style.zIndex = "0";
          bg.style.backgroundImage = "none";
        });
      },
    });
    return canvas.toDataURL("image/png");
  }

  const capture = (result: "data-uri" | "tmpfile") =>
    IS_WEB
      ? captureWeb()
      : captureRef(card, {
          format: "png",
          quality: 1,
          width: CARD.outW,
          height: CARD.outH,
          result,
        });

  async function run(failText: string, task: () => Promise<void>) {
    if (busy) return;
    setBusy(true);
    setNote("");
    try {
      await task();
    } catch (e) {
      const msg = (e as Error)?.message ?? String(e);
      if (
        (e as Error)?.name === "AbortError" ||
        /did not share|cancel/i.test(msg)
      )
        return;
      console.error(failText, e);
      setNote(`${failText}: ${msg}`);
    } finally {
      setBusy(false);
    }
  }

  const copy = () =>
    run("Couldn't copy", async () => {
      await Clipboard.setStringAsync(link ?? message);
      setNote(link ? "Link copied" : "Text copied");
    });

  const download = () =>
    run("Couldn't download", async () => {
      if (IS_WEB) {
        const a = document.createElement("a");
        a.href = await capture("data-uri");
        a.download = fileName;
        document.body.appendChild(a);
        a.click();
        a.remove();
        setNote("Image downloaded");
        return;
      }
      const { granted } = await MediaLibrary.requestPermissionsAsync(true);
      if (!granted) {
        setNote("Allow photo access in Settings to save the image");
        return;
      }
      const uri = await capture("tmpfile");
      await MediaLibrary.saveToLibraryAsync(
        uri.startsWith("file://") ? uri : `file://${uri}`,
      );
      setNote("Saved to your gallery");
    });

  const share = (target?: Target) =>
    run("Couldn't share", async () => {
      if (target && canShareDirect(target)) {
        await shareDirect(target, await capture("data-uri"), link ?? message);
        return;
      }
      await Sharing.shareAsync(await capture("tmpfile"), {
        mimeType: "image/png",
        UTI: "public.png",
      });
    });

  const base = [
    { icon: "download", label: "Download", color: null, onPress: download },
    {
      icon: "link-variant",
      label: link ? "Copy link" : "Copy text",
      color: null,
      onPress: copy,
    },
  ] as const;
  const actions = IS_WEB
    ? base
    : ([
        {
          icon: "whatsapp",
          label: "WhatsApp",
          color: "#25D366",
          onPress: () => share("whatsapp"),
        },
        {
          icon: "instagram",
          label: "Stories",
          color: "#D6249F",
          onPress: () => share("instagram"),
        },
        ...base,
        {
          icon: "dots-horizontal",
          label: "More",
          color: null,
          onPress: () => share(),
        },
      ] as const);

  return (
    <BottomSheet
      visible={visible}
      onClose={onClose}
      title={t("streak.share")}
      flush
    >
      <View style={s.content}>
        <View style={s.preview}>
          <View ref={card} collapsable={false} style={s.card}>
            <View style={s.doodle}>
              {Array.from(
                {
                  length: Math.ceil(CARD.w / TILE) * Math.ceil(CARD.h / TILE_H),
                },
                (_, i) => (
                  <Image
                    key={i}
                    source={DOODLE}
                    resizeMode="cover"
                    style={{ width: TILE, height: TILE_H }}
                  />
                ),
              )}
            </View>
            <View style={s.brand}>
              <Image source={LOGO} style={s.logo} resizeMode="contain" />
              <T style={s.brandName}>{APP_NAME}</T>
            </View>
            <T style={s.quote}>{t(`streak.motivation${current % 3}`)}</T>
            <View style={s.panel}>
              <T style={s.month}>{monthLabel}</T>
              <View style={s.week}>
                {weekdays.map((w) => (
                  <T key={w} style={s.weekday}>
                    {w}
                  </T>
                ))}
              </View>
              {rows.map((row, r) => (
                <View key={r} style={s.week}>
                  {row.map((d, i) => {
                    if (!d) return <View key={i} style={s.cell} />;
                    const index = r * 7 + i;
                    const prev = lit(d) && lit(cells[index - 1]);
                    const next = lit(d) && lit(cells[index + 1]);
                    const frozen = d.status === "frozen";
                    const broken = d.status === "break";
                    const pending = d.status === "today";
                    return (
                      <View key={d.key} style={s.cell}>
                        <View style={s.slot}>
                          {prev || next ? (
                            <View
                              style={[
                                s.band,
                                {
                                  left: prev ? 0 : "50%",
                                  right: next ? 0 : "50%",
                                },
                              ]}
                            />
                          ) : null}
                          {d.status === "none" ? (
                            <View style={s.bullet} />
                          ) : (
                            <View
                              style={[
                                s.dot,
                                frozen && s.dotFrozen,
                                broken && s.dotBroken,
                                pending && s.dotPending,
                              ]}
                            >
                              <MaterialCommunityIcons
                                name={
                                  broken
                                    ? "calendar-remove"
                                    : frozen
                                      ? "snowflake"
                                      : "fire"
                                }
                                size={14}
                                color={
                                  broken
                                    ? "#DC2626"
                                    : frozen
                                      ? "#2B93C4"
                                      : pending
                                        ? "#94A3B8"
                                        : "#263B63"
                                }
                              />
                            </View>
                          )}
                        </View>
                        <View style={s.labelRow}>
                          {d.key === firstDay ? (
                            <MaterialCommunityIcons
                              name="flag-variant-outline"
                              size={9}
                              color="#263B63"
                            />
                          ) : null}
                          <T style={[s.num, d.key === today && s.numToday]}>
                            {d.n}
                          </T>
                        </View>
                      </View>
                    );
                  })}
                </View>
              ))}
            </View>

            <T style={s.handle}>{handle}</T>
          </View>
        </View>

        {note ? <Text style={[s.note, { color: c.muted }]}>{note}</Text> : null}

        <View style={[s.divider, { backgroundColor: c.line }]} />

        <View style={s.row}>
          {actions.map((x) => (
            <Pressable
              key={x.icon}
              onPress={x.onPress}
              disabled={busy}
              accessibilityRole="button"
              accessibilityLabel={x.label}
              style={({ pressed }) => [
                s.action,
                (pressed || busy) && { opacity: 0.6 },
              ]}
            >
              <View
                style={[
                  s.circle,
                  x.color
                    ? { backgroundColor: x.color }
                    : { borderWidth: 1, borderColor: c.line },
                ]}
              >
                <MaterialCommunityIcons
                  name={x.icon}
                  size={18}
                  color={x.color ? "#FFFFFF" : c.primary}
                />
              </View>
              <Text style={[s.label, { color: c.muted }]} numberOfLines={1}>
                {x.label}
              </Text>
            </Pressable>
          ))}
        </View>
      </View>
    </BottomSheet>
  );
}

const s = StyleSheet.create({
  card: {
    width: CARD.w,
    height: CARD.h,
    backgroundColor: "#F5F7FB",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: 14,
    overflow: "hidden",
  },
  doodle: {
    position: "absolute",
    top: 0,
    left: 0,
    width: CARD.w,
    height: CARD.h,
    flexDirection: "row",
    flexWrap: "wrap",
    alignContent: "flex-start",
    overflow: "hidden",
    opacity: 0.6,
  },
  brand: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  handle: { fontSize: 11, fontWeight: "600", color: "#202B3E" },
  panel: {
    width: 246,
    paddingVertical: 8,
    gap: 3,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: "#E2E8F0",
    backgroundColor: "#FFFFFF",
    overflow: "hidden",
  },
  month: {
    textAlign: "center",
    paddingTop: 6,
    paddingBottom: 14,
    fontSize: 13,
    fontWeight: "700",
    color: "#202B3E",
  },
  quote: {
    paddingHorizontal: 20,
    fontSize: 12,
    fontWeight: "500",
    textAlign: "center",
    maxWidth: "80%",
    color: "#202B3E",
  },

  logo: { width: 18, height: 18 },
  brandName: { fontSize: 13, fontWeight: "600", color: "#263B63" },

  week: { flexDirection: "row" },
  weekday: { flex: 1, textAlign: "center", fontSize: 9, color: "#64748B" },
  cell: { flex: 1, alignItems: "center", gap: 2 },
  slot: {
    alignSelf: "stretch",
    height: 22,
    alignItems: "center",
    justifyContent: "center",
  },
  band: {
    position: "absolute",
    top: 0,
    bottom: 0,
    backgroundColor: "rgba(38,59,99,0.14)",
  },
  dot: {
    width: 22,
    height: 22,
    borderRadius: 11,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#F5F7FB",
  },
  dotFrozen: { backgroundColor: "#DDF1FA" },
  dotBroken: { backgroundColor: "#FEE2E2" },
  dotPending: { borderWidth: 1, borderStyle: "dashed", borderColor: "#263B63" },
  bullet: { width: 5, height: 5, borderRadius: 3, backgroundColor: "#E2E8F0" },
  labelRow: { flexDirection: "row", alignItems: "center", gap: 1 },
  num: { fontSize: 9, lineHeight: 12, color: "#202B3E" },
  numToday: { fontWeight: "700", color: "#263B63" },
  content: { alignItems: "center", gap: 14 },
  preview: { borderRadius: 12, overflow: "hidden" },

  badge: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#263B63",
  },
  number: { fontSize: 30, lineHeight: 36, fontWeight: "700", color: "#202B3E" },
  caption: { fontSize: 10, color: "#64748B" },

  grid: { width: 210, flexDirection: "row", flexWrap: "wrap" },

  day: {
    width: 18,
    height: 18,
    borderRadius: 9,
    alignItems: "center",
    justifyContent: "center",
  },
  dayDone: { backgroundColor: "#263B63" },
  dayFrozen: { backgroundColor: "#2B93C4" },
  dayNum: { fontSize: 9, color: "#94A3B8" },

  note: { fontSize: 12, textAlign: "center" },
  divider: { alignSelf: "stretch", height: 1 },
  row: {
    alignSelf: "stretch",
    flexDirection: "row",
    justifyContent: "center",
    gap: 12,
  },
  action: { alignItems: "center", gap: 6, width: 62, paddingVertical: 4 },
  circle: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: "center",
    justifyContent: "center",
  },
  label: { fontSize: 11 },
});
