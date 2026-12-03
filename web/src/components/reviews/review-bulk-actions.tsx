"use client";

import { ChevronDownIcon, TrashIcon } from "@heroicons/react/24/outline";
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
import { DropdownMenu } from "@/components/ui/dropdown-menu/dropdown-menu";
import { DropdownMenuItem } from "@/components/ui/dropdown-menu/dropdown-menu-item";
import { DropdownMenuSeparator } from "@/components/ui/dropdown-menu/dropdown-menu-separator";
import { DropdownMenuTrigger } from "@/components/ui/dropdown-menu/dropdown-menu-trigger";
import { plural } from "@/lib/utils/plural";

// The reviews list's Actions menu, always there: select every review on the
// page, clear the selection, or delete the selected reviews (each needs a
// selection). Delete asks for confirmation; toasts then say how many were
// deleted and, if some couldn't be (during a call, say), why.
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

    return (
        <>
            <DropdownMenuTrigger>
                <Button variant="outline">
                    {count > 0 ? `Actions (${count})` : "Actions"}
                    <ChevronDownIcon aria-hidden="true" />
                </Button>
                <DropdownMenu placement="bottom end" className="w-auto">
                    <DropdownMenuItem
                        isDisabled={count === reviewIds.length}
                        onAction={() => onSelectedChange(reviewIds)}
                    >
                        Select all on this page
                    </DropdownMenuItem>
                    <DropdownMenuItem
                        isDisabled={count === 0}
                        onAction={() => onSelectedChange([])}
                    >
                        Clear selection
                    </DropdownMenuItem>
                    <DropdownMenuSeparator />
                    <DropdownMenuItem
                        variant="destructive"
                        isDisabled={count === 0}
                        onAction={() => setIsDeleting(true)}
                    >
                        <TrashIcon aria-hidden="true" />
                        {count > 0
                            ? `Delete ${plural(count, "review")}`
                            : "Delete selected"}
                    </DropdownMenuItem>
                </DropdownMenu>
            </DropdownMenuTrigger>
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
        </>
    );
};

export { ReviewBulkActions };
