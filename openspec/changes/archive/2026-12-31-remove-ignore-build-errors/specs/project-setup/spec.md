## MODIFIED Requirements

### Requirement: Vercel deployment configuration

The project SHALL deploy on Vercel's free (Hobby) tier with no additional infrastructure, version-controlled in `vercel.json` and `next.config.ts`, with deployment region `cdg1` (Paris) so serverless functions run close to the CIMA API data source. The Next.js build SHALL type-check and fail on TypeScript errors (`typescript.ignoreBuildErrors` SHALL NOT be enabled); ESLint is not run by Next.js 16 builds. Web Analytics SHALL be enabled via the Vercel Dashboard or `vercel analytics enable`.

#### Scenario: Deploying to Vercel

- **WHEN** the project is pushed to the main branch of a connected repository
- **THEN** Vercel SHALL build and deploy the application automatically to the `cdg1` region

#### Scenario: Vercel build optimization

- **WHEN** Vercel runs `next build`
- **THEN** the build SHALL fail on TypeScript type errors (ESLint is not run by Next.js 16 builds by default)

#### Scenario: Configuration is version-controlled

- **WHEN** a developer clones the repository
- **THEN** the Vercel region configuration and Next.js build configuration (type checking enabled) SHALL be present in `vercel.json` and `next.config.ts`

#### Scenario: Web Analytics is enabled on the project

- **WHEN** the Vercel project is deployed
- **THEN** Web Analytics SHALL be enabled and collecting page view and visitor data

#### Scenario: Analytics data is available in Vercel Dashboard

- **WHEN** a user visits the site after deployment
- **THEN** page views, visitors, referrers, and demographics SHALL be visible in the Vercel project's Web Analytics dashboard

#### Scenario: TypeScript type error fails the build

- **WHEN** a TypeScript type error exists in the project source
- **THEN** `next build` SHALL fail with a non-zero exit code
