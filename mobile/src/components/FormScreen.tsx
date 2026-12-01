import { ReactNode } from "react";
import { Screen, ScreenHeader } from "./SpaceUI";

type Props = {
  title: string;
  subtitle?: string;
  /** Tidak dipakai lagi: ScreenHeader sudah punya tombol kembali. Boleh dihapus dari pemanggil. */
  onClose?: () => void;
  /** tombol aksi yang menempel di bawah layar, seperti /wallets/new */
  footer?: ReactNode;
  children: ReactNode;
};

/**
 * Layout standar layar form. Dibangun di atas `Screen` dan `ScreenHeader`
 * supaya background, padding, jarak, dan header sama dengan halaman lain.
 */
export function FormScreen({ title, subtitle, footer, children }: Props) {
  return (
    <Screen footer={footer}>
      <ScreenHeader title={title} subtitle={subtitle} />
      {children}
    </Screen>
  );
}
