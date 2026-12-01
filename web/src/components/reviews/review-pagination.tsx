import { Pagination } from "@/components/ui/pagination/pagination";
import { PaginationContent } from "@/components/ui/pagination/pagination-content";
import { PaginationItem } from "@/components/ui/pagination/pagination-item";
import { PaginationLink } from "@/components/ui/pagination/pagination-link";
import { PaginationNext } from "@/components/ui/pagination/pagination-next";
import { PaginationPrevious } from "@/components/ui/pagination/pagination-previous";
import { reviewPageSizeSchema, type ReviewPageSize } from "@/lib/types/reviews";
import { reviewsPageHref } from "@/lib/utils/reviews/review-pages";

// The reviews list's page sizes and, when there is more than one page, its
// page links. Changing the size goes back to the first page. A user keeps at
// most 30 reviews, so every page number fits without gaps.
const ReviewPagination = ({
    page,
    lastPage,
    perPage,
}: {
    page: number;
    lastPage: number;
    perPage: ReviewPageSize;
}) => (
    <div className="flex flex-wrap items-center justify-between gap-4">
        <Pagination aria-label="Reviews per page" className="mx-0 w-auto">
            <PaginationContent>
                <PaginationItem className="pr-2 text-sm text-muted-foreground">
                    Per page
                </PaginationItem>
                {[...reviewPageSizeSchema.values].map((size) => (
                    <PaginationItem key={size}>
                        <PaginationLink
                            href={reviewsPageHref(1, size)}
                            isActive={size === perPage}
                        >
                            {size}
                        </PaginationLink>
                    </PaginationItem>
                ))}
            </PaginationContent>
        </Pagination>
        {lastPage > 1 && (
            <Pagination aria-label="Review pages" className="mx-0 w-auto">
                <PaginationContent>
                    <PaginationItem>
                        <PaginationPrevious
                            href={reviewsPageHref(page - 1, perPage)}
                            isDisabled={page === 1}
                        />
                    </PaginationItem>
                    {Array.from({ length: lastPage }, (_, index) => (
                        <PaginationItem key={index}>
                            <PaginationLink
                                href={reviewsPageHref(index + 1, perPage)}
                                isActive={index + 1 === page}
                            >
                                {index + 1}
                            </PaginationLink>
                        </PaginationItem>
                    ))}
                    <PaginationItem>
                        <PaginationNext
                            href={reviewsPageHref(page + 1, perPage)}
                            isDisabled={page === lastPage}
                        />
                    </PaginationItem>
                </PaginationContent>
            </Pagination>
        )}
    </div>
);

export { ReviewPagination };
