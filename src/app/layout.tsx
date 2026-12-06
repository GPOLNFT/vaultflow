import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "VaultFlow — On-Chain Milestone Escrow & Revenue Splitter",
  description:
    "Non-custodial milestone escrows and instant multi-recipient GNOT revenue splits built on Gno.land Onyx Testnet.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="dark">
      <body className="antialiased selection:bg-indigo-500/30 selection:text-indigo-200">
        {children}
      </body>
    </html>
  );
}
