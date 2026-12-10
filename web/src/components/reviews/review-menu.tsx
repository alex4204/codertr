"use client";

import { EllipsisHorizontalIcon, TrashIcon } from "@heroicons/react/24/outline";
import { useRouter } from "next/navigation";
import { useState } from "react";

import { DeleteReviewsDialog } from "@/components/reviews/delete-reviews-dialog";
import { Button } from "@/components/ui/button/button";
import { DropdownMenu } from "@/components/ui/dropdown-menu/dropdown-menu";
import { DropdownMenuItem } from "@/components/ui/dropdown-menu/dropdown-menu-item";
import { DropdownMenuTrigger } from "@/components/ui/dropdown-menu/dropdown-menu-trigger";

// A review's "more" menu. Delete asks for confirmation, then deletes the
// review and goes back to the list.
const ReviewMenu = ({ reviewId }: { reviewId: string }) => {
    const router = useRouter();
    const [isDeleting, setIsDeleting] = useState(false);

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
            <DeleteReviewsDialog
                reviewIds={[reviewId]}
                isOpen={isDeleting}
                onOpenChange={setIsDeleting}
                onDeleted={() => router.push("/reviews")}
            />
        </>
    );
};

export { ReviewMenu };
