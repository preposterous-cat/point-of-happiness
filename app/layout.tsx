import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Point of Happiness",
  description: "Album foto bersama dari hari istimewa.",
  icons: {
    icon: "/logo-point-of-happiness.svg",
    apple: "/logo-point-of-happiness.png",
  },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="id"
      className="h-full antialiased"
    >
      <body className="min-h-full flex flex-col">{children}</body>
    </html>
  );
}
