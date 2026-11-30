import { authColors } from "./authTheme";
import { StyleSheet, View } from "react-native";

const CELL = 52;

// row = baris dari atas, col = kolom dari tepi kanan (0 = paling kanan)
const CELLS = [
  { row: 1, col: 1 },
  { row: 1, col: 0 },
  { row: 2, col: 1 },
  { row: 3, col: 0 },
  { row: 0, col: 2 },
];

/** Dekorasi grid tipis di belakang konten. Tidak menangkap sentuhan. */
export function AuthBackground() {
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      {CELLS.map((c, i) => (
        <View
          key={i}
          style={[
            styles.cell,
            {
              top: c.row * CELL,
              right: c.col * CELL - CELL / 2,
            },
          ]}
        />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  cell: {
    position: "absolute",
    width: CELL,
    height: CELL,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: authColors.primaryLine,
    backgroundColor: authColors.primaryWash,
  },
});
