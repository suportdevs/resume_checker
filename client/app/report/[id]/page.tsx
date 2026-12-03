import { Suspense } from "react";
import { Loader2 } from "lucide-react";
import ReportLoader from "@/components/ReportLoader";

// useParams reads URL data, so Next.js requires it to render inside a Suspense boundary.
export default function ReportPage() {
  return (
    <Suspense fallback={<div className="flex justify-center py-40"><Loader2 className="animate-spin text-lime" size={32} /></div>}>
      <ReportLoader />
    </Suspense>
  );
}
