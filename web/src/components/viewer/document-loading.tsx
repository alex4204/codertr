import { Skeleton } from "@/components/ui/skeleton";

// Placeholder lines while a file or diff loads and highlights.
const DocumentLoading = ({ label }: { label: string }) => (
    <div role="status" className="space-y-2 p-4">
        <span className="sr-only">{label}</span>
        {[60, 85, 40, 75, 55, 90, 30].map((width, index) => (
            <Skeleton
                key={index}
                aria-hidden="true"
                className="h-4"
                style={{ width: `${width}%` }}
            />
        ))}
    </div>
);

export { DocumentLoading };
