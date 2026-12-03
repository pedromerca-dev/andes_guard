import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "ANDES GUARD | Inteligencia climática agrícola",
  description: "Plataforma de inteligencia climática para agricultores de la Cordillera Blanca."
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="es"><body>{children}</body></html>;
}
