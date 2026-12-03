"use client";

import type { Selection } from "react-aria-components";

import { Badge } from "@/components/ui/badge/badge";
import { Checkbox } from "@/components/ui/checkbox";
import { Table } from "@/components/ui/table/table";
import { TableBody } from "@/components/ui/table/table-body";
import { TableCell } from "@/components/ui/table/table-cell";
import { TableHead } from "@/components/ui/table/table-head";
import { TableHeader } from "@/components/ui/table/table-header";
import { TableRow } from "@/components/ui/table/table-row";
import type { Review } from "@/lib/types/reviews";
import {
    describeTarget,
    formatReviewDate,
    reviewStateLabels,
} from "@/lib/utils/reviews/describe-review";
import { reviewHref } from "@/lib/utils/reviews/review-href";

// One page of reviews as a table: what was reviewed, when, and its state.
// React Aria handles selection: each row's checkbox (and the header's, for
// the whole page) selects it, and arrow keys, space and shift work as in any
// grid. A row opens its review (its room, or its results once ended) while
// nothing is selected; once something is, clicking a row selects it instead.
const ReviewTable = ({
    reviews,
    selectedKeys,
    onSelectionChange,
}: {
    reviews: Review[];
    selectedKeys: Selection;
    onSelectionChange: (keys: Selection) => void;
}) => (
    <div className="overflow-hidden rounded-xl border">
        <Table
            aria-label="Your reviews"
            selectionMode="multiple"
            selectionBehavior="toggle"
            selectedKeys={selectedKeys}
            onSelectionChange={onSelectionChange}
        >
            <TableHeader className="bg-muted/50">
                <TableHead className="w-10 ps-4">
                    <Checkbox slot="selection" />
                </TableHead>
                <TableHead isRowHeader>Repository</TableHead>
                <TableHead>Reviewing</TableHead>
                <TableHead>Created</TableHead>
                <TableHead className="pe-4">State</TableHead>
            </TableHeader>
            <TableBody items={reviews}>
                {(review) => (
                    <TableRow
                        id={review.id}
                        href={reviewHref(review)}
                        className="cursor-pointer outline-none data-focus-visible:bg-muted/50"
                    >
                        <TableCell className="ps-4">
                            <Checkbox slot="selection" />
                        </TableCell>
                        <TableCell className="py-3 font-medium">
                            {review.repo.full_name}
                        </TableCell>
                        <TableCell className="text-muted-foreground">
                            {describeTarget(review)}
                        </TableCell>
                        <TableCell className="text-muted-foreground">
                            <time dateTime={review.created_at}>
                                {formatReviewDate(review.created_at)}
                            </time>
                        </TableCell>
                        <TableCell className="pe-4">
                            <Badge variant="secondary">
                                {reviewStateLabels[review.state]}
                            </Badge>
                        </TableCell>
                    </TableRow>
                )}
            </TableBody>
        </Table>
    </div>
);

export { ReviewTable };
