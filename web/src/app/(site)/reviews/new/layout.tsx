import { PageHeader } from "@/components/ui/page-header";

const NewReviewLayout = ({ children }: LayoutProps<"/reviews/new">) => (
    <div className="mx-auto max-w-2xl space-y-8">
        <PageHeader
            label="New review"
            title="Set up your review."
            align="center"
        />
        {children}
    </div>
);

export default NewReviewLayout;
