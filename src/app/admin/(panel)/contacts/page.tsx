import { Inbox } from "@/components/admin/Inbox";
export const metadata = { title: "Inbox" };
export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  return <Inbox kind="contact" sp={await searchParams} />;
}
