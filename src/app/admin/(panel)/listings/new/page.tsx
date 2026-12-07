import { AdminTitle, Card } from "@/components/admin/ui";
import { ListingForm } from "@/components/admin/ListingForm";
export const metadata = { title: "Add listing" };
export default function NewListing() {
  return (<><AdminTitle title="Add listing">Most listings arrive through the weekly spreadsheet import. Use this form for one-off additions. Add photos after saving.</AdminTitle><Card><ListingForm /></Card></>);
}
