import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Mahavir Ice Cream — Scratch & Win",
  description: "Scratch your Mahavir Ice Cream reward card and win exciting treats.",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
  themeColor: "#FBF7EC",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link
          rel="preconnect"
          href="https://fonts.gstatic.com"
          crossOrigin="anonymous"
        />
        <link
          rel="stylesheet"
          href="https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500&display=swap"
        />
      </head>
      <body className="min-h-dvh bg-[#FBF7EC] text-[#231712] font-sans font-normal">
        <div className="mx-auto min-h-dvh w-full max-w-[430px] relative flex flex-col">
          {children}
        </div>
      </body>
    </html>
  );
}
