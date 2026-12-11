import "./globals.css";

export const metadata = { title: "Scholera", description: "Modules and announcements" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return <html lang="en"><body>{children}</body></html>;
}
