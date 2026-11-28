import { redirect } from "next/navigation";

/** `/lock` alone has no page: send it to Bill Lock. */
export default function LockIndex() {
  redirect("/lock/bill");
}
