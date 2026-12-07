import { AccesoPortal } from "@/components/AccesoPortal";
import { Geoportal } from "@/components/Geoportal";

export default function Page() {
  return (
    <AccesoPortal email={process.env.PORTAL_OWNER_EMAIL}>
      <Geoportal />
    </AccesoPortal>
  );
}
