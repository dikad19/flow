import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type ReactElement,
} from "react";
import {
  FlatList,
  Platform,
  StyleSheet,
  Text,
  View,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
} from "react-native";
import { useThemedStyles, type Colors } from "../lib/theme";

const MAX_DOTS = 6;
// Di web tidak ada event "momentum end" yang andal: anggap geseran selesai
// kalau tidak ada scroll baru selama jeda ini.
const WEB_SETTLE_MS = 150;
// Jarak antar kartu saat digeser. Strip ini ada di dalam halaman (di sisi
// kanan kartu) dan terpotong oleh overflow root saat kartu diam.
const GAP = 12;

/**
 * Carousel satu kartu per halaman (paging), tanpa intipan dan tanpa bleed,
 * dengan jarak antar kartu saat digeser.
 *
 * Kenapa begini: tiap halaman selebar PERSIS area konten induk, lalu memakai
 * `pagingEnabled`. Dengan begitu tidak perlu menghitung titik snap sendiri
 * (sumber kartu berhenti di tengah), dan tidak ada yang keluar dari kolom.
 *
 * Mode terkontrol: kirim `activeIndex` dan `onActiveChange`.
 * - `onActiveChange` dipanggil setelah geseran berhenti.
 * - `activeIndex` berubah dari luar -> carousel scroll ke kartu itu.
 * - Titik indikator hanya penanda posisi (tidak bisa diketuk).
 */
export function SpaceCarousel<T>({
  data,
  keyExtractor,
  renderItem,
  activeIndex,
  initialIndex = 0,
  onActiveChange,
}: {
  data: T[];
  keyExtractor: (item: T) => string;
  /** Kembalikan <SpaceWidget style={{ flex: 1 }} ... /> agar tinggi kartu sama */
  renderItem: (item: T, index: number) => ReactElement;
  activeIndex?: number;
  initialIndex?: number;
  onActiveChange?: (index: number, item: T) => void;
}) {
  const styles = useThemedStyles(makeStyles);
  const listRef = useRef<FlatList<T>>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  // Lebar area konten induk, diukur lewat onLayout (bukan lebar window)
  const [w, setW] = useState(0);

  const startIndex = Math.min(
    Math.max(0, activeIndex ?? initialIndex),
    Math.max(0, data.length - 1),
  );
  // index untuk titik indikator (ikut bergerak saat scroll)
  const [index, setIndex] = useState(startIndex);
  // index terakhir yang sudah dikomit ke induk
  const settled = useRef(startIndex);

  const multiple = data.length > 1;
  // Satu halaman = lebar kolom + GAP; viewport list dibuat selebar itu supaya
  // pagingEnabled tepat satu halaman, sedangkan root memotong sisa GAP.
  const page = w + GAP;

  const indexAt = useCallback(
    (x: number) =>
      Math.min(data.length - 1, Math.max(0, Math.round(x / (page || 1)))),
    [data.length, page],
  );

  const commit = useCallback(
    (i: number) => {
      setIndex(i);
      if (i !== settled.current) {
        settled.current = i;
        onActiveChange?.(i, data[i]);
      }
    },
    [data, onActiveChange],
  );

  const onScroll = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const i = indexAt(e.nativeEvent.contentOffset.x);
    setIndex(i);
    if (Platform.OS === "web") {
      if (timer.current) clearTimeout(timer.current);
      timer.current = setTimeout(() => commit(i), WEB_SETTLE_MS);
    }
  };

  const onMomentumEnd = (e: NativeSyntheticEvent<NativeScrollEvent>) =>
    commit(indexAt(e.nativeEvent.contentOffset.x));

  // Sinkron dari luar: activeIndex berubah bukan karena swipe
  useEffect(() => {
    if (activeIndex === undefined || data.length === 0 || !w) return;
    const target = Math.min(Math.max(0, activeIndex), data.length - 1);
    if (target === settled.current) return;
    settled.current = target;
    setIndex(target);
    listRef.current?.scrollToIndex({ index: target, animated: true });
  }, [activeIndex, data.length, w]);

  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
    },
    [],
  );

  if (data.length === 0) return null;

  return (
    <View
      style={styles.root}
      onLayout={(e) => {
        const next = Math.round(e.nativeEvent.layout.width);
        if (next > 0 && next !== w) setW(next);
      }}
    >
      {w > 0 ? (
        <FlatList
          ref={listRef}
          data={data}
          horizontal
          pagingEnabled
          keyExtractor={keyExtractor}
          showsHorizontalScrollIndicator={false}
          decelerationRate="fast"
          disableIntervalMomentum
          scrollEnabled={multiple}
          onScroll={onScroll}
          onMomentumScrollEnd={onMomentumEnd}
          scrollEventThrottle={16}
          initialScrollIndex={
            multiple && startIndex > 0 ? startIndex : undefined
          }
          getItemLayout={(_, i) => ({
            length: page,
            offset: page * i,
            index: i,
          })}
          onScrollToIndexFailed={({ index: i }) =>
            listRef.current?.scrollToOffset({
              offset: page * i,
              animated: true,
            })
          }
          style={{ width: page, flexGrow: 0 }}
          renderItem={({ item, index: i }) => (
            <View style={{ width: page, paddingRight: GAP }}>
              {renderItem(item, i)}
            </View>
          )}
        />
      ) : null}

      {multiple ? (
        data.length <= MAX_DOTS ? (
          <View
            style={styles.dots}
            accessible
            accessibilityLabel={`${index + 1} / ${data.length}`}
            pointerEvents="none"
          >
            {data.map((_, i) => (
              <View
                key={i}
                style={[styles.dot, i === index && styles.dotActive]}
              />
            ))}
          </View>
        ) : (
          <Text style={styles.counter}>
            {index + 1} / {data.length}
          </Text>
        )
      ) : null}
    </View>
  );
}

const makeStyles = (c: Colors) =>
  StyleSheet.create({
    root: { gap: 10, overflow: "hidden" },
    dots: {
      flexDirection: "row",
      alignSelf: "center",
      alignItems: "center",
      gap: 6,
    },
    dot: { width: 6, height: 6, borderRadius: 3, backgroundColor: c.line },
    dotActive: { width: 16, backgroundColor: c.primary },
    counter: {
      alignSelf: "center",
      fontSize: 12,
      fontWeight: "500",
      color: c.muted,
    },
  });
