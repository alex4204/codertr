"use client";

import { EllipsisHorizontalIcon, TrashIcon } from "@heroicons/react/24/outline";
import { useRouter } from "next/navigation";
import { useActionState, useState } from "react";
import { toast } from "sonner";

import { deleteReviewAction } from "@/app/(site)/reviews/actions";
import { AlertDialogCancel } from "@/components/ui/alert-dialog/alert-dialog-cancel";
import { AlertDialogContent } from "@/components/ui/alert-dialog/alert-dialog-content";
import { AlertDialogDescription } from "@/components/ui/alert-dialog/alert-dialog-description";
import { AlertDialogFooter } from "@/components/ui/alert-dialog/alert-dialog-footer";
import { AlertDialogHeader } from "@/components/ui/alert-dialog/alert-dialog-header";
import { AlertDialogTitle } from "@/components/ui/alert-dialog/alert-dialog-title";
import { Button } from "@/components/ui/button/button";
import { DropdownMenu } from "@/components/ui/dropdown-menu/dropdown-menu";
import { DropdownMenuItem } from "@/components/ui/dropdown-menu/dropdown-menu-item";
import { DropdownMenuTrigger } from "@/components/ui/dropdown-menu/dropdown-menu-trigger";

// A review's "more" menu. Delete asks for confirmation, then deletes the
// review, says so in a toast and goes back to the list. If the API refuses
// (during a call, say), a toast gives its reason and the dialog stays open.
const ReviewMenu = ({ reviewId }: { reviewId: string }) => {
    const router = useRouter();
    const [isDeleting, setIsDeleting] = useState(false);
    const [, formAction, isPending] = useActionState(
        async (...args: Parameters<typeof deleteReviewAction>) => {
            const result = await deleteReviewAction(...args);
            if (result?.deleted) {
                toast.success("Review deleted");
                router.push("/reviews");
            }
            if (result?.message) toast.error(result.message);
            return result;
        },
        null,
    );

    return (
        <>
            <DropdownMenuTrigger>
                <Button variant="ghost" size="icon" aria-label="Review options">
                    <EllipsisHorizontalIcon aria-hidden="true" />
                </Button>
                <DropdownMenu placement="bottom end" className="w-auto">
                    <DropdownMenuItem
                        variant="destructive"
                        onAction={() => setIsDeleting(true)}
                    >
                        <TrashIcon aria-hidden="true" />
                        Delete review
                    </DropdownMenuItem>
                </DropdownMenu>
            </DropdownMenuTrigger>
            <AlertDialogContent
                isOpen={isDeleting}
                onOpenChange={setIsDeleting}
            >
                <form action={formAction} className="grid gap-6">
                    <input type="hidden" name="review_id" value={reviewId} />
                    <AlertDialogHeader>
                        <AlertDialogTitle>Delete this review?</AlertDialogTitle>
                        <AlertDialogDescription>
                            Its transcript, summary and the code it discussed
                            are deleted for good.
                        </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                        <AlertDialogCancel>Cancel</AlertDialogCancel>
                        <Button
                            type="submit"
                            variant="destructive"
                            isPending={isPending}
                        >
                            {isPending ? "Deleting…" : "Delete review"}
                        </Button>
                    </AlertDialogFooter>
                </form>
            </AlertDialogContent>
        </>
    );
};

export { ReviewMenu };
