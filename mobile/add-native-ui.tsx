// Potongan pengganti untuk layar tambah transaksi. Salin per bagian.

/* ========== 1. Ganti konstanta ukuran ========== */
const R = 12;
const FIELD_H = 44; // target sentuh minimal ala native
const INPUT_FS = 15;
const LABEL_FS = 13;
const SECTION_FS = 13;

/* ========== 2. SelectField: ganti <Text label> + <Pressable> pemicu ==========
   Jadi satu baris: label di kiri, nilai di kanan. BottomSheet tetap. */
<View>
  <Pressable
    onPress={() => setOpen(true)}
    accessibilityRole="button"
    accessibilityLabel={t("addTx.select.a11y", {
      label,
      value: current?.label ?? t("addTx.select.unselected"),
      interpolation: { escapeValue: false },
    })}
    style={({ pressed }) => [styles.listRow, pressed && { opacity: 0.6 }]}
  >
    <Text style={styles.rowLabel}>{label}</Text>
    <Text style={styles.selectValue} numberOfLines={1}>
      {current?.label ?? t("addTx.select.choose")}
    </Text>
    <MaterialCommunityIcons name="chevron-right" size={18} color={colors.muted} />
  </Pressable>
  {error ? <Text style={styles.fieldError}>{error}</Text> : null}
  {/* <BottomSheet ...> yang lama taruh di sini */}
</View>

/* ========== 3. Bagian Detail: ganti <Card> beserta isinya ==========
   Tanpa judul dan tanpa kolom berdampingan. */
<View style={styles.group}>
  <SelectField
    label={t(isTransfer ? "addTx.fromWallet" : "addTx.wallet")}
    value={walletId}
    options={walletOptions}
    onChange={(id) => {
      setWalletSel(id);
      setUnmatched(null);
      clear("wallet");
    }}
  />
  {isTransfer ? (
    <>
      <View style={styles.separator} />
      <SelectField
        label={t("addTx.toWallet")}
        value={toWalletId}
        options={walletOptions.filter((o) => o.value !== walletId)}
        onChange={(id) => {
          setToWalletSel(id);
          clear("toWallet");
        }}
        error={errors.toWallet}
      />
    </>
  ) : null}
  <View style={styles.separator} />
  {dateSelect}
</View>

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

{isTransfer ? (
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
) : null}

<InputField
  hideLabel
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

/* ========== 4. CategoryPicker: ganti <Glyph ... /> ========== */
<View style={[styles.catIcon, selected && styles.catIconActive]}>
  <Glyph
    name={CategoryIconName(c.icon)}
    size={28}
    tint={selected ? colors.onPrimary : colors.primary}
    bg="transparent"
  />
</View>

/* ========== 5. Ganti seluruh makeStyles ========== */
const makeStyles = (colors: Colors) => {
  // Bidang berwarna menggantikan garis tepi.
  // Border transparan dipertahankan supaya warna fokus/error tetap muncul.
  const filled = {
    borderRadius: R,
    borderWidth: 1.5,
    borderColor: "transparent",
    backgroundColor: colors.track,
  } as const;
  const text = { fontSize: INPUT_FS, color: colors.ink } as const;
  const row = { flexDirection: "row", alignItems: "center" } as const;

  return StyleSheet.create({
    section: { gap: 10 },
    sectionTitle: { fontSize: SECTION_FS, fontWeight: "600", color: colors.muted },
    pair: { flexDirection: "row", gap: space.md },
    hint: { fontSize: 12, lineHeight: 17, color: colors.muted },
    more: { alignSelf: "center", paddingVertical: 8 },
    moreText: { fontSize: 13, fontWeight: "600", color: colors.primary },

    segment: { ...filled, flexDirection: "row", gap: 2, padding: 2 },
    segItem: { ...row, flex: 1, minHeight: 36, justifyContent: "center", gap: 6, borderRadius: R - 3 },
    segItemActive: { backgroundColor: colors.primary },
    segItemLight: { backgroundColor: colors.surface },
    segText: { fontSize: 13, fontWeight: "500", color: colors.muted },
    segTextActive: { color: colors.onPrimary, fontWeight: "600" },
    segTextLight: { color: colors.ink, fontWeight: "600" },

    group: { borderRadius: R, backgroundColor: colors.track, paddingHorizontal: 14 },
    separator: { height: StyleSheet.hairlineWidth, backgroundColor: colors.line },
    listRow: { ...row, gap: 8, minHeight: 50 },
    rowLabel: { ...text },
    selectValue: { ...text, flex: 1, textAlign: "right", color: colors.muted },

    fieldLabel: { fontSize: LABEL_FS, fontWeight: "500", color: colors.muted },
    fieldRow: { flexDirection: "row", alignItems: "stretch", gap: space.sm },
    fieldBox: { ...filled, ...row, gap: space.sm, minHeight: FIELD_H, paddingHorizontal: 14, overflow: "hidden" },
    fieldInput: { ...text, flex: 1, minWidth: 0, paddingVertical: 0, ...webNoOutline },
    prefix: { fontSize: INPUT_FS, color: colors.muted },
    unit: { fontSize: INPUT_FS, color: colors.muted },
    fieldBoxBig: { minHeight: 72 },
    fieldInputBig: { fontSize: 32, fontWeight: "700" },
    prefixBig: { fontSize: 20, fontWeight: "500" },
    fieldError: { fontSize: 12, color: colors.error },

    optionList: { gap: 4 },
    optionRow: { ...filled, ...row, gap: 10, minHeight: 50, paddingHorizontal: 12 },
    optionRowActive: { backgroundColor: colors.primarySoft },
    optionLabel: { ...text, flex: 1, fontWeight: "500" },

    scanBtn: { width: 56, alignItems: "center", justifyContent: "center", borderRadius: R, backgroundColor: colors.primarySoft },
    scanText: { fontSize: 13, fontWeight: "600", color: colors.primary },
    walletHint: { ...row, gap: space.md, padding: space.md, borderRadius: R, backgroundColor: colors.primarySoft },
    memberPick: { ...row, flex: 1, minWidth: 0, gap: space.sm },
    splitInput: { ...row, gap: 4, width: 120, minHeight: 36, paddingHorizontal: space.sm, borderRadius: 8, backgroundColor: colors.surface },
    splitInputText: { ...text, flex: 1, minWidth: 0, textAlign: "right", paddingVertical: 0, ...webNoOutline },

    catGrid: { flexDirection: "row", flexWrap: "wrap", columnGap: 8, rowGap: 14 },
    catTile: { alignItems: "center", gap: 6 },
    catTileActive: {},
    catIcon: { width: 52, height: 52, borderRadius: 26, alignItems: "center", justifyContent: "center", backgroundColor: colors.track },
    catIconActive: { backgroundColor: colors.primary },
    catLabel: { maxWidth: "100%", fontSize: 12, color: colors.ink, textAlign: "center" },

    toggleRow: { ...row, gap: space.md, padding: 14, borderRadius: R, backgroundColor: colors.track },
    toggleTitle: { fontSize: 15, fontWeight: "500", color: colors.ink },
    saveBtn: { minHeight: 52, borderRadius: 26, alignItems: "center", justifyContent: "center", backgroundColor: colors.primary },
    saveText: { fontSize: 16, fontWeight: "600", color: colors.onPrimary },
  });
};
