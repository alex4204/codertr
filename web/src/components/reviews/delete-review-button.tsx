"use client";

import { TrashIcon } from "@heroicons/react/24/outline";
import { useActionState } from "react";

import { deleteReviewAction } from "@/app/(site)/reviews/actions";
import { Alert } from "@/components/ui/alert/alert";
import { AlertDescription } from "@/components/ui/alert/alert-description";
import { AlertDialogCancel } from "@/components/ui/alert-dialog/alert-dialog-cancel";
import { AlertDialogContent } from "@/components/ui/alert-dialog/alert-dialog-content";
import { AlertDialogDescription } from "@/components/ui/alert-dialog/alert-dialog-description";
import { AlertDialogFooter } from "@/components/ui/alert-dialog/alert-dialog-footer";
import { AlertDialogHeader } from "@/components/ui/alert-dialog/alert-dialog-header";
import { AlertDialogTitle } from "@/components/ui/alert-dialog/alert-dialog-title";
import { AlertDialogTrigger } from "@/components/ui/alert-dialog/alert-dialog-trigger";
import { Button } from "@/components/ui/button/button";

// Deletes the review after a confirmation, then goes back to the list. If
// the API refuses (during a call, say), the dialog stays open with its reason.
const DeleteReviewButton = ({ reviewId }: { reviewId: string }) => {
    const [state, formAction, isPending] = useActionState(
        deleteReviewAction,
        null,
    );

    return (
        <AlertDialogTrigger>
            <Button variant="outline" size="sm">
                <TrashIcon aria-hidden="true" />
                Delete
            </Button>
            <AlertDialogContent>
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
        </AlertDialogTrigger>
    );
};

export { DeleteReviewButton };
