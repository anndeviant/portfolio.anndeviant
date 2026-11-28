import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "xdata",
  robots: {
    index: false,
    follow: false,
    nocache: true,
    googleBot: {
      index: false,
      follow: false,
    },
  },
};

export default function XDataLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <>{children}</>;
}
