"use client";

import { EllipsisHorizontalIcon, TrashIcon } from "@heroicons/react/24/outline";
import { useActionState, useState } from "react";

import { deleteReviewAction } from "@/app/(site)/reviews/actions";
import { Alert } from "@/components/ui/alert/alert";
import { AlertDescription } from "@/components/ui/alert/alert-description";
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
// review and goes back to the list. If the API refuses (during a call, say),
// the dialog stays open with its reason.
const ReviewMenu = ({ reviewId }: { reviewId: string }) => {
    const [isDeleting, setIsDeleting] = useState(false);
    const [state, formAction, isPending] = useActionState(
        deleteReviewAction,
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
                    {state && (
                        <Alert variant="destructive">
                            <AlertDescription>{state.message}</AlertDescription>
                        </Alert>
                    )}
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
