import type { ReviewListView } from "@/lib/types/reviews";

// Which view the reviews list uses. Set to "cards" to go back to the earlier
// card list, which has no selection or bulk actions.
const reviewListView: ReviewListView = "table";

export { reviewListView };
