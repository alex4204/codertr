import { RepositoryUrlField } from "@/components/reviews/repository-url-field";
import { Field } from "@/components/ui/field/field";
import { FieldDescription } from "@/components/ui/field/field-description";
import { FieldLabel } from "@/components/ui/field/field-label";
import { Input } from "@/components/ui/input";
import type { ReviewMode } from "@/lib/types/reviews";

// Any public repository, branch or pull request, by URL and branch name.
const PublicTargetFields = ({ mode }: { mode: ReviewMode }) =>
    mode === "pull_request" ? (
        <Field>
            <FieldLabel htmlFor="pull_request_url">Pull request URL</FieldLabel>
            <Input
                id="pull_request_url"
                name="pull_request_url"
                type="url"
                inputMode="url"
                placeholder="https://github.com/owner/repo/pull/123"
                maxLength={2048}
                required
            />
        </Field>
    ) : (
        <>
            <RepositoryUrlField />
            {mode === "branch" && (
                <>
                    <Field>
                        <FieldLabel htmlFor="head_branch">
                            Branch to review
                        </FieldLabel>
                        <Input
                            id="head_branch"
                            name="head_branch"
                            placeholder="feature/new-login"
                            maxLength={255}
                            autoComplete="off"
                            spellCheck={false}
                            required
                        />
                    </Field>
                    <Field>
                        <FieldLabel htmlFor="base_branch">
                            Compare with
                        </FieldLabel>
                        <Input
                            id="base_branch"
                            name="base_branch"
                            placeholder="The default branch"
                            maxLength={255}
                            autoComplete="off"
                            spellCheck={false}
                        />
                        <FieldDescription>
                            Optional. Leave empty to compare with the
                            repository’s default branch.
                        </FieldDescription>
                    </Field>
                </>
            )}
        </>
    );

export { PublicTargetFields };
