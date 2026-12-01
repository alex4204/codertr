// The list's heading stays put while the list loads or fails. The way to
// start a review is on the page, which knows whether there is room for one. The (list) group keeps this chrome off the review pages
// nested under /reviews.
const ReviewsLayout = ({ children }: LayoutProps<"/reviews">) => (
    <div className="space-y-8">
        <header>
            <div className="space-y-2">
                <h1 className="text-4xl font-semibold tracking-tight text-balance">
                    Reviews.
                </h1>
                <p className="text-muted-foreground">
                    Your code reviews, newest first.
                </p>
            </div>
        </header>
        {children}
    </div>
);

export default ReviewsLayout;
