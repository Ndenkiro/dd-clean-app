import { requireSession } from "@/lib/session";
import PropertyForm from "../PropertyForm";
import { PROPERTY_TYPES } from "@/lib/catalog";

export default async function NewProperty() {
  await requireSession(["owner", "admin"]);
  return <PropertyForm init={{ id: null, name: "", address: "", clientName: "", clientEmail: "", type: "apartment", service: "airbnb",
    rooms: { ...PROPERTY_TYPES.apartment.preset }, priceMode: "flat", price: 60, access: "" }} />;
}
