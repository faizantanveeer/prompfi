import type { Metadata } from "next";
import type { ReactNode } from "react";

import "./globals.css";

import { Toaster } from "@/components/ui/toaster";

export const metadata: Metadata = {
  title: "Prompfi",
  description: "From vague to vivid."
};

export default function RootLayout({
  children
}: Readonly<{ children: ReactNode }>) {
  return (
    <html lang="en" className="bg-bg-base">
      <body className="font-sans">
        {children}
        <Toaster />
      </body>
    </html>
  );
}
