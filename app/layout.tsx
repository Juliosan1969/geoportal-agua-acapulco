import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "JSG ZENIT · El Ciclo del Agua en la Era Digital de Acapulco",
  description:
    "Geoportal ciudadano del ciclo del agua en Acapulco de Juárez. Consulta tu subcuenca, las obras asignadas y levanta un reporte. Acapulco con Método. Sin agua no hay vida.",
  applicationName: "Geoportal Ciudadano del Agua",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#0284C7",
  viewportFit: "cover",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="es" className="h-full">
      <body className="h-dvh overflow-hidden bg-papel text-tinta antialiased">
        {children}
        <noscript>
          <p className="p-4 text-sm">
            Activa JavaScript para consultar el mapa del ciclo del agua.
          </p>
        </noscript>
      </body>
    </html>
  );
}
