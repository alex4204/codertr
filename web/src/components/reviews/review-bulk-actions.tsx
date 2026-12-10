"use client";

import { ChevronDownIcon, TrashIcon } from "@heroicons/react/24/outline";
import { useState } from "react";

import { DeleteReviewsDialog } from "@/components/reviews/delete-reviews-dialog";
import { Button } from "@/components/ui/button/button";
import { DropdownMenu } from "@/components/ui/dropdown-menu/dropdown-menu";
import { DropdownMenuItem } from "@/components/ui/dropdown-menu/dropdown-menu-item";
import { DropdownMenuSeparator } from "@/components/ui/dropdown-menu/dropdown-menu-separator";
import { DropdownMenuTrigger } from "@/components/ui/dropdown-menu/dropdown-menu-trigger";
import { plural } from "@/lib/utils/plural";

// The reviews list's Actions menu, always there: select every review on the
// page, clear the selection, or delete the selected reviews (each needs a
// selection). Delete asks for confirmation, then clears the selection.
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
            <DeleteReviewsDialog
                reviewIds={selected}
                isOpen={isDeleting}
                onOpenChange={setIsDeleting}
                onDeleted={() => onSelectedChange([])}
            />
        </>
    );
};

export { ReviewBulkActions };
