"use client";

import { useActionState } from "react";
import { toast } from "sonner";

import { deleteReviewsAction } from "@/app/(site)/reviews/actions";
import { AlertDialogCancel } from "@/components/ui/alert-dialog/alert-dialog-cancel";
import { AlertDialogContent } from "@/components/ui/alert-dialog/alert-dialog-content";
import { AlertDialogDescription } from "@/components/ui/alert-dialog/alert-dialog-description";
import { AlertDialogFooter } from "@/components/ui/alert-dialog/alert-dialog-footer";
import { AlertDialogHeader } from "@/components/ui/alert-dialog/alert-dialog-header";
import { AlertDialogTitle } from "@/components/ui/alert-dialog/alert-dialog-title";
import { Button } from "@/components/ui/button/button";
import { plural } from "@/lib/utils/plural";

// Confirms deleting one review (from its menu) or several (from the list's
// Actions menu), then deletes them. A toast says how many went; it closes
// and calls `onDeleted` once any did. If the API refuses one (during a call,
// say), a toast gives its reason and the dialog stays open.
const DeleteReviewsDialog = ({
    reviewIds,
    isOpen,
    onOpenChange,
    onDeleted,
}: {
    reviewIds: string[];
    isOpen: boolean;
    onOpenChange: (isOpen: boolean) => void;
    onDeleted: () => void;
}) => {
    const count = reviewIds.length;
    const [, formAction, isPending] = useActionState(
        async (...args: Parameters<typeof deleteReviewsAction>) => {
            const result = await deleteReviewsAction(...args);
            if (result?.deleted) {
                toast.success(
                    result.deleted === 1 && result.failed === 0
                        ? "Review deleted"
                        : `Deleted ${plural(result.deleted, "review")}`,
                );
                onOpenChange(false);
                onDeleted();
            }
            if (result?.message)
                if (result.failed === 1 && result.deleted === 0)
                    toast.error(result.message);
                else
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

    return (
        <AlertDialogContent isOpen={isOpen} onOpenChange={onOpenChange}>
            <form action={formAction} className="grid gap-6">
                {reviewIds.map((id) => (
                    <input key={id} type="hidden" name="review_id" value={id} />
                ))}
                <AlertDialogHeader>
                    <AlertDialogTitle>
                        {count === 1
                            ? "Delete this review?"
                            : `Delete ${plural(count, "review")}?`}
                    </AlertDialogTitle>
                    <AlertDialogDescription>
                        {count === 1
                            ? "Its transcript, summary and the code it discussed are deleted for good."
                            : "Their transcripts, summaries and the code they discussed are deleted for good."}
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
                            : count === 1
                              ? "Delete review"
                              : `Delete ${plural(count, "review")}`}
                    </Button>
                </AlertDialogFooter>
            </form>
        </AlertDialogContent>
    );
};

export { DeleteReviewsDialog };
