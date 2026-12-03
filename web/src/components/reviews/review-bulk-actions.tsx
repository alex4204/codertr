"use client";

import { TrashIcon } from "@heroicons/react/24/outline";
import { useActionState, useState } from "react";
import { toast } from "sonner";

import { deleteReviewsAction } from "@/app/(site)/reviews/actions";
import { AlertDialogCancel } from "@/components/ui/alert-dialog/alert-dialog-cancel";
import { AlertDialogContent } from "@/components/ui/alert-dialog/alert-dialog-content";
import { AlertDialogDescription } from "@/components/ui/alert-dialog/alert-dialog-description";
import { AlertDialogFooter } from "@/components/ui/alert-dialog/alert-dialog-footer";
import { AlertDialogHeader } from "@/components/ui/alert-dialog/alert-dialog-header";
import { AlertDialogTitle } from "@/components/ui/alert-dialog/alert-dialog-title";
import { Button } from "@/components/ui/button/button";
import { Checkbox } from "@/components/ui/checkbox";
import { plural } from "@/lib/utils/plural";

// The bar above the reviews list for acting on several at once: a checkbox
// that selects every review on the page (or clears them), how many are
// selected, and Delete, which asks for confirmation and then deletes them
// together. The toasts say how many went and, if some couldn't (during a
// call, say), why.
const ReviewBulkActions = ({
    reviewIds,
    selected,
    onSelectedChange,
}: {
    reviewIds: string[];
    selected: string[];
    onSelectedChange: (ids: string[]) => void;
}) => {
    const [isDeleting, setIsDeleting] = useState(false);
    const [, formAction, isPending] = useActionState(
        async (...args: Parameters<typeof deleteReviewsAction>) => {
            const result = await deleteReviewsAction(...args);
            if (result?.deleted) {
                toast.success(`Deleted ${plural(result.deleted, "review")}`);
                onSelectedChange([]);
                setIsDeleting(false);
            }
            if (result?.message)
                toast.error(
                    result.failed > 0
                        ? `${plural(result.failed, "review")} couldn't be deleted`
                        : "The reviews couldn't be deleted",
                    { description: result.message },
                );
            return result;
        },
        null,
    );
    const count = selected.length;
    const all = count > 0 && count === reviewIds.length;

    return (
        <div className="flex min-h-9 items-center gap-3 px-4">
            <Checkbox
                aria-label="Select every review on this page"
                isSelected={all}
                isIndeterminate={count > 0 && !all}
                onChange={() => onSelectedChange(all ? [] : reviewIds)}
            />
            <p role="status" className="text-sm text-muted-foreground">
                {count > 0 ? `${count} selected` : "Select all"}
            </p>
            {count > 0 && (
                <Button
                    variant="destructive"
                    size="sm"
                    className="ms-auto"
                    onPress={() => setIsDeleting(true)}
                >
                    <TrashIcon aria-hidden="true" />
                    Delete
                </Button>
            )}
            <AlertDialogContent
                isOpen={isDeleting}
                onOpenChange={setIsDeleting}
            >
                <form action={formAction} className="grid gap-6">
                    {selected.map((id) => (
                        <input
                            key={id}
                            type="hidden"
                            name="review_id"
                            value={id}
                        />
                    ))}
                    <AlertDialogHeader>
                        <AlertDialogTitle>
                            Delete {plural(count, "review")}?
                        </AlertDialogTitle>
                        <AlertDialogDescription>
                            Their transcripts, summaries and the code they
                            discussed are deleted for good.
                        </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                        <AlertDialogCancel>Cancel</AlertDialogCancel>
                        <Button
                            type="submit"
                            variant="destructive"
                            isPending={isPending}
                        >
                            {isPending
                                ? "Deleting…"
                                : `Delete ${plural(count, "review")}`}
                        </Button>
                    </AlertDialogFooter>
                </form>
            </AlertDialogContent>
        </div>
    );
};

export { ReviewBulkActions };
