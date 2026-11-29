const NewReviewLayout = ({ children }: LayoutProps<"/reviews/new">) => (
    <div className="mx-auto max-w-2xl space-y-8">
        <header className="space-y-3 text-center">
            <p className="text-sm font-medium text-muted-foreground">
                New review
            </p>
            <h1 className="text-4xl font-semibold tracking-tight text-balance">
                Set up your review.
            </h1>
        </header>
        {children}
    </div>
);

export default NewReviewLayout;
