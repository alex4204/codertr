// A review's pages (the room and the results): the header, then the page's
// body, at the same distance on both.
const ReviewLayout = ({ children }: LayoutProps<"/reviews/[id]">) => (
    <div className="space-y-8">{children}</div>
);

export default ReviewLayout;
