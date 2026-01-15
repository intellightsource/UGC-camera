import "./globals.css";
import type { ReactNode } from "react";

export const metadata = {
  title: "UGC Camera Module",
  description: "MVP UGC camera module demo"
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
