import type { Metadata } from "next";
import { Geist_Mono, Plus_Jakarta_Sans } from "next/font/google";
import "./globals.css";

const jakarta = Plus_Jakarta_Sans({
  variable: "--font-jakarta",
  subsets: ["latin"],
  display: "swap",
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Toko Asri",
  description: "Sistem terpadu ERP, SCM, dan CRM untuk toko frozen food",
};

// Dijalankan sebelum paint: bila intro halaman masuk sudah tampil di sesi ini atau gerak dikurangi,
// tandai <html data-intro="skip"> agar overlay intro tidak berkedip. (Aturan sama dengan perluIntro() di src/lib/nav.ts.)
// Diletakkan di layout akar agar tidak dirender ulang oleh React saat navigasi di sisi klien.
const SKRIP_INTRO =
  "try{if(sessionStorage.getItem('asri.intro')==='1'||matchMedia('(prefers-reduced-motion: reduce)').matches)document.documentElement.dataset.intro='skip'}catch(e){}"

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="id"
      className={`${jakarta.variable} ${geistMono.variable} h-full antialiased`}
      // Atribut data-intro diubah skrip di atas sebelum hidrasi; perbedaan ini disengaja.
      suppressHydrationWarning
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: SKRIP_INTRO }} />
      </head>
      <body className="min-h-full flex flex-col">{children}</body>
    </html>
  );
}
