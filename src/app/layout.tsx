import type { Metadata } from "next";
import "./globals.css";
export const metadata: Metadata = {title:"CreativeFlow AI — Creative Studio",description:"A private creative workspace for AI image generation, editing, and agent-guided creation."};
export default function RootLayout({children}: Readonly<{children: React.ReactNode}>) {
  return <html lang="en"><body>{children}</body></html>;
}
