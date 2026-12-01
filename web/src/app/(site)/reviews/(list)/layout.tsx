import { PageHeader } from "@/components/ui/page-header";

// The list's heading stays put while the list loads or fails. The way to
// start a review is on the page, which knows whether there is room for one.
// The (list) group keeps this chrome off the review pages nested under
// /reviews.
const ReviewsLayout = ({ children }: LayoutProps<"/reviews">) => (
    <div className="space-y-8">
        <PageHeader
            title="Reviews."
            description="Your code reviews, newest first."
        />
        {children}
    </div>
);

export default ReviewsLayout;
