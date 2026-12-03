import { Suspense } from "react";
import { Loader2 } from "lucide-react";
import Builder from "@/components/builder/Builder";
import RequireAuth from "@/components/RequireAuth";

// Builder reads the id via useParams, which Next.js requires inside a Suspense boundary.
export default function BuilderPage() {
  return (
    <RequireAuth>
      <Suspense fallback={<div className="flex justify-center py-40"><Loader2 className="animate-spin text-lime" size={32} /></div>}>
        <Builder />
      </Suspense>
    </RequireAuth>
  );
}
