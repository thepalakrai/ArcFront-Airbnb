import { Suspense } from "react";
import MessagesApp from "@/components/messages/MessagesApp";

export const metadata = { title: "Messages" };

export default function MessagesPage() {
  return (
    <Suspense fallback={<div className="page-x py-8"><div className="skeleton h-[60vh] w-full rounded-2xl" /></div>}>
      <MessagesApp />
    </Suspense>
  );
}
